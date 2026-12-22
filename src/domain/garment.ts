import { COLORS, isColorId, MAX_COLORS, type ColorId } from './colors'

/** Tipo de prenda (solo se elige uno). */
export const CATEGORIES = [
  { id: 'jacket', label: 'Chaqueta' },
  { id: 'trousers', label: 'Pantalones' },
  { id: 'shoes', label: 'Zapatos' },
  { id: 'tshirt', label: 'Camiseta' },
  { id: 'shirt', label: 'Camisa' },
  { id: 'sweater', label: 'Jersey' },
  { id: 'coat', label: 'Abrigo' },
] as const

/** Categoría de uso (se pueden elegir varias). Coinciden con las tres partes de refs/combinaciones-de-ropa.md. */
export const OCCASIONS = [
  { id: 'casual', label: 'Casual' },
  { id: 'dinner', label: 'Cena' },
  { id: 'business', label: 'Business' },
] as const

export const SEASONS = [
  { id: 'spring', label: 'Primavera' },
  { id: 'summer', label: 'Verano' },
  { id: 'autumn', label: 'Otoño' },
  { id: 'winter', label: 'Invierno' },
] as const

export type Category = (typeof CATEGORIES)[number]['id']
export type Occasion = (typeof OCCASIONS)[number]['id']
export type Season = (typeof SEASONS)[number]['id']
export type { ColorId }
export { COLORS, MAX_COLORS }

/**
 * Estado del paso generativo (Hugging Face, "alisar"):
 * - pending: se pidió alisar y aún no se ha hecho
 * - skipped: el usuario eligió no alisar (basta con quitar el fondo)
 */
export type EnhanceStatus = 'pending' | 'skipped' | 'done' | 'failed' | 'rejected'

/**
 * Variantes de imagen de una prenda (cada una es un Blob en el store `images`):
 * - original: foto subida (reducida para no llenar el almacenamiento)
 * - base: resultado de los pasos 4a+4b (sin fondo, recortada, centrada, fondo liso)
 * - mask: máscara de la prenda del paso 4a (para el control de calidad de color)
 * - enhanced: resultado del paso generativo (4c)
 */
export type ImageKind = 'original' | 'base' | 'mask' | 'enhanced'

export interface Garment {
  id: string
  category: Category
  occasions: Occasion[]
  seasons: Season[]
  /** De 1 a 3 colores de la paleta, del más al menos presente. */
  colors: ColorId[]
  /** Fecha de alta (epoch ms). */
  createdAt: number
  updatedAt: number
  enhance: EnhanceStatus
  /** Qué variantes de imagen existen. */
  images: Partial<Record<ImageKind, true>>
}

export type GarmentInput = Pick<Garment, 'category' | 'occasions' | 'seasons' | 'colors'>

const ids = <T extends { id: string }>(list: readonly T[]) => new Set<string>(list.map((x) => x.id))
const CATEGORY_IDS = ids(CATEGORIES)
const OCCASION_IDS = ids(OCCASIONS)
const SEASON_IDS = ids(SEASONS)

/** Devuelve la lista de errores de validación (vacía si es válido). */
export function validateGarmentInput(input: GarmentInput): string[] {
  const errors: string[] = []
  if (!CATEGORY_IDS.has(input.category)) errors.push('Tipo de prenda no válido')
  if (!Array.isArray(input.occasions) || input.occasions.some((o) => !OCCASION_IDS.has(o))) errors.push('Categoría no válida')
  if (!Array.isArray(input.seasons) || input.seasons.some((s) => !SEASON_IDS.has(s))) errors.push('Temporada no válida')
  if (!Array.isArray(input.colors) || input.colors.length < 1) errors.push('Elige al menos un color')
  else if (input.colors.length > MAX_COLORS) errors.push(`Máximo ${MAX_COLORS} colores`)
  else if (input.colors.some((c) => !isColorId(c)) || new Set(input.colors).size !== input.colors.length) errors.push('Color no válido')
  return errors
}

export function createGarment(input: GarmentInput, now = Date.now(), id: string = crypto.randomUUID()): Garment {
  const errors = validateGarmentInput(input)
  if (errors.length) throw new Error(errors.join('; '))
  return {
    id,
    category: input.category,
    occasions: [...new Set(input.occasions)],
    seasons: [...new Set(input.seasons)],
    colors: [...input.colors],
    createdAt: now,
    updatedAt: now,
    enhance: 'pending',
    images: {},
  }
}

/** Imagen a mostrar: la mejorada si se aceptó, si no la base, si no la original. */
export function displayImageKind(g: Pick<Garment, 'enhance' | 'images'>): ImageKind {
  if (g.enhance === 'done' && g.images.enhanced) return 'enhanced'
  if (g.images.base) return 'base'
  return 'original'
}

export function labelOf(list: readonly { id: string; label: string }[], id: string): string {
  return list.find((x) => x.id === id)?.label ?? id
}
