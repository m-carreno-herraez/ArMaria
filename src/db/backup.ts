/**
 * Copia de seguridad en un único archivo `.armaria`, sin dependencias:
 *
 *   [ "ARMARIA" + versión (8 bytes) ][ longitud del manifiesto u32 LE ][ manifiesto JSON UTF-8 ][ blobs... ]
 *
 * El manifiesto lista prendas, outfits y la posición (offset/size) de cada imagen dentro de la zona de blobs.
 * Exportar construye un Blob compuesto (no copia los bytes en memoria) e importar lee cada imagen con
 * `file.slice()`, de modo que copias grandes no saturan la memoria del móvil.
 */
import {
  validateGarmentInput,
  type EnhanceStatus,
  type Garment,
  type ImageKind,
} from '../domain/garment'
import type { Outfit } from '../domain/outfit'
import { isGarmentV1, migrateGarmentV1 } from './migrations'
import { notifyDataChanged } from './events'
import { DB_VERSION, getDB } from './schema'

const MAGIC = 'ARMARIA'
const FORMAT_VERSION = 1
const HEADER_SIZE = 12 // 7 magic + 1 versión + 4 longitud del manifiesto
const MAX_MANIFEST = 50 * 1024 * 1024

export interface BackupImageEntry {
  garmentId: string
  kind: ImageKind
  type: string
  offset: number
  size: number
}

export interface BackupManifest {
  format: 'armaria-backup'
  formatVersion: number
  dbVersion: number
  exportedAt: number
  garments: Garment[]
  outfits: Outfit[]
  images: BackupImageEntry[]
}

export async function exportBackup(now = Date.now()): Promise<Blob> {
  const db = await getDB()
  const tx = db.transaction(['garments', 'images', 'outfits'], 'readonly')
  const [garments, outfits, images] = await Promise.all([
    tx.objectStore('garments').getAll(),
    tx.objectStore('outfits').getAll(),
    tx.objectStore('images').getAll(),
    tx.done,
  ])

  let offset = 0
  const entries: BackupImageEntry[] = images.map((img) => {
    const entry = { garmentId: img.garmentId, kind: img.kind, type: img.blob.type, offset, size: img.blob.size }
    offset += img.blob.size
    return entry
  })
  const manifest: BackupManifest = {
    format: 'armaria-backup',
    formatVersion: FORMAT_VERSION,
    dbVersion: DB_VERSION,
    exportedAt: now,
    garments,
    outfits,
    images: entries,
  }
  const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest))
  const header = new Uint8Array(HEADER_SIZE)
  header.set(new TextEncoder().encode(MAGIC), 0)
  header[7] = FORMAT_VERSION
  new DataView(header.buffer).setUint32(8, manifestBytes.length, true)

  return new Blob([header, manifestBytes, ...images.map((i) => i.blob)], { type: 'application/octet-stream' })
}

export function backupFileName(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `armaria-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.armaria`
}

export class BackupFormatError extends Error {}

/** Lee y valida la cabecera y el manifiesto sin tocar la base de datos. */
export async function readBackupManifest(file: Blob): Promise<{ manifest: BackupManifest; payloadStart: number }> {
  if (file.size < HEADER_SIZE) throw new BackupFormatError('Archivo demasiado pequeño')
  const header = new Uint8Array(await file.slice(0, HEADER_SIZE).arrayBuffer())
  if (new TextDecoder().decode(header.slice(0, 7)) !== MAGIC) throw new BackupFormatError('No es una copia de ArmarIA')
  if (header[7] > FORMAT_VERSION) throw new BackupFormatError(`Versión de copia no soportada (${header[7]})`)
  const manifestLength = new DataView(header.buffer).getUint32(8, true)
  if (manifestLength > MAX_MANIFEST || HEADER_SIZE + manifestLength > file.size) {
    throw new BackupFormatError('Manifiesto corrupto')
  }
  let manifest: BackupManifest
  try {
    manifest = JSON.parse(await file.slice(HEADER_SIZE, HEADER_SIZE + manifestLength).text())
  } catch {
    throw new BackupFormatError('Manifiesto ilegible')
  }
  const payloadStart = HEADER_SIZE + manifestLength
  // Copias hechas con la base v1: se adaptan a la forma actual antes de validar.
  if (Array.isArray(manifest?.garments)) manifest.garments = manifest.garments.map((g) => (isGarmentV1(g) ? migrateGarmentV1(g) : g))
  validateManifest(manifest, file.size - payloadStart)
  return { manifest, payloadStart }
}

