import { useState } from 'react'
import { addGarment } from '../../db/garments'
import { requestPersistentStorage } from '../../db/storage'
import { dismissUpload, type UploadJob } from '../../pipeline/uploadQueue'
import { useObjectUrl } from '../../ui/hooks'
import { TagGroup } from '../../ui/TagGroup'
import { draftProblem, draftToInput, EMPTY_DRAFT, type Draft } from './draft'
import { TagEditor } from './TagEditor'

const FINISH = [
  { id: 'plain', label: 'Solo quitar fondo' },
  { id: 'smooth', label: 'Alisar y quitar fondo' },
] as const

/**
 * Revisión de una foto ya procesada: etiquetas, si se alisa o no, y subir.
 * Se abre sola cuando termina el procesado (ver UploadHost).
 */
export function UploadReview({ job }: { job: Extract<UploadJob, { status: 'ready' }> }) {
  const { processed, colors } = job
  const [draft, setDraft] = useState<Draft>({ ...EMPTY_DRAFT, colors })
  const [smooth, setSmooth] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const preview = useObjectUrl(processed.base ?? processed.original)
  const problem = draftProblem(draft)

  async function onUpload() {
    setSaving(true)
    setError(null)
    try {
      const { warning: _warning, ...images } = processed
      await addGarment(draftToInput(draft), images, smooth ? 'pending' : 'skipped')
      void requestPersistentStorage()
      dismissUpload(job.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setSaving(false)
    }
  }

  return (
    <div className="layer" role="dialog" aria-modal="true" aria-label="Nueva prenda">
      <div className="review">
        <div className="review__bar">
          <button type="button" className="label" onClick={() => dismissUpload(job.id)}>
            Cancelar
          </button>
          <span className="label">Nueva prenda</span>
          <span aria-hidden="true" />
        </div>
        <div className="review__photo">{preview && <img src={preview} alt="Vista previa de la prenda" />}</div>
        {processed.warning && <p className="notice">No se ha podido quitar el fondo. La prenda se subirá tal cual.</p>}
        <TagGroup legend="Acabado" wrap options={FINISH} selected={[smooth ? 'smooth' : 'plain']} onToggle={(id) => setSmooth(id === 'smooth')} />
        <TagEditor value={draft} onChange={setDraft} />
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
