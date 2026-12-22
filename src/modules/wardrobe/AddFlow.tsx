import { useState } from 'react'
import { enqueueUpload } from '../../pipeline/uploadQueue'

/**
 * Hoja inferior para añadir una prenda. Se cierra al tocar fuera.
 * 1) elegir la foto (cámara o galería); 2) decidir si se alisa, antes de procesar nada.
 * La foto se procesa en segundo plano (ver uploadQueue); la revisión de etiquetas se abre sola al terminar.
 */
export function AddFlow({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null)

  function start(smooth: boolean) {
    if (!file) return
    enqueueUpload(file, { smooth })
    onClose()
  }

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Añadir prenda">
        {file ? (
          <>
            <p className="label sheet__question">¿Alisar la prenda?</p>
            <button type="button" className="btn btn--block label" onClick={() => start(false)}>
              Solo quitar fondo
            </button>
            <button type="button" className="btn btn--block label" onClick={() => start(true)}>
              Alisar y quitar fondo
            </button>
          </>
        ) : (
          <>
            <label className="btn btn--block label">
              Hacer foto
              <input className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
            <label className="btn btn--block label">
              Elegir de la galería
              <input className="visually-hidden" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </label>
          </>
        )}
      </div>
    </>
  )
}
