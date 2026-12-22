import { enqueueUpload } from '../../pipeline/uploadQueue'

/**
 * Hoja inferior para elegir la foto (cámara o galería). Se cierra al tocar fuera.
 * La foto se procesa en segundo plano (ver uploadQueue); la revisión de etiquetas se abre sola al terminar.
 */
export function AddFlow({ onClose }: { onClose: () => void }) {
  function onFile(file: File | undefined) {
    if (!file) return
    enqueueUpload(file)
    onClose()
  }

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Añadir prenda">
        <label className="btn btn--block label">
          Hacer foto
          <input className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <label className="btn btn--block label">
          Elegir de la galería
          <input className="visually-hidden" type="file" accept="image/*" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>
    </>
  )
}
