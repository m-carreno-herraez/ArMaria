import { describe, expect, it } from 'vitest'
import type { Garment } from '../../domain/garment'
import { applyFilters, countActive, NO_FILTERS } from './filters'

const g = (id: string, category: Garment['category'], occasions: Garment['occasions'], colors: Garment['colors']): Garment => ({
  id, category, occasions, colors, seasons: [], createdAt: 0, updatedAt: 0, enhance: 'pending', images: {},
})
const all = [
  g('1', 'tshirt', ['casual'], ['red']),
  g('2', 'trousers', ['casual', 'business'], ['navy']),
  g('3', 'shoes', ['dinner'], ['black', 'white']),
  g('4', 'tshirt', ['business'], ['white']),
]
const ids = (l: Garment[]) => l.map((x) => x.id)

describe('applyFilters', () => {
  it('sin filtros devuelve todo en el mismo orden', () => {
    expect(ids(applyFilters(all, NO_FILTERS))).toEqual(['1', '2', '3', '4'])
  })
  it('por tipo', () => {
    expect(ids(applyFilters(all, { ...NO_FILTERS, category: 'tshirt' }))).toEqual(['1', '4'])
  })
  it('varias categorías de uso: basta con una', () => {
    expect(ids(applyFilters(all, { ...NO_FILTERS, occasions: ['dinner', 'business'] }))).toEqual(['2', '3', '4'])
  })
  it('varios colores: basta con uno, y cuenta cualquiera de los colores de la prenda', () => {
    expect(ids(applyFilters(all, { ...NO_FILTERS, colors: ['white'] }))).toEqual(['3', '4'])
    expect(ids(applyFilters(all, { ...NO_FILTERS, colors: ['red', 'navy'] }))).toEqual(['1', '2'])
  })
  it('entre grupos se combinan con Y', () => {
    expect(ids(applyFilters(all, { category: 'tshirt', occasions: ['business'], colors: ['white'] }))).toEqual(['4'])
    expect(applyFilters(all, { category: 'shoes', occasions: ['casual'], colors: [] })).toEqual([])
  })
  it('cuenta los filtros activos', () => {
    expect(countActive(NO_FILTERS)).toBe(0)
    expect(countActive({ category: 'shoes', occasions: ['casual', 'dinner'], colors: ['red'] })).toBe(4)
  })
})
