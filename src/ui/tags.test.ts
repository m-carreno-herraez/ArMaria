import { describe, expect, it } from 'vitest'
import { toggleMulti, toggleSingle } from './tags'

describe('toggleSingle', () => {
  it('elige, cambia y deselecciona', () => {
    expect(toggleSingle<string>(null, 'a')).toBe('a')
    expect(toggleSingle<string>('a', 'b')).toBe('b')
    expect(toggleSingle<string>('a', 'a')).toBeNull()
  })
})

describe('toggleMulti', () => {
  it('añade y quita sin mutar', () => {
    const base = ['a']
    expect(toggleMulti(base, 'b')).toEqual(['a', 'b'])
    expect(toggleMulti(['a', 'b'], 'a')).toEqual(['b'])
    expect(base).toEqual(['a'])
  })
  it('respeta el máximo (3 colores) pero siempre deja quitar', () => {
    expect(toggleMulti(['a', 'b', 'c'], 'd', 3)).toEqual(['a', 'b', 'c'])
    expect(toggleMulti(['a', 'b', 'c'], 'b', 3)).toEqual(['a', 'c'])
    expect(toggleMulti(['a', 'b'], 'c', 3)).toEqual(['a', 'b', 'c'])
  })
})
