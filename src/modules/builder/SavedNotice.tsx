import { useEffect, useRef } from 'react'
import { href } from '../../routes'

/** Tiempo que se ve el aviso antes de cerrarse solo (flota sobre las pestañas y tapa lo que hay debajo). */
export const SAVED_NOTICE_MS = 4000

/** Aviso tras guardar un outfit, con enlace a la lista. Se cierra solo. */
export function SavedNotice({ onClose }: { onClose: () => void }) {
  // El temporizador empieza al aparecer y no se reinicia aunque quien lo usa vuelva a pintarse
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const t = window.setTimeout(() => close.current(), SAVED_NOTICE_MS)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div role="status" className="notice notice--row notice--toast">
      <span>Outfit guardado</span>
      <span className="notice__actions">
        <a className="label" href={href('guardados')}>
          Ver guardados
        </a>
        <button type="button" className="label" onClick={onClose} aria-label="Cerrar aviso">
          Cerrar
        </button>
      </span>
    </div>
  )
}
