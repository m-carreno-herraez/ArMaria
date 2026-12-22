// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { displayImageKind } from '../domain/garment'
import { freshDB, pngBlob } from '../test/db'
import { addGarment, deleteGarment, getGarment, getImage, listGarments, putImage, updateGarment } from './garments'
import { getDB } from './schema'

const input = { category: 'tshirt', occasions: ['casual', 'business'], seasons: ['summer'], colors: ['red', 'white'] } as const

beforeEach(freshDB)

describe('garments repo', () => {
  it('guarda una prenda con id, categoría, ocasiones, temporada, color, fecha y estado pending', async () => {
    const g = await addGarment({ ...input, occasions: [...input.occasions], seasons: [...input.seasons], colors: [...input.colors] }, {
      original: pngBlob('o'),
      base: pngBlob('b'),
    })
    const stored = await getGarment(g.id)
    expect(stored).toMatchObject({
      id: g.id,
      category: 'tshirt',
      occasions: ['casual', 'business'],
      seasons: ['summer'],
      colors: ['red', 'white'],
      enhance: 'pending',
      images: { original: true, base: true },
    })
    expect(typeof stored!.createdAt).toBe('number')
    expect(await (await getImage(g.id, 'original'))!.text()).toBe('fake-png:o')
    expect((await getImage(g.id, 'base'))!.type).toBe('image/png')
    expect(await getImage(g.id, 'enhanced')).toBeUndefined()
  })

  it('si no se quiere alisar, guarda el estado skipped y se muestra la base', async () => {
    const g = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('o'), base: pngBlob('b') }, 'skipped')
    expect((await getGarment(g.id))!.enhance).toBe('skipped')
    expect(displayImageKind(g)).toBe('base')
  })

  it('exige imagen original y datos válidos', async () => {
    await expect(addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, {})).rejects.toThrow(/original/)
    await expect(
      addGarment({ ...input, occasions: [], seasons: [], colors: [] }, { original: pngBlob('o') }),
    ).rejects.toThrow(/color/)
    expect(await listGarments()).toEqual([])
  })

  it('lista de más reciente a más antigua', async () => {
    const a = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('a') })
    await new Promise((r) => setTimeout(r, 5))
    const b = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('b') })
    expect((await listGarments()).map((g) => g.id)).toEqual([b.id, a.id])
  })

  it('actualiza campos sin tocar id, createdAt ni images', async () => {
    const g = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('o') })
    const u = await updateGarment(g.id, { enhance: 'done', category: 'trousers' })
    expect(u).toMatchObject({ id: g.id, createdAt: g.createdAt, enhance: 'done', category: 'trousers', images: { original: true } })
    expect(u.updatedAt).toBeGreaterThanOrEqual(g.updatedAt)
  })

  it('putImage añade una variante y la marca en la prenda', async () => {
    const g = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('o') })
    await putImage(g.id, 'enhanced', pngBlob('e'))
    expect((await getGarment(g.id))!.images).toEqual({ original: true, enhanced: true })
    expect(await (await getImage(g.id, 'enhanced'))!.text()).toBe('fake-png:e')
  })

  it('borrar elimina imágenes y la quita de los outfits', async () => {
    const g = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('o'), base: pngBlob('b') })
    const keep = await addGarment({ ...input, occasions: [], seasons: [], colors: ['red'] }, { original: pngBlob('k') })
    const db = await getDB()
    await db.put('outfits', { id: 'o1', name: 'x', garmentIds: [g.id, keep.id], createdAt: 1 })

    await deleteGarment(g.id)
    expect(await getGarment(g.id)).toBeUndefined()
    expect(await getImage(g.id, 'original')).toBeUndefined()
    expect(await getImage(g.id, 'base')).toBeUndefined()
    expect((await db.get('outfits', 'o1'))!.garmentIds).toEqual([keep.id])
    expect(await getImage(keep.id, 'original')).toBeDefined()
  })
})
