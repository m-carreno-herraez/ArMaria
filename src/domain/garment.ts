export const CATEGORIES = [
  { id: 'top', label: 'Parte de arriba' },
  { id: 'bottom', label: 'Parte de abajo' },
  { id: 'dress', label: 'Vestido / mono' },
  { id: 'outerwear', label: 'Abrigo / chaqueta' },
  { id: 'shoes', label: 'Calzado' },
  { id: 'bag', label: 'Bolso' },
  { id: 'accessory', label: 'Accesorio' },
] as const

export const OCCASIONS = [
  { id: 'casual', label: 'Casual' },
  { id: 'work', label: 'Trabajo' },
  { id: 'formal', label: 'Formal' },
  { id: 'party', label: 'Fiesta' },
  { id: 'sport', label: 'Deporte' },
  { id: 'home', label: 'Casa' },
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

/** Estado del paso generativo (Hugging Face). */
export type EnhanceStatus = 'pending' | 'done' | 'failed' | 'rejected'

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
  /** Color principal en hex (#rrggbb). */
  color: string
  /** Fecha de alta (epoch ms). */
  createdAt: number
  updatedAt: number
  enhance: EnhanceStatus
  /** Qué variantes de imagen existen. */
  images: Partial<Record<ImageKind, true>>
}

export type GarmentInput = Pick<Garment, 'category' | 'occasions' | 'seasons' | 'color'>

const HEX = /^#[0-9a-f]{6}$/i
const ids = <T extends { id: string }>(list: readonly T[]) => new Set(list.map((x) => x.id))
const CATEGORY_IDS = ids(CATEGORIES)
const OCCASION_IDS = ids(OCCASIONS)
const SEASON_IDS = ids(SEASONS)

/** Devuelve la lista de errores de validación (vacía si es válido). */
export function validateGarmentInput(input: GarmentInput): string[] {
  const errors: string[] = []
  if (!CATEGORY_IDS.has(input.category)) errors.push('Categoría no válida')
  if (input.occasions.some((o) => !OCCASION_IDS.has(o))) errors.push('Ocasión no válida')
  if (input.seasons.some((s) => !SEASON_IDS.has(s))) errors.push('Temporada no válida')
  if (!HEX.test(input.color)) errors.push('Color no válido (usa #rrggbb)')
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
    color: input.color.toLowerCase(),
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
