// @vitest-environment node
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetDBConnection } from './schema'
import { isGarmentV1, migrateGarmentV1 } from './migrations'
import { getGarment, listGarments } from './garments'

const v1 = (over: Record<string, unknown> = {}) => ({
  id: 'g1', category: 'top', occasions: ['work', 'party'], seasons: ['winter'], color: '#b3261e',
  createdAt: 1, updatedAt: 1, enhance: 'pending', images: { original: true as const }, ...over,
})

describe('migrateGarmentV1', () => {
  it('traduce tipo, categorías y color', () => {
    const g = migrateGarmentV1(v1())
    expect(g.category).toBe('tshirt')
    expect(g.occasions).toEqual(['business', 'dinner'])
    expect(g.colors).toEqual(['red'])
    expect('color' in g).toBe(false)
    expect(g.images).toEqual({ original: true })
  })
  it('sin duplicados y con tipos desconocidos usa un valor seguro', () => {
    const g = migrateGarmentV1(v1({ category: 'rareza', occasions: ['party', 'formal'], color: 'nada' }))
    expect(g.category).toBe('tshirt')
    expect(g.occasions).toEqual(['dinner'])
    expect(g.colors).toEqual(['grey'])
  })
  it('reconoce la forma antigua', () => {
    expect(isGarmentV1(v1())).toBe(true)
    expect(isGarmentV1({ ...v1(), colors: ['red'] })).toBe(false)
  })
})

describe('actualización real de IndexedDB v1 → v2', () => {
  beforeEach(async () => {
    await resetDBConnection()
    globalThis.indexedDB = new IDBFactory()
  })

  it('migra las prendas existentes al abrir la base', async () => {
    // Base creada exactamente como en la versión 1
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('armaria', 1)
      req.onupgradeneeded = () => {
        const db = req.result
        const garments = db.createObjectStore('garments', { keyPath: 'id' })
        garments.createIndex('byCategory', 'category')
        garments.createIndex('byCreatedAt', 'createdAt')
        garments.add(v1())
        garments.add(v1({ id: 'g2', category: 'shoes', color: '#111111', occasions: ['sport'], createdAt: 2 }))
        const images = db.createObjectStore('images', { keyPath: ['garmentId', 'kind'] })
        images.createIndex('byGarment', 'garmentId')
        const outfits = db.createObjectStore('outfits', { keyPath: 'id' })
        outfits.createIndex('byCreatedAt', 'createdAt')
      }
      req.onsuccess = () => (req.result.close(), resolve())
      req.onerror = () => reject(req.error)
    })

    const all = await listGarments()
    expect(all.map((g) => g.id)).toEqual(['g2', 'g1'])
    expect(await getGarment('g1')).toMatchObject({ category: 'tshirt', colors: ['red'], occasions: ['business', 'dinner'] })
    expect(await getGarment('g2')).toMatchObject({ category: 'shoes', colors: ['black'], occasions: ['casual'] })
  })
})
