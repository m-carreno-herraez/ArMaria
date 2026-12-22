import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { COLORS, dominantColors, isColorId, nearestColor } from './colors'

function image(w: number, h: number, paint: (x: number, y: number) => [number, number, number]) {
  const rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y)
      rgba.set([r, g, b, 255], (y * w + x) * 4)
    }
  return rgba
}

describe('nearestColor', () => {
  it.each([
    [[0, 0, 0], 'black'],
    [[250, 250, 250], 'white'],
    [[140, 140, 140], 'grey'],
    [[180, 40, 30], 'red'],
    [[30, 100, 190], 'blue'],
    [[25, 40, 80], 'navy'],
    [[60, 125, 70], 'green'],
    [[235, 200, 50], 'yellow'],
    [[230, 150, 180], 'pink'],
  ] as [[number, number, number], string][])('%j → %s', (rgb, expected) => {
    expect(nearestColor(...rgb)).toBe(expected)
  })
})

describe('dominantColors', () => {
  const W = 40
  const H = 40
  it('una prenda de un solo color devuelve un solo color', () => {
    expect(dominantColors(image(W, H, () => [180, 38, 30]), null)).toEqual(['red'])
  })

  it('el sombreado de un mismo color no crea colores extra', () => {
    const rgba = image(W, H, (_, y) => (y % 5 === 0 ? [140, 28, 22] : [180, 38, 30]))
    expect(dominantColors(rgba, null)).toEqual(['red'])
  })

  it('devuelve hasta 3 colores, de mayor a menor presencia', () => {
    const rgba = image(W, H, (x) => (x < 20 ? [20, 20, 20] : x < 32 ? [245, 245, 245] : [180, 38, 30]))
    expect(dominantColors(rgba, null)).toEqual(['black', 'white', 'red'])
  })

  it('nunca devuelve más de 3', () => {
    const rgba = image(W, H, (x) => [[20, 20, 20], [245, 245, 245], [180, 38, 30], [30, 100, 190]][Math.floor(x / 10)] as [number, number, number])
    expect(dominantColors(rgba, null)).toHaveLength(3)
  })

  it('ignora colores que ocupan menos del mínimo (ruido, etiquetas, costuras)', () => {
    const rgba = image(W, H, (x, y) => (x < 3 && y < 3 ? [245, 245, 245] : [180, 38, 30]))
    expect(dominantColors(rgba, null)).toEqual(['red'])
  })

  it('con máscara solo cuenta la prenda, no el fondo', () => {
    const rgba = image(W, H, (x) => (x < 20 ? [180, 38, 30] : [245, 245, 245]))
    const mask = new Uint8ClampedArray(W * H)
    for (let y = 0; y < H; y++) for (let x = 0; x < 20; x++) mask[y * W + x] = 255
    expect(dominantColors(rgba, mask)).toEqual(['red'])
  })

  it('los bordes suaves de la máscara no cuentan', () => {
    const rgba = image(W, H, () => [180, 38, 30])
    const mask = new Uint8ClampedArray(W * H).fill(100)
    expect(dominantColors(rgba, mask)).toEqual([])
  })

  it('rechaza una máscara de tamaño distinto', () => {
    expect(() => dominantColors(image(4, 4, () => [0, 0, 0]), new Uint8Array(3))).toThrow()
  })
})

describe('paleta', () => {
  it('ids únicos y reconocibles', () => {
    expect(new Set(COLORS.map((c) => c.id)).size).toBe(COLORS.length)
    expect(isColorId('red')).toBe(true)
    expect(isColorId('rojo')).toBe(false)
  })

  it('cada color de la paleta se clasifica a sí mismo', () => {
    for (const c of COLORS) {
      const n = parseInt(c.hex.slice(1), 16)
      expect(nearestColor((n >> 16) & 255, (n >> 8) & 255, n & 255)).toBe(c.id)
    }
  })

  it('el CSS de las muestras usa los mismos hex que la paleta', () => {
    const css = readFileSync('src/styles/components.css', 'utf8').toLowerCase()
    for (const c of COLORS) expect(css, `swatch ${c.id}`).toContain(`[data-color='${c.id}']`.toLowerCase())
    for (const c of COLORS) expect(css, `hex ${c.id}`).toContain(c.hex.toLowerCase())
  })
})
