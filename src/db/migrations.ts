import { nearestColor } from '../domain/colors'
import { hexToRgb } from '../image/lab'
import type { Garment } from '../domain/garment'

/** Forma de una prenda en la versión 1 de la base de datos (antes de los tipos y colores de la UI definitiva). */
interface GarmentV1 extends Omit<Garment, 'colors' | 'category' | 'occasions' | 'seasons' | 'enhance'> {
  category: string
  occasions: string[]
  seasons: string[]
  enhance: string
  color: string
}

const CATEGORY_V1: Record<string, Garment['category']> = {
  top: 'tshirt',
  bottom: 'trousers',
  outerwear: 'coat',
  shoes: 'shoes',
  dress: 'shirt',
  bag: 'shirt',
  accessory: 'shirt',
}
const OCCASION_V1: Record<string, Garment['occasions'][number]> = {
  casual: 'casual',
  work: 'business',
  formal: 'dinner',
  party: 'dinner',
  sport: 'casual',
  home: 'casual',
}

/** v1 → v2: tipos y categorías nuevos, y `color` (hex) pasa a `colors` (ids de la paleta). Mejor esfuerzo. */
export function migrateGarmentV1(old: GarmentV1): Garment {
  const { color, category, occasions, ...rest } = old
  let colors: Garment['colors'] = ['grey']
  try {
    colors = [nearestColor(...hexToRgb(color))]
  } catch {
    /* color ilegible: se deja gris */
  }
  return {
    ...(rest as Omit<Garment, 'colors' | 'category' | 'occasions'>),
    category: CATEGORY_V1[category] ?? 'tshirt',
    occasions: [...new Set(occasions.map((o) => OCCASION_V1[o]).filter(Boolean))],
    colors,
  }
}

/** ¿Es una prenda con la forma antigua? */
export function isGarmentV1(value: unknown): value is GarmentV1 {
  return typeof value === 'object' && value !== null && 'color' in value && !('colors' in value)
}
