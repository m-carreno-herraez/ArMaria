import { describe, expect, it } from 'vitest'
import type { Category, ColorId, Garment, Occasion, Season } from './garment'
import { assignSlots, bySlotOrder, checkOutfit, currentSeason, missingSlots, outfitKey, slotOf, slotsOf, suggestOutfits } from './outfit'

let n = 0
function g(category: Category, colors: ColorId[], occasions: Occasion[] = [], seasons: Season[] = [], id = `g${++n}`): Garment {
  return { id, category, colors, occasions, seasons, createdAt: 0, updatedAt: 0, enhance: 'skipped', images: {} }
}

describe('huecos y temporada', () => {
  it('cada tipo va a su hueco', () => {
    expect(['tshirt', 'shirt', 'sweater'].map((c) => slotOf(c as Category))).toEqual(['top', 'top', 'top'])
    expect(slotOf('trousers')).toBe('bottom')
    expect(slotOf('shoes')).toBe('shoes')
    expect(slotOf('jacket')).toBe('jacket')
    expect(slotOf('coat')).toBe('coat')
  })

  it('el jersey puede ir arriba o como capa encima (hueco de chaqueta)', () => {
    expect(slotsOf('sweater')).toEqual(['top', 'jacket'])
    const sweater = g('sweater', ['grey'])
    const shirt = g('shirt', ['white'])
    // solo: va arriba
    expect([...assignSlots([sweater, g('trousers', ['blue'])])!.entries()].find(([, x]) => x === sweater)![0]).toBe('top')
    // con camisa: la camisa arriba y el jersey encima
    const placed = assignSlots([sweater, shirt])!
    expect(placed.get('top')).toBe(shirt)
    expect(placed.get('jacket')).toBe(sweater)
    // con chaqueta y camisa ya no cabe
    expect(assignSlots([sweater, shirt, g('jacket', ['black'])])).toBeNull()
  })

  it('temporada en España según el mes', () => {
    expect(currentSeason(new Date(2026, 11, 22))).toBe('winter')
    expect(currentSeason(new Date(2027, 1, 28))).toBe('winter')
    expect(currentSeason(new Date(2027, 3, 1))).toBe('spring')
    expect(currentSeason(new Date(2027, 6, 1))).toBe('summer')
    expect(currentSeason(new Date(2027, 9, 1))).toBe('autumn')
  })

  it('ordena de fuera hacia dentro, con el jersey encima de la camisa', () => {
    const shirt = g('shirt', ['white'])
    const sweater = g('sweater', ['grey'])
    expect(bySlotOrder([shirt, g('shoes', ['black']), sweater]).map((x) => x.category)).toEqual(['sweater', 'shirt', 'shoes'])
  })

  it('ordena de fuera hacia dentro', () => {
    const list = [g('shoes', ['black']), g('tshirt', ['white']), g('coat', ['beige']), g('trousers', ['blue']), g('jacket', ['black'])]
    expect(bySlotOrder(list).map((x) => x.category)).toEqual(['coat', 'jacket', 'tshirt', 'trousers', 'shoes'])
  })

  it('la clave no depende del orden', () => {
    expect(outfitKey(['b', 'a', 'c'])).toBe(outfitKey(['c', 'b', 'a']))
  })
})