const ENHANCE: EnhanceStatus[] = ['pending', 'skipped', 'done', 'failed', 'rejected']
const KINDS: ImageKind[] = ['original', 'base', 'mask', 'enhanced']

function validateManifest(m: BackupManifest, payloadSize: number): void {
  const fail = (msg: string): never => {
    throw new BackupFormatError(msg)
  }
  if (m?.format !== 'armaria-backup') fail('Formato desconocido')
  if (!Array.isArray(m.garments) || !Array.isArray(m.outfits) || !Array.isArray(m.images)) fail('Manifiesto incompleto')
  const ids = new Set<string>()
  for (const g of m.garments) {
    if (typeof g?.id !== 'string' || !g.id) fail('Prenda sin id')
    if (!Array.isArray(g.occasions) || !Array.isArray(g.seasons)) fail(`Prenda ${g.id} incompleta`)
    const errors = validateGarmentInput(g)
    if (errors.length) fail(`Prenda ${g.id}: ${errors.join(', ')}`)
    if (!ENHANCE.includes(g.enhance)) fail(`Prenda ${g.id}: estado no válido`)
    if (typeof g.createdAt !== 'number') fail(`Prenda ${g.id}: fecha no válida`)
    ids.add(g.id)
  }
  for (const o of m.outfits) {
    if (typeof o?.id !== 'string' || !Array.isArray(o.garmentIds)) fail('Outfit no válido')
  }
  for (const img of m.images) {
    if (!ids.has(img.garmentId)) fail('Imagen de una prenda inexistente')
    if (!KINDS.includes(img.kind)) fail('Tipo de imagen no válido')
    if (!(img.offset >= 0 && img.size >= 0 && img.offset + img.size <= payloadSize)) fail('Imagen fuera de rango')
  }
}

export type ImportMode = 'merge' | 'replace'

export interface ImportResult {
  garments: number
  outfits: number
  images: number
}

/**
 * Importa una copia. Primero valida todo; después escribe prenda a prenda
 * (leyendo solo las imágenes de esa prenda) para no cargar el archivo entero en memoria.
 * - merge: añade y sobrescribe las prendas/outfits con el mismo id.
 * - replace: borra todo lo existente antes de importar.
 */
export async function importBackup(file: Blob, mode: ImportMode = 'merge'): Promise<ImportResult> {
  const { manifest, payloadStart } = await readBackupManifest(file)
  const db = await getDB()

  if (mode === 'replace') {
    const tx = db.transaction(['garments', 'images', 'outfits'], 'readwrite')
    await Promise.all([
      tx.objectStore('garments').clear(),
      tx.objectStore('images').clear(),
      tx.objectStore('outfits').clear(),
      tx.done,
    ])
  }

  const imagesByGarment = new Map<string, BackupImageEntry[]>()
  for (const img of manifest.images) {
    const list = imagesByGarment.get(img.garmentId) ?? []
    list.push(img)
    imagesByGarment.set(img.garmentId, list)
  }
  let imageCount = 0
  for (const garment of manifest.garments) {
    const entries = imagesByGarment.get(garment.id) ?? []
    // Se materializan los bytes antes de abrir la transacción (IndexedDB no admite awaits ajenos dentro).
    const blobs = await Promise.all(
      entries.map(async (e) => {
        const start = payloadStart + e.offset
        const bytes = await file.slice(start, start + e.size).arrayBuffer()
        return { garmentId: garment.id, kind: e.kind, blob: new Blob([bytes], { type: e.type }) }
      }),
    )
    const images: Garment['images'] = {}
    for (const b of blobs) images[b.kind] = true

    const tx = db.transaction(['garments', 'images'], 'readwrite')
    const imageStore = tx.objectStore('images')
    const oldKeys = await imageStore.index('byGarment').getAllKeys(garment.id)
    await Promise.all([
      ...oldKeys.map((k) => imageStore.delete(k)),
      ...blobs.map((b) => imageStore.put(b)),
      tx.objectStore('garments').put({ ...garment, images }),
      tx.done,
    ])
    imageCount += blobs.length
  }

  const tx = db.transaction('outfits', 'readwrite')
  await Promise.all([...manifest.outfits.map((o) => tx.store.put(o)), tx.done])
  notifyDataChanged()

  return { garments: manifest.garments.length, outfits: manifest.outfits.length, images: imageCount }
}
