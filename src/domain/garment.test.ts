import { describe, expect, it } from 'vitest'
import { createGarment, displayImageKind, validateGarmentInput } from './garment'

const ok = { category: 'top', occasions: ['casual'], seasons: ['summer'], color: '#ff0000' } as const

describe('garment', () => {
  it('valida categoría, ocasiones, temporadas y color', () => {
    expect(validateGarmentInput({ ...ok, occasions: [...ok.occasions], seasons: [...ok.seasons] })).toEqual([])
    // @ts-expect-error valores no válidos a propósito
    expect(validateGarmentInput({ category: 'x', occasions: ['y'], seasons: ['z'], color: 'red' })).toHaveLength(4)
  })

  it('crea con estado pending, sin duplicados y color en minúsculas', () => {
    const g = createGarment({ category: 'top', occasions: ['casual', 'casual'], seasons: [], color: '#FF0000' }, 100, 'id1')
    expect(g).toEqual({
      id: 'id1', category: 'top', occasions: ['casual'], seasons: [], color: '#ff0000',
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