describe('checkOutfit: color', () => {
  it('neutros con un solo color intenso combinan', () => {
    const c = checkOutfit([g('sweater', ['green']), g('trousers', ['blue']), g('shoes', ['brown'])])
    expect(c.problems).toEqual([])
    expect(c.reason).toBe('Neutros con un toque de verde')
  })

  it('el vaquero (azul en pantalón) cuenta como neutro, el azul arriba no', () => {
    expect(checkOutfit([g('tshirt', ['white']), g('trousers', ['blue']), g('shoes', ['black'])]).problems).toEqual([])
    expect(checkOutfit([g('tshirt', ['blue']), g('trousers', ['beige']), g('shoes', ['red'])]).problems).toEqual(['El azul y el rojo compiten entre sí'])
  })

  it('dos colores intensos solo si la guía los empareja', () => {
    expect(checkOutfit([g('sweater', ['purple']), g('trousers', ['grey']), g('shoes', ['green'])]).problems).toEqual([])
    expect(checkOutfit([g('sweater', ['orange']), g('trousers', ['grey']), g('shoes', ['pink'])]).problems).toEqual(['El naranja y el rosa compiten entre sí'])
  })

  it('más de dos colores intensos es demasiado', () => {
    const c = checkOutfit([g('sweater', ['purple']), g('trousers', ['green']), g('shoes', ['red'])])
    expect(c.problems[0]).toMatch(/Demasiados colores intensos/)
  })

  it('el color fuerte en una sola prenda, salvo total look', () => {
    expect(checkOutfit([g('sweater', ['red']), g('trousers', ['grey']), g('shoes', ['red'])]).problems).toEqual(['El rojo queda mejor en una sola prenda'])
    const total = checkOutfit([g('sweater', ['green']), g('trousers', ['green'])])
    expect(total.problems).toEqual([])
    expect(total.reason).toBe('Total look en verde')
  })

  it('negro y marino juntos no (en los zapatos sí se permite)', () => {
    expect(checkOutfit([g('sweater', ['navy']), g('trousers', ['black']), g('shoes', ['brown'])]).problems).toEqual(['El negro y el marino juntos parecen un error'])
    expect(checkOutfit([g('sweater', ['navy']), g('trousers', ['grey']), g('shoes', ['black'])]).problems).toEqual([])
  })

  it('tono sobre tono', () => {
    expect(checkOutfit([g('sweater', ['beige']), g('trousers', ['brown']), g('shoes', ['brown'])]).reason).toBe('Tono sobre tono')
  })

  it('jersey sobre camisa combina; dos jerséis a la vez no', () => {
    expect(checkOutfit([g('sweater', ['grey']), g('shirt', ['white']), g('trousers', ['blue']), g('shoes', ['black'])]).problems).toEqual([])
    expect(checkOutfit([g('sweater', ['grey']), g('sweater', ['beige']), g('trousers', ['blue'])]).problems).toEqual(['Dos jerséis a la vez sobran'])
  })

  it('dos prendas para el mismo hueco no', () => {
    expect(checkOutfit([g('tshirt', ['white']), g('shirt', ['white'])]).problems).toContain('Hay dos prendas para el mismo hueco')
  })
})

describe('checkOutfit: categoría y temporada', () => {
  it('calcula la categoría común (las prendas sin etiqueta sirven para todo) y no avisa si no hay ninguna', () => {
    const ok = checkOutfit([g('shirt', ['white'], ['business', 'casual']), g('trousers', ['grey'], ['business']), g('shoes', ['black'])])
    expect(ok.problems).toEqual([])
    expect(ok.occasions).toEqual(['business'])
    const mixed = checkOutfit([g('shirt', ['white'], ['dinner']), g('trousers', ['grey'], ['business'])])
    expect(mixed.problems).toEqual([])
    expect(mixed.occasions).toEqual([])
  })

  it('con una categoría elegida, dice qué prenda no encaja con artículo y verbo correctos', () => {
    const c = checkOutfit([g('sweater', ['grey'], ['casual']), g('trousers', ['black'], ['casual', 'dinner']), g('shoes', ['black'], ['casual'])], { occasion: 'dinner' })
    expect(c.problems).toEqual(['El jersey no es de Cena', 'Los zapatos no son de Cena'])
  })

  it('temporada: avisa de prendas fuera de temporada y del abrigo en verano', () => {
    const c = checkOutfit([g('tshirt', ['white'], [], ['summer']), g('trousers', ['blue']), g('coat', ['beige'])], { season: 'winter' })
    expect(c.problems).toEqual(['La camiseta no es de invierno'])
    expect(checkOutfit([g('tshirt', ['white']), g('coat', ['beige'])], { season: 'summer' }).problems).toEqual(['Un abrigo en verano sobra'])
  })
})

