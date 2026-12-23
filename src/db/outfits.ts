import type { Occasion, Season } from '../domain/garment'
import { outfitKey, type Outfit } from '../domain/outfit'
import { notifyDataChanged } from './events'
import { getDB } from './schema'

export interface OutfitInput {
  garmentIds: string[]
  name?: string
  occasion?: Occasion
  season?: Season
}

/** Guarda un outfit (referencias a prendas). Si ya hay uno con las mismas prendas, lo devuelve sin duplicarlo. */
export async function saveOutfit(input: OutfitInput, now = Date.now()): Promise<Outfit> {
  const ids = [...new Set(input.garmentIds)]
  if (ids.length < 2) throw new Error('Un outfit necesita al menos dos prendas')
  const db = await getDB()
  const key = outfitKey(ids)
  const existing = (await db.getAll('outfits')).find((o) => outfitKey(o.garmentIds) === key)
  if (existing) return existing
  const outfit: Outfit = { id: crypto.randomUUID(), name: input.name?.trim() ?? '', garmentIds: ids, createdAt: now }
  if (input.occasion) outfit.occasion = input.occasion
  if (input.season) outfit.season = input.season
  await db.add('outfits', outfit)
  notifyDataChanged()
  return outfit
}

/** Outfits de más reciente a más antiguo. */
export async function listOutfits(): Promise<Outfit[]> {
  return (await (await getDB()).getAllFromIndex('outfits', 'byCreatedAt')).reverse()
}

export async function getOutfit(id: string): Promise<Outfit | undefined> {
  return (await getDB()).get('outfits', id)
}

export async function updateOutfit(id: string, patch: Partial<Pick<Outfit, 'name' | 'occasion' | 'season'>>): Promise<Outfit> {
  const db = await getDB()
  const tx = db.transaction('outfits', 'readwrite')
  const current = await tx.store.get(id)
  if (!current) throw new Error(`Outfit no encontrado: ${id}`)
  const next: Outfit = { ...current, ...patch, id, garmentIds: current.garmentIds, createdAt: current.createdAt }
  if (next.name !== undefined) next.name = next.name.trim()
  if (!next.occasion) delete next.occasion
  if (!next.season) delete next.season
  await Promise.all([tx.store.put(next), tx.done])
  notifyDataChanged()
  return next
}

export async function deleteOutfit(id: string): Promise<void> {
  await (await getDB()).delete('outfits', id)
  notifyDataChanged()
}
