import { describe, expect, it } from 'vitest'
import { draftProblem, draftToInput, EMPTY_DRAFT } from './draft'

describe('draft', () => {
  it('indica qué falta, por orden', () => {
    expect(draftProblem(EMPTY_DRAFT)).toBe('Elige el tipo de prenda')
    expect(draftProblem({ ...EMPTY_DRAFT, category: 'shoes' })).toBe('Elige al menos un color')
    expect(draftProblem({ ...EMPTY_DRAFT, category: 'shoes', colors: ['black'] })).toBeNull()
  })
  it('las categorías de uso y la temporada son opcionales', () => {
    expect(draftToInput({ category: 'coat', occasions: [], seasons: [], colors: ['navy'] })).toEqual({
      category: 'coat', occasions: [], seasons: [], colors: ['navy'],
    })
  })
  it('no convierte un borrador incompleto', () => {
    expect(() => draftToInput(EMPTY_DRAFT)).toThrow('Elige el tipo de prenda')
  })
})