describe('suggestOutfits', () => {
  const wardrobe = [
    g('tshirt', ['white'], ['casual'], [], 'camiseta-blanca'),
    g('sweater', ['green'], ['casual'], ['winter'], 'jersey-verde'),
    g('shirt', ['white'], ['business'], [], 'camisa-blanca'),
    g('trousers', ['blue'], ['casual'], [], 'vaquero'),
    g('trousers', ['grey'], ['business'], [], 'pinzas-gris'),
    g('shoes', ['brown'], ['casual', 'business'], [], 'mocasines'),
    g('shoes', ['red'], ['casual'], [], 'bailarinas-rojas'),
    g('jacket', ['black'], ['business'], [], 'americana'),
    g('coat', ['beige'], ['casual', 'business'], ['autumn', 'winter'], 'abrigo-camel'),
    g('tshirt', ['yellow'], ['casual'], ['summer'], 'camiseta-amarilla'),
  ]

  it('solo propone combinaciones sin problemas, con parte de arriba, pantalón y zapatos', () => {
    const s = suggestOutfits(wardrobe, { season: 'winter' })
    expect(s.length).toBeGreaterThan(0)
    for (const o of s) {
      expect(checkOutfit(o.garments, { season: 'winter' }).problems).toEqual([])
      const slots = o.garments.map((x) => slotOf(x.category))
      expect(slots).toEqual(expect.arrayContaining(['top', 'bottom', 'shoes']))
    }
  })

  it('respeta la temporada (no saca la camiseta de verano en invierno)', () => {
    const ids = suggestOutfits(wardrobe, { season: 'winter' }).flatMap((o) => o.garments.map((x) => x.id))
    expect(ids).not.toContain('camiseta-amarilla')
  })

  it('sin categoría elegida, no mezcla prendas que no comparten ninguna', () => {
    const s = suggestOutfits([g('shirt', ['white'], ['dinner']), g('trousers', ['grey'], ['business']), g('shoes', ['black'])])
    expect(s).toEqual([])
  })

  it('puede proponer un jersey encima de una camisa', () => {
    const s = suggestOutfits(
      [g('shirt', ['white'], [], [], 'camisa'), g('sweater', ['grey'], [], [], 'jersey-gris'), g('trousers', ['blue'], [], [], 'vaquero'), g('shoes', ['brown'], [], [], 'mocasin')],
      { occasion: 'business' },
    )
    const layered = s.find((o) => o.garments.some((x) => x.id === 'camisa') && o.garments.some((x) => x.id === 'jersey-gris'))
    expect(layered).toBeDefined()
    for (const o of s) expect(new Set(o.garments.map((x) => x.id)).size).toBe(o.garments.length)
  })

  it('respeta la categoría elegida', () => {
    const s = suggestOutfits(wardrobe, { occasion: 'business', season: 'winter' })
    expect(s.length).toBeGreaterThan(0)
    for (const o of s) for (const x of o.garments) expect(x.occasions.length === 0 || x.occasions.includes('business')).toBe(true)
  })

  it('en Business añade la americana y en invierno el abrigo cuando suman', () => {
    const [best] = suggestOutfits(wardrobe, { occasion: 'business', season: 'winter' })
    expect(best.garments.map((x) => x.id)).toEqual(expect.arrayContaining(['americana', 'camisa-blanca', 'pinzas-gris']))
  })

  it('no repite lo excluido y respeta el límite y las repeticiones', () => {
    const all = suggestOutfits(wardrobe, { season: 'winter' })
    const rest = suggestOutfits(wardrobe, { season: 'winter', exclude: new Set([all[0].key]) })
    expect(rest.map((o) => o.key)).not.toContain(all[0].key)
    expect(suggestOutfits(wardrobe, { season: 'winter', limit: 2 })).toHaveLength(2)
    const counts = new Map<string, number>()
    for (const o of all) for (const x of o.garments) counts.set(x.id, (counts.get(x.id) ?? 0) + 1)
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(3)
  })

  it('si el abrigo agota sus repeticiones, propone las bases sin él en vez de quedarse corto', () => {
    const small = [
      g('tshirt', ['white'], [], [], 't1'), g('tshirt', ['grey'], [], [], 't2'), g('sweater', ['green'], [], [], 't3'),
      g('trousers', ['blue'], [], [], 'p1'), g('trousers', ['beige'], [], [], 'p2'),
      g('shoes', ['brown'], [], [], 's1'), g('shoes', ['black'], [], [], 's2'),
      g('coat', ['black'], [], ['winter'], 'c1'),
    ]
    const s = suggestOutfits(small, { season: 'winter' })
    // 3 partes de arriba x 2 pantalones x 2 zapatos = 12 bases; ninguna queda fuera por el abrigo
    expect(s.length).toBe(new Set(s.map((o) => o.garments.filter((x) => x.category !== 'coat').map((x) => x.id).join())).size)
    expect(s.length).toBeGreaterThanOrEqual(10)
  })

  it('si una versión de la base se guardó o descartó, no vuelve con otra capa', () => {
    const all = suggestOutfits(wardrobe, { season: 'winter' })
    const first = all[0]
    const baseIds = first.garments.filter((x) => !['coat', 'jacket'].includes(x.category)).map((x) => x.id)
    const rest = suggestOutfits(wardrobe, { season: 'winter', exclude: new Set([first.key]) })
    for (const o of rest) expect(baseIds.every((id) => o.garments.some((x) => x.id === id))).toBe(false)
  })

  it('es determinista con la misma semilla', () => {
    expect(suggestOutfits(wardrobe, { seed: 7 }).map((o) => o.key)).toEqual(suggestOutfits(wardrobe, { seed: 7 }).map((o) => o.key))
  })

  it('dice qué falta para poder sugerir', () => {
    expect(missingSlots([g('tshirt', ['white'])])).toEqual(['bottom', 'shoes'])
    expect(missingSlots(wardrobe, { occasion: 'dinner' })).toEqual(['top', 'bottom', 'shoes'])
    expect(missingSlots(wardrobe)).toEqual([])
    expect(suggestOutfits([g('tshirt', ['white'])])).toEqual([])
  })
})
