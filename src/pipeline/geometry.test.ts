import { describe, expect, it } from 'vitest'
import { cleanMask, layoutCentered, maskBounds } from './geometry'

function maskWithRect(w: number, h: number, x0: number, y0: number, x1: number, y1: number, value = 255) {
  const m = new Uint8Array(w * h)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y * w + x] = value
  return m
}

describe('maskBounds', () => {
  it('encuentra el rectángulo de la prenda', () => {
    expect(maskBounds(maskWithRect(20, 10, 3, 2, 8, 6), 20, 10)).toEqual({ x: 3, y: 2, width: 6, height: 5 })
  })
  it('ignora ruido por debajo del umbral', () => {
    const m = maskWithRect(20, 10, 3, 2, 8, 6)
    m[0] = 20 // ruido tenue en la esquina
    m[20 * 10 - 1] = 31
    expect(maskBounds(m, 20, 10)).toEqual({ x: 3, y: 2, width: 6, height: 5 })
  })
  it('devuelve null si no hay prenda', () => {
    expect(maskBounds(new Uint8Array(100), 10, 10)).toBeNull()
  })
  it('rechaza una máscara de tamaño incorrecto', () => {
    expect(() => maskBounds(new Uint8Array(5), 10, 10)).toThrow()
  })
  it('un solo píxel cuenta', () => {
    expect(maskBounds(maskWithRect(5, 5, 4, 4, 4, 4), 5, 5)).toEqual({ x: 4, y: 4, width: 1, height: 1 })
  })
})

describe('layoutCentered', () => {
  it('centra una prenda apaisada y respeta el margen', () => {
    const { dest } = layoutCentered({ x: 0, y: 0, width: 200, height: 100 }, 1000, 0.1)
    expect(dest).toEqual({ x: 100, y: 300, width: 800, height: 400 })
  })
  it('centra una prenda vertical', () => {
    const { dest } = layoutCentered({ x: 5, y: 5, width: 100, height: 400 }, 1000, 0.1)
    expect(dest).toEqual({ x: 400, y: 100, width: 200, height: 800 })
  })
  it('amplía prendas pequeñas hasta ocupar el cuadrado útil', () => {
    const { dest } = layoutCentered({ x: 0, y: 0, width: 10, height: 10 }, 1024, 0.08)
    expect(dest.width).toBeCloseTo(1024 * 0.84)
    expect(dest.x).toBeCloseTo(dest.y)
  })
  it('conserva la proporción', () => {
    const { dest } = layoutCentered({ x: 0, y: 0, width: 333, height: 777 })
    expect(dest.width / dest.height).toBeCloseTo(333 / 777)
  })
  it('rechaza recortes vacíos', () => {
    expect(() => layoutCentered({ x: 0, y: 0, width: 0, height: 5 })).toThrow()
  })
})

