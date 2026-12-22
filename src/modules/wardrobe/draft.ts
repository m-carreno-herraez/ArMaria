import { createGarment, type Category, type ColorId, type GarmentInput, type Occasion, type Season } from '../../domain/garment'

/** Etiquetas en edición: el tipo todavía puede estar sin elegir. */
export interface Draft {
  category: Category | null
  occasions: Occasion[]
  seasons: Season[]
  colors: ColorId[]
}

export const EMPTY_DRAFT: Draft = { category: null, occasions: [], seasons: [], colors: [] }

export function draftFromGarment(g: GarmentInput): Draft {
  return { category: g.category, occasions: [...g.occasions], seasons: [...g.seasons], colors: [...g.colors] }
}

/** Qué falta para poder guardar, o null si ya se puede. */
export function draftProblem(d: Draft): string | null {
  if (!d.category) return 'Elige el tipo de prenda'
  if (d.colors.length === 0) return 'Elige al menos un color'
  return null
}

export function draftToInput(d: Draft): GarmentInput {
  const problem = draftProblem(d)
  if (problem || !d.category) throw new Error(problem ?? 'Faltan datos')
  // createGarment valida; aquí solo se necesita el objeto de entrada
  const { category, occasions, seasons, colors } = createGarment({ ...d, category: d.category })
  return { category, occasions, seasons, colors }
}
