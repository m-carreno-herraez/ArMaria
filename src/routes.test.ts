import { describe, expect, it } from 'vitest'
import { href, parseHash } from './routes'

describe('parseHash', () => {
  it.each([
    ['', { id: 'armario', params: [] }],
    ['#', { id: 'armario', params: [] }],
    ['#/outfit', { id: 'outfit', params: [] }],
    ['#outfit', { id: 'outfit', params: [] }],
    ['#/armario/nueva', { id: 'armario', params: ['nueva'] }],
    ['#/armario/abc-123/', { id: 'armario', params: ['abc-123'] }],
    ['#/ajustes?x=1', { id: 'ajustes', params: [] }],
    ['#/desconocida/abc', { id: 'armario', params: [] }],
  ])('%j', (hash, expected) => {
    expect(parseHash(hash)).toEqual(expected)
  })

  it('href y parseHash son inversos', () => {
    expect(parseHash(href('armario', 'a b/c'))).toEqual({ id: 'armario', params: ['a b/c'] })
  })
})
