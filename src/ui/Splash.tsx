import { useEffect, useState } from 'react'
import { getDB } from '../db/schema'

/** Tiempo mínimo que se ve la pantalla de carga. */
export const SPLASH_MIN_MS = 1600
const FADE_MS = 900 // el telón que sube (ver .splash.is-leaving)

/**
 * Pantalla de carga con fondo de nubes. Se quita cuando pasa el tiempo mínimo, la fuente está lista
 * y la base de datos abierta (si esta falla no bloquea: la app ya mostrará el error donde toque).
 */
export function Splash() {
  const [phase, setPhase] = useState<'show' | 'leaving' | 'gone'>('show')

  useEffect(() => {
    let cancelled = false
    const wait = new Promise((r) => setTimeout(r, SPLASH_MIN_MS))
    const fonts = document.fonts?.ready ?? Promise.resolve()
    const db = getDB().catch(() => undefined)
    void Promise.all([wait, fonts, db]).then(() => !cancelled && setPhase('leaving'))
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (phase !== 'leaving') return
    const t = setTimeout(() => setPhase('gone'), FADE_MS)
    return () => clearTimeout(t)
  }, [phase])

  if (phase === 'gone') return null
  return (
    <div className={phase === 'leaving' ? 'splash is-leaving' : 'splash'} role="status" aria-label="Cargando ArmarIA">
      <div className="splash__sky" aria-hidden="true" />
      <p className="splash__mark" aria-hidden="true">
        ARMARIA
      </p>
      <span className="splash__bar" aria-hidden="true" />
    </div>
  )
}