describe('cleanMask', () => {
  const W = 60
  const H = 40
  const fill = (m: Uint8Array, x0: number, y0: number, x1: number, y1: number, v = 255) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m[y * W + x] = v
  }

  it('descarta motas tenues y un resto sólido diminuto, y no los incluye en el recorte', () => {
    const m = new Uint8Array(W * H)
    fill(m, 20, 10, 39, 29) // prenda 20x20
    fill(m, 2, 2, 4, 3, 90) // mota tenue (nunca llega a sólida)
    fill(m, 55, 35, 55, 35, 255) // 1 píxel sólido: diminuto frente a la prenda
    const out = cleanMask(m, W, H)!
    expect(out.bounds).toEqual({ x: 20, y: 10, width: 20, height: 20 })
    expect(out.kept).toBe(1)
    expect(out.dropped).toBe(1) // la mota tenue ni siquiera cuenta como pieza
    expect(out.data[2 * W + 2]).toBe(0)
    expect(out.data[15 * W + 25]).toBe(255)
  })

  it('descarta manchas de fondo grandes (hasta ~15 % de la prenda) y el recorte se ajusta a la prenda', () => {
    const m = new Uint8Array(W * H)
    fill(m, 20, 10, 39, 29) // prenda: 400 px
    fill(m, 2, 2, 8, 9) // mancha sólida de 56 px = 14 % de la prenda
    fill(m, 50, 30, 57, 36) // otra de 56 px
    const out = cleanMask(m, W, H)!
    expect(out.kept).toBe(1)
    expect(out.dropped).toBe(2)
    expect(out.bounds).toEqual({ x: 20, y: 10, width: 20, height: 20 })
  })

  it('corta el puente tenue que une una mancha de fondo a la prenda', () => {
    const m = new Uint8Array(W * H)
    fill(m, 20, 10, 39, 29) // prenda: 400 px
    fill(m, 50, 14, 55, 19) // mancha sólida de 36 px
    fill(m, 40, 16, 49, 16, 60) // puente tenue que las une (por encima del umbral, por debajo de sólido)
    const out = cleanMask(m, W, H)!
    expect(out.kept).toBe(1)
    expect(out.dropped).toBe(1)
    expect(out.data[16 * W + 52]).toBe(0) // la mancha ya no está
    expect(out.bounds.x + out.bounds.width).toBeLessThanOrEqual(43) // el recorte llega solo un poco más allá de la prenda
    expect(out.data[16 * W + 40]).toBe(60) // el borde suave pegado a la prenda se conserva
  })

  it('rellena los huecos pequeños dentro de la prenda y respeta los grandes', () => {
    const m = new Uint8Array(W * H)
    fill(m, 10, 5, 49, 34) // prenda 40x30 = 1200 px
    fill(m, 25, 15, 26, 16, 0) // hueco de 4 px, rodeado de prenda
    m[20 * W + 30] = 60 // píxel dudoso suelto
    fill(m, 15, 8, 24, 12, 0) // hueco real de 50 px (> 2 % de la prenda)
    const out = cleanMask(m, W, H)!
    expect(out.data[15 * W + 25]).toBe(255)
    expect(out.data[16 * W + 26]).toBe(255)
    expect(out.data[20 * W + 30]).toBe(255)
    expect(out.data[10 * W + 20]).toBe(0)
  })

  it('no rellena el fondo que llega al borde (p. ej. el espacio entre las piernas)', () => {
    const m = new Uint8Array(W * H)
    fill(m, 10, 5, 49, 34)
    fill(m, 25, 20, 26, 34, 0) // hendidura abierta por abajo
    const out = cleanMask(m, W, H)!
    expect(out.data[28 * W + 25]).toBe(0)
  })

  it('conserva varias partes grandes (p. ej. un par de zapatos)', () => {
    const m = new Uint8Array(W * H)
    fill(m, 5, 10, 20, 30)
    fill(m, 40, 12, 55, 30)
    const out = cleanMask(m, W, H)!
    expect(out.kept).toBe(2)
    expect(out.bounds).toEqual({ x: 5, y: 10, width: 51, height: 21 })
  })

  it('mantiene el borde suave pegado a la prenda', () => {
    const m = new Uint8Array(W * H)
    fill(m, 20, 10, 39, 29)
    fill(m, 19, 10, 19, 29, 100) // borde antialias
    const out = cleanMask(m, W, H)!
    expect(out.bounds.x).toBe(19)
    expect(out.data[15 * W + 19]).toBe(100)
  })

  it('devuelve null si no hay ninguna prenda sólida', () => {
    expect(cleanMask(new Uint8Array(W * H), W, H)).toBeNull()
    const faint = new Uint8Array(W * H).fill(60)
    expect(cleanMask(faint, W, H)).toBeNull()
  })

  it('no modifica la máscara de entrada', () => {
    const m = new Uint8Array(W * H)
    fill(m, 20, 10, 39, 29)
    fill(m, 2, 2, 4, 3, 90)
    cleanMask(m, W, H)
    expect(m[2 * W + 2]).toBe(90)
  })
})
