import { href } from '../../routes'

/** Aviso tras guardar un outfit, con enlace a la lista. */
export function SavedNotice({ onClose }: { onClose: () => void }) {
  return (
    <div role="status" className="notice notice--row">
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
