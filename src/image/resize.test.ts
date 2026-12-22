import { describe, expect, it } from 'vitest'
import { fitWithin } from './resize'

describe('fitWithin', () => {
  it('reduce manteniendo proporción por el lado largo', () => {
    expect(fitWithin(4000, 3000, 1024)).toEqual({ width: 1024, height: 768 })
    expect(fitWithin(3000, 4000, 1024)).toEqual({ width: 768, height: 1024 })
  })
  it('no amplía imágenes pequeñas', () => {
    expect(fitWithin(800, 600, 1024)).toEqual({ width: 800, height: 600 })
  })
  it('nunca devuelve 0', () => {
    expect(fitWithin(10000, 1, 1024)).toEqual({ width: 1024, height: 1 })
  })
  it('rechaza dimensiones no válidas', () => {
    expect(() => fitWithin(0, 10, 1024)).toThrow()
  })
})
