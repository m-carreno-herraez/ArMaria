import { describe, expect, it } from 'vitest'
import { CATEGORIES, createGarment, displayImageKind, labelOf, validateGarmentInput, type GarmentInput } from './garment'

const ok: GarmentInput = { category: 'tshirt', occasions: ['casual'], seasons: ['summer'], colors: ['red'] }

describe('garment', () => {
  it('valida tipo, categorías, temporadas y colores', () => {
    expect(validateGarmentInput(ok)).toEqual([])
    // @ts-expect-error valores no válidos a propósito
    expect(validateGarmentInput({ category: 'x', occasions: ['y'], seasons: ['z'], colors: ['rojo'] })).toHaveLength(4)
  })

  it('acepta Jersey como tipo de prenda', () => {
    expect(validateGarmentInput({ ...ok, category: 'sweater' })).toEqual([])
    expect(labelOf(CATEGORIES, 'sweater')).toBe('Jersey')
  })

  it('exige entre 1 y 3 colores distintos', () => {
    expect(validateGarmentInput({ ...ok, colors: [] })).toEqual(['Elige al menos un color'])
    expect(validateGarmentInput({ ...ok, colors: ['red', 'blue', 'green', 'black'] })).toEqual(['Máximo 3 colores'])
    expect(validateGarmentInput({ ...ok, colors: ['red', 'red'] })).toEqual(['Color no válido'])
    expect(validateGarmentInput({ ...ok, colors: ['red', 'blue', 'green'] })).toEqual([])
  })

  it('crea con estado pending y sin duplicados', () => {
    const g = createGarment({ category: 'coat', occasions: ['casual', 'casual'], seasons: [], colors: ['navy'] }, 100, 'id1')
    expect(g).toEqual({
      id: 'id1', category: 'coat', occasions: ['casual'], seasons: [], colors: ['navy'],
      createdAt: 100, updatedAt: 100, enhance: 'pending', images: {},
    })
  })

  it('elige la imagen a mostrar', () => {
    expect(displayImageKind({ enhance: 'pending', images: { original: true } })).toBe('original')
    expect(displayImageKind({ enhance: 'pending', images: { original: true, base: true } })).toBe('base')
    expect(displayImageKind({ enhance: 'done', images: { original: true, base: true, enhanced: true } })).toBe('enhanced')
    expect(displayImageKind({ enhance: 'rejected', images: { base: true, enhanced: true } })).toBe('base')
  })
})
