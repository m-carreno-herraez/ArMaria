// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { freshDB, pngBlob } from '../test/db'
import { addGarment, deleteGarment } from './garments'
import { deleteOutfit, getOutfit, listOutfits, saveOutfit, updateOutfit } from './outfits'

beforeEach(freshDB)

const garment = (category: 'tshirt' | 'trousers' | 'shoes') =>
  addGarment({ category, occasions: [], seasons: [], colors: ['black'] }, { original: pngBlob(category) })

describe('outfits repo', () => {
  it('guarda con nombre opcional, categoría y fecha, y lista de más nuevo a más antiguo', async () => {
    const [a, b, c] = await Promise.all([garment('tshirt'), garment('trousers'), garment('shoes')])
    const first = await saveOutfit({ garmentIds: [a.id, b.id] }, 100)
    const second = await saveOutfit({ garmentIds: [a.id, b.id, c.id], name: '  Lunes  ', occasion: 'business' }, 200)
    expect(first).toMatchObject({ name: '', garmentIds: [a.id, b.id], createdAt: 100 })
    expect(first.occasion).toBeUndefined()
    expect(second).toMatchObject({ name: 'Lunes', occasion: 'business', createdAt: 200 })
    expect((await listOutfits()).map((o) => o.id)).toEqual([second.id, first.id])
  })

  it('no duplica la misma combinación aunque cambie el orden', async () => {
    const [a, b] = await Promise.all([garment('tshirt'), garment('trousers')])
    const one = await saveOutfit({ garmentIds: [a.id, b.id] })
    const again = await saveOutfit({ garmentIds: [b.id, a.id] })
    expect(again.id).toBe(one.id)
    expect(await listOutfits()).toHaveLength(1)
  })

  it('exige al menos dos prendas', async () => {
    const a = await garment('tshirt')
    await expect(saveOutfit({ garmentIds: [a.id, a.id] })).rejects.toThrow(/dos prendas/)
  })

  it('cambia nombre y categoría sin tocar prendas ni fecha, y borra', async () => {
    const [a, b] = await Promise.all([garment('tshirt'), garment('trousers')])
    const o = await saveOutfit({ garmentIds: [a.id, b.id], occasion: 'casual' }, 50)
    const u = await updateOutfit(o.id, { name: ' Cena viernes ', occasion: undefined })
    expect(u).toMatchObject({ name: 'Cena viernes', garmentIds: [a.id, b.id], createdAt: 50 })
    expect(u.occasion).toBeUndefined()
    await deleteOutfit(o.id)
    expect(await getOutfit(o.id)).toBeUndefined()
  })

  it('guarda y cambia la temporada del outfit', async () => {
    const [a, b] = await Promise.all([garment('tshirt'), garment('trousers')])
    const o = await saveOutfit({ garmentIds: [a.id, b.id], occasion: 'dinner', season: 'winter' })
    expect(o).toMatchObject({ occasion: 'dinner', season: 'winter' })
    expect((await updateOutfit(o.id, { season: 'summer' })).season).toBe('summer')
    const cleared = await updateOutfit(o.id, { season: undefined })
    expect('season' in cleared).toBe(false)
    expect(cleared.occasion).toBe('dinner')
  })

  it('al borrar una prenda, desaparece de los outfits', async () => {
    const [a, b, c] = await Promise.all([garment('tshirt'), garment('trousers'), garment('shoes')])
    const o = await saveOutfit({ garmentIds: [a.id, b.id, c.id] })
    await deleteGarment(c.id)
    expect((await getOutfit(o.id))!.garmentIds).toEqual([a.id, b.id])
  })
})
