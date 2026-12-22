import { useState } from 'react'
import { addGarment } from '../../db/garments'
import { requestPersistentStorage } from '../../db/storage'
import { detectGarmentColors } from '../../pipeline/detectColors'
import { processUpload, type ProcessedUpload } from '../../pipeline/processUpload'
import { useObjectUrl } from '../../ui/hooks'
import { draftProblem, draftToInput, EMPTY_DRAFT, type Draft } from './draft'
import { TagEditor } from './TagEditor'

type Step =
  | { name: 'source' }
  | { name: 'processing'; progress: string }
  | { name: 'review'; processed: ProcessedUpload; draft: Draft; detected: boolean }

/**
 * Alta de una prenda: elegir foto (cámara o galería) → quitar fondo y detectar colores → revisar etiquetas → subir.
 * Si falla el modelo de fondo la prenda se sube tal cual, con la foto original.
 */
export function AddFlow({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>({ name: 'source' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const reviewBlob = step.name === 'review' ? (step.processed.base ?? step.processed.original) : null
  const preview = useObjectUrl(reviewBlob)

  async function onFile(file: File | undefined) {
    if (!file) return
    setError(null)
    setStep({ name: 'processing', progress: 'Preparando la foto' })
    try {
      const processed = await processUpload(file, (progress) => setStep({ name: 'processing', progress }))
      let colors: Draft['colors'] = []
      if (processed.base && processed.mask) {
        setStep({ name: 'processing', progress: 'Detectando colores' })
        colors = await detectGarmentColors(processed.base, processed.mask).catch(() => [])
      }
      setStep({ name: 'review', processed, draft: { ...EMPTY_DRAFT, colors }, detected: colors.length > 0 })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setStep({ name: 'source' })
    }
  }

  async function onUpload() {
    if (step.name !== 'review') return
    setSaving(true)
    setError(null)
    try {
      const { warning: _warning, ...images } = step.processed
      await addGarment(draftToInput(step.draft), images)
      void requestPersistentStorage()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  if (step.name === 'source') {
    return (
      <>
        <div className="scrim" onClick={onClose} />
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Añadir prenda">
          {error && (
            <p role="alert" className="notice">
              {error}
            </p>
          )}
          <label className="btn btn--block label">
            Hacer foto
            <input className="visually-hidden" type="file" accept="image/*" capture="environment" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          <label className="btn btn--block label">
            Elegir de la galería
            <input className="visually-hidden" type="file" accept="image/*" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          <button type="button" className="btn btn--block label" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </>
    )
  }

  if (step.name === 'processing') {
    return (
      <div className="layer">
        <div className="processing" role="status">
          <p>{step.progress}…</p>
          <div className="processing__bar" aria-hidden="true" />
        </div>
      </div>
    )
  }

  const problem = draftProblem(step.draft)
  return (
    <div className="layer" role="dialog" aria-modal="true" aria-label="Nueva prenda">
      <div className="review">
        <div className="review__bar">
          <button type="button" className="label" onClick={onClose}>
            Cancelar
          </button>
          <span className="label">Nueva prenda</span>
          <span aria-hidden="true" />
        </div>
        <div className="review__photo">{preview && <img src={preview} alt="Vista previa de la prenda" />}</div>
        {step.processed.warning && <p className="notice">No se ha podido quitar el fondo. La prenda se subirá tal cual.</p>}
        {step.detected && <p className="label">Colores detectados: puedes cambiarlos</p>}
        <TagEditor value={step.draft} onChange={(draft) => setStep({ ...step, draft })} />
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        {problem && <p className="label">{problem}</p>}
        <button type="button" className="btn btn--solid btn--block label" disabled={!!problem || saving} onClick={() => void onUpload()}>
          {saving ? 'Subiendo…' : 'Subir prenda'}
        </button>
      </div>
    </div>
  )
}
