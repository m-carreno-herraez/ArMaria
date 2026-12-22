import { describe, expect, it } from 'vitest'
import { deltaE, rgbToLab } from './lab'

describe('rgbToLab', () => {
  it('negro, blanco y gris medio', () => {
    expect(rgbToLab(0, 0, 0)[0]).toBeCloseTo(0, 1)
    const white = rgbToLab(255, 255, 255)
    expect(white[0]).toBeCloseTo(100, 1)
    expect(Math.abs(white[1])).toBeLessThan(0.1)
    expect(rgbToLab(119, 119, 119)[0]).toBeCloseTo(50, 0)
  })
  it('valores de referencia conocidos (rojo y azul puros)', () => {
    const red = rgbToLab(255, 0, 0)
    expect(red[0]).toBeCloseTo(53.24, 0)
    expect(red[1]).toBeCloseTo(80.09, 0)
    expect(red[2]).toBeCloseTo(67.2, 0)
    const blue = rgbToLab(0, 0, 255)
    expect(blue[0]).toBeCloseTo(32.3, 0)
  })
  it('deltaE es 0 entre iguales y simétrica', () => {
    const a = rgbToLab(10, 100, 200)
    const b = rgbToLab(200, 100, 10)
    expect(deltaE(a, a)).toBe(0)
    expect(deltaE(a, b)).toBeCloseTo(deltaE(b, a))
    expect(deltaE(a, b)).toBeGreaterThan(50)
  })
})
