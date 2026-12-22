import { createGarment, type EnhanceStatus, type Garment, type GarmentInput, type ImageKind } from '../domain/garment'
import { notifyDataChanged } from './events'
import { getDB } from './schema'

export type GarmentImages = Partial<Record<ImageKind, Blob>>

/**
 * Crea la prenda y guarda sus imágenes en una única transacción.
 * `enhance` es 'pending' (alisar más adelante) por defecto, o 'skipped' si el usuario no quiere alisarla.
 */
export async function addGarment(input: GarmentInput, images: GarmentImages, enhance: Extract<EnhanceStatus, 'pending' | 'skipped'> = 'pending'): Promise<Garment> {
  if (!images.original) throw new Error('Falta la imagen original')
  const garment = { ...createGarment(input), enhance }
  for (const kind of Object.keys(images) as ImageKind[]) garment.images[kind] = true

  const db = await getDB()
  const tx = db.transaction(['garments', 'images'], 'readwrite')
  await Promise.all([
    tx.objectStore('garments').add(garment),
    ...Object.entries(images).map(([kind, blob]) =>
      tx.objectStore('images').put({ garmentId: garment.id, kind: kind as ImageKind, blob: blob! }),
    ),
    tx.done,
  ])
  notifyDataChanged()
  return garment
}

/** Prendas ordenadas de más reciente a más antigua. */
export async function listGarments(): Promise<Garment[]> {
  const db = await getDB()
  const all = await db.getAllFromIndex('garments', 'byCreatedAt')
  return all.reverse()
}

export async function getGarment(id: string): Promise<Garment | undefined> {
  return (await getDB()).get('garments', id)
}

type GarmentPatch = Partial<Omit<Garment, 'id' | 'createdAt' | 'images'>>

export async function updateGarment(id: string, patch: GarmentPatch): Promise<Garment> {
  const db = await getDB()
  const tx = db.transaction('garments', 'readwrite')
  const current = await tx.store.get(id)
  if (!current) throw new Error(`Prenda no encontrada: ${id}`)
  const next: Garment = { ...current, ...patch, id, createdAt: current.createdAt, images: current.images, updatedAt: Date.now() }
  await Promise.all([tx.store.put(next), tx.done])
  notifyDataChanged()
  return next
}

export async function getImage(garmentId: string, kind: ImageKind): Promise<Blob | undefined> {
  return (await (await getDB()).get('images', [garmentId, kind]))?.blob
}

/** Guarda (o sustituye) una variante de imagen y la marca en la prenda. */
export async function putImage(garmentId: string, kind: ImageKind, blob: Blob): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(['garments', 'images'], 'readwrite')
  const garment = await tx.objectStore('garments').get(garmentId)
  if (!garment) throw new Error(`Prenda no encontrada: ${garmentId}`)
  garment.images = { ...garment.images, [kind]: true }
  garment.updatedAt = Date.now()
  await Promise.all([
    tx.objectStore('images').put({ garmentId, kind, blob }),
    tx.objectStore('garments').put(garment),
    tx.done,
  ])
  notifyDataChanged()
}

/** Borra la prenda, sus imágenes y la quita de los outfits guardados. */
export async function deleteGarment(id: string): Promise<void> {
  const db = await getDB()
  const tx = db.transaction(['garments', 'images', 'outfits'], 'readwrite')
  const images = tx.objectStore('images')
  const outfits = tx.objectStore('outfits')
  const imageKeys = await images.index('byGarment').getAllKeys(id)
  const allOutfits = await outfits.getAll()
  await Promise.all([
    tx.objectStore('garments').delete(id),
    ...imageKeys.map((k) => images.delete(k)),
    ...allOutfits
      .filter((o) => o.garmentIds.includes(id))
      .map((o) => outfits.put({ ...o, garmentIds: o.garmentIds.filter((g) => g !== id) })),
    tx.done,
  ])
  notifyDataChanged()
}
