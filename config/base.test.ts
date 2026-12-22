import { describe, expect, it } from 'vitest'
import { resolveBase } from './base'

describe('resolveBase', () => {
  it.each([
    [undefined, '/'],
    ['', '/'],
    ['/', '/'],
    ['ArmarIA', '/ArmarIA/'],
    ['/ArmarIA', '/ArmarIA/'],
    ['/ArmarIA/', '/ArmarIA/'],
    ['  //ArmarIA//  ', '/ArmarIA/'],
  ])('%j → %s', (input, expected) => {
    expect(resolveBase(input)).toBe(expected)
  })
})
