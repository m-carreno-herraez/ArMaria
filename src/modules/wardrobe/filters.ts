import type { Category, ColorId, Garment, Occasion } from '../../domain/garment'

export interface Filters {
  /** Tipo de prenda: una sola opción. */
  category: Category | null
  /** Categorías de uso: la prenda debe tener alguna de las elegidas. */
  occasions: Occasion[]
  /** Colores (máx. 3): la prenda debe tener alguno de los elegidos. */
  colors: ColorId[]
}

export const NO_FILTERS: Filters = { category: null, occasions: [], colors: [] }

export function countActive(f: Filters): number {
  return (f.category ? 1 : 0) + f.occasions.length + f.colors.length
}

/** Entre grupos se exige todo (Y); dentro de un grupo basta con una coincidencia (O). El orden se conserva. */
export function applyFilters(garments: readonly Garment[], f: Filters): Garment[] {
  return garments.filter(
    (g) =>
      (!f.category || g.category === f.category) &&
      (f.occasions.length === 0 || g.occasions.some((o) => f.occasions.includes(o))) &&
      (f.colors.length === 0 || g.colors.some((c) => f.colors.includes(c))),
  )
}
