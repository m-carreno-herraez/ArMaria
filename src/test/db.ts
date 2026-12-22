// Utilidades para tests de IndexedDB (entorno node + fake-indexeddb).
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { resetDBConnection } from '../db/schema'

export async function freshDB(): Promise<void> {
  await resetDBConnection()
  globalThis.indexedDB = new IDBFactory()
}

export const pngBlob = (label: string) => new Blob([`fake-png:${label}`], { type: 'image/png' })
