import { deltaE, hexToRgb, rgbToLab, type Lab } from '../image/lab'

/** Paleta cerrada: son los colores que se pueden elegir y filtrar. */
export const COLORS = [
  { id: 'black', label: 'Negro', hex: '#111111' },
  { id: 'white', label: 'Blanco', hex: '#f4f4f2' },
  { id: 'grey', label: 'Gris', hex: '#8c8c8c' },
  { id: 'beige', label: 'Beige', hex: '#d8c4a0' },
  { id: 'brown', label: 'Marrón', hex: '#6b4528' },
  { id: 'red', label: 'Rojo', hex: '#b3261e' },
  { id: 'orange', label: 'Naranja', hex: '#e07a1f' },
  { id: 'yellow', label: 'Amarillo', hex: '#e8c92f' },
  { id: 'green', label: 'Verde', hex: '#3f7d44' },
  { id: 'blue', label: 'Azul', hex: '#2f62b5' },
  { id: 'navy', label: 'Marino', hex: '#1c2b4d' },
  { id: 'purple', label: 'Morado', hex: '#6b3fa0' },
  { id: 'pink', label: 'Rosa', hex: '#e58fb2' },
] as const

export type ColorId = (typeof COLORS)[number]['id']
export const MAX_COLORS = 3

const COLOR_LAB: { id: ColorId; lab: Lab }[] = COLORS.map((c) => ({ id: c.id, lab: rgbToLab(...hexToRgb(c.hex)) }))

export function isColorId(value: string): value is ColorId {
  return COLORS.some((c) => c.id === value)
}

/** Color de la paleta más cercano (en Lab) a un RGB. */
export function nearestColor(r: number, g: number, b: number): ColorId {
  const lab = rgbToLab(r, g, b)
  let best = COLOR_LAB[0]
  let bestD = Infinity
  for (const c of COLOR_LAB) {
    const d = deltaE(lab, c.lab)
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return best.id
}

export interface DominantOptions {
  max?: number
  /** Fracción mínima de la prenda que debe ocupar un color para contar. */
  minShare?: number
  /** Salto entre píxeles muestreados (más alto = más rápido). */
  step?: number
  /** Solo se miran píxeles con máscara >= este valor (evita bordes mezclados con el fondo). */
  solid?: number
}

/**
 * Colores principales de una prenda, de mayor a menor presencia. Si solo hay uno, devuelve uno.
 * `rgba` son los píxeles de la imagen; `mask` (un valor 0-255 por píxel) limita el cálculo a la prenda.
 */
export function dominantColors(
  rgba: ArrayLike<number>,
  mask: ArrayLike<number> | null,
  { max = MAX_COLORS, minShare = 0.12, step = 2, solid = 200 }: DominantOptions = {},
): ColorId[] {
  const pixels = Math.floor(rgba.length / 4)
  if (mask && mask.length !== pixels) throw new Error('La máscara no coincide con la imagen')
  const counts = new Map<ColorId, number>()
  const cache = new Map<number, ColorId>()
  let total = 0
  for (let i = 0; i < pixels; i += step) {
    if (mask && mask[i] < solid) continue
    const r = rgba[i * 4]
    const g = rgba[i * 4 + 1]
    const b = rgba[i * 4 + 2]
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3) // 5 bits por canal: acelera sin perder matices
    let id = cache.get(key)
    if (!id) {
      id = nearestColor((r >> 3 << 3) | 4, (g >> 3 << 3) | 4, (b >> 3 << 3) | 4)
      cache.set(key, id)
    }
    counts.set(id, (counts.get(id) ?? 0) + 1)
    total++
  }
  if (total === 0) return []
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const picked = ranked.filter(([, n]) => n / total >= minShare).slice(0, max)
  return (picked.length ? picked : ranked.slice(0, 1)).map(([id]) => id)
}
