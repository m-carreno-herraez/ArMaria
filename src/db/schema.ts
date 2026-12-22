import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Garment, ImageKind } from '../domain/garment'
import type { Outfit } from '../domain/outfit'

export const DB_NAME = 'armaria'
export const DB_VERSION = 1

export interface StoredImage {
  garmentId: string
  kind: ImageKind
  blob: Blob
}

export interface ArmariaDB extends DBSchema {
  garments: {
    key: string
    value: Garment
    indexes: { byCategory: string; byCreatedAt: number }
  }
  images: {
    key: [string, ImageKind]
    value: StoredImage
    indexes: { byGarment: string }
  }
  outfits: {
    key: string
    value: Outfit
    indexes: { byCreatedAt: number }
  }
}

export type DB = IDBPDatabase<ArmariaDB>

let dbPromise: Promise<DB> | null = null

export function getDB(): Promise<DB> {
  dbPromise ??= openDB<ArmariaDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      // Migraciones incrementales: añadir `if (oldVersion < N)` por cada versión nueva.
      if (oldVersion < 1) {
        const garments = db.createObjectStore('garments', { keyPath: 'id' })
        garments.createIndex('byCategory', 'category')
        garments.createIndex('byCreatedAt', 'createdAt')
        const images = db.createObjectStore('images', { keyPath: ['garmentId', 'kind'] })
        images.createIndex('byGarment', 'garmentId')
        const outfits = db.createObjectStore('outfits', { keyPath: 'id' })
        outfits.createIndex('byCreatedAt', 'createdAt')
      }
    },
    blocking() {
      // Otra pestaña necesita una versión nueva: cerramos para no bloquearla.
      void dbPromise?.then((db) => db.close())
      dbPromise = null
    },
  })
  return dbPromise
}

/** Solo para tests: cierra y olvida la conexión. */
export async function resetDBConnection(): Promise<void> {
  if (dbPromise) (await dbPromise).close()
  dbPromise = null
}
