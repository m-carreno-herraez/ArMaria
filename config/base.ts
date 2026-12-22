/**
 * Base path público de la app.
 * - Local: "/"
 * - GitHub Pages (proyecto): "/<nombre-repo>/"  → lo fija el workflow con BASE_PATH.
 * Siempre se normaliza para empezar y acabar en "/".
 */
export function resolveBase(raw: string | undefined): string {
  const value = (raw ?? '').trim()
  if (value === '' || value === '/') return '/'
  return `/${value.replace(/^\/+|\/+$/g, '')}/`
}
