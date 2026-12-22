export const ROUTES = [
  { id: 'armario', label: 'Armario' },
  { id: 'outfit', label: 'Construye tu outfit' },
  { id: 'guardados', label: 'Outfits guardados' },
  { id: 'ajustes', label: 'Ajustes' },
] as const

/** Módulos de la barra inferior. Ajustes se abre desde la barra superior. */
export const NAV_ROUTES = ROUTES.filter((r) => r.id !== 'ajustes')

export type RouteId = (typeof ROUTES)[number]['id']

export const DEFAULT_ROUTE: RouteId = 'armario'

export interface Route {
  id: RouteId
  /** Segmentos tras el módulo: "#/armario/abc" → ["abc"]. */
  params: string[]
}

/** "#/armario/abc?x=1" → { id: "armario", params: ["abc"] }. Módulo desconocido → ruta por defecto. */
export function parseHash(hash: string): Route {
  const [path] = hash.replace(/^#\/?/, '').split('?')
  const [first, ...rest] = path.split('/').filter(Boolean)
  if (!ROUTES.some((r) => r.id === first)) return { id: DEFAULT_ROUTE, params: [] }
  return { id: first as RouteId, params: rest.map(decodeURIComponent) }
}

export function href(id: RouteId, ...params: string[]): string {
  return `#/${[id, ...params.map(encodeURIComponent)].join('/')}`
}

export function navigate(id: RouteId, ...params: string[]): void {
  window.location.hash = href(id, ...params)
}
