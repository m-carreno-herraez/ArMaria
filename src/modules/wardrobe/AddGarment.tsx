import { useState, type FormEvent } from 'react'
import { addGarment } from '../../db/garments'
import { requestPersistentStorage } from '../../db/storage'
import { validateGarmentInput, type GarmentInput } from '../../domain/garment'
import { processUpload } from '../../pipeline/processUpload'
import { href, navigate } from '../../routes'
import { useObjectUrl } from '../../ui/hooks'
import { GarmentFields } from './GarmentFields'

const EMPTY: GarmentInput = { category: 'top', occasions: [], seasons: [], color: '#808080' }

export function AddGarment() {
  const [file, setFile] = useState<File | null>(null)
  const [fields, setFields] = useState<GarmentInput>(EMPTY)
  const [progress, setProgress] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const preview = useObjectUrl(file)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!file) return setError('Elige una foto')
    const errors = validateGarmentInput(fields)
    if (errors.length) return setError(errors.join('. '))
    try {
      const { warning, ...images } = await processUpload(file, setProgress)
      if (warning && !window.confirm(`No se pudo quitar el fondo: ${warning}.\n\n¿Guardar la prenda solo con la foto original? (podrás quitar el fondo después desde su ficha)`)) {
        return
      }
      setProgress('Guardando')
      const garment = await addGarment(fields, images)
      void requestPersistentStorage()
      navigate('armario', garment.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setProgress(null)
    }
  }

  return (
    <section>
      <h1>Nueva prenda</h1>
      <p>
        <a href={href('armario')}>Volver al armario</a>
      </p>
      <form onSubmit={onSubmit}>
        <p>
          <label>
            Foto <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </p>
        {preview && <img src={preview} alt="Vista previa" width={200} />}
        <GarmentFields value={fields} onChange={setFields} />
        {error && <p role="alert">{error}</p>}
        {progress && <p role="status">{progress}…</p>}
        <button type="submit" disabled={!!progress}>
          Guardar prenda
        </button>
      </form>
    </section>
  )
}
