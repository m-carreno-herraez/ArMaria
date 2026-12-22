import { useState } from 'react'
import { deleteGarment, getGarment, getImage, putImage, updateGarment } from '../../db/garments'
import { CATEGORIES, labelOf, OCCASIONS, SEASONS, validateGarmentInput, type Garment, type GarmentInput, type ImageKind } from '../../domain/garment'
import { buildBase } from '../../pipeline/processUpload'
import { href, navigate } from '../../routes'
import { useLiveQuery } from '../../ui/hooks'
import { GarmentFields } from './GarmentFields'
import { GarmentImage } from './GarmentImage'

const KIND_LABEL: Record<ImageKind, string> = { original: 'Original', base: 'Base', mask: 'Máscara', enhanced: 'Mejorada' }

export function GarmentDetail({ id }: { id: string }) {
  const state = useLiveQuery(() => getGarment(id), [id])
  if (state.status === 'loading') return <p>Cargando…</p>
  if (state.status === 'error') return <p role="alert">{state.error.message}</p>
  if (!state.value)
    return (
      <section>
        <h1>Prenda no encontrada</h1>
        <a href={href('armario')}>Volver al armario</a>
      </section>
    )
  return <Detail garment={state.value} />
}

function Detail({ garment }: { garment: Garment }) {
  const [editing, setEditing] = useState<GarmentInput | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<string | null>(null)

  async function save() {
    if (!editing) return
    const errors = validateGarmentInput(editing)
    if (errors.length) return setError(errors.join('. '))
    await updateGarment(garment.id, editing)
    setEditing(null)
    setError(null)
  }

  async function removeBackground() {
    setError(null)
    try {
      const original = await getImage(garment.id, 'original')
      if (!original) throw new Error('Falta la foto original')
      const { base, mask, warning } = await buildBase(original, setProgress)
      if (warning || !base || !mask) throw new Error(warning ?? 'No se pudo quitar el fondo')
      await putImage(garment.id, 'base', base)
      await putImage(garment.id, 'mask', mask)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setProgress(null)
    }
  }

  async function remove() {
    if (!window.confirm('¿Borrar esta prenda?')) return
    await deleteGarment(garment.id)
    navigate('armario')
  }

  const kinds = (Object.keys(KIND_LABEL) as ImageKind[]).filter((k) => garment.images[k])

  return (
    <section>
      <h1>{labelOf(CATEGORIES, garment.category)}</h1>
      <p>
        <a href={href('armario')}>Volver al armario</a>
      </p>
      <GarmentImage garment={garment} alt={labelOf(CATEGORIES, garment.category)} width={300} />

      {editing ? (
        <>
          <GarmentFields value={editing} onChange={setEditing} />
          {error && <p role="alert">{error}</p>}
          <button onClick={save}>Guardar cambios</button> <button onClick={() => setEditing(null)}>Cancelar</button>
        </>
      ) : (
        <>
          <dl>
            <dt>Ocasión</dt>
            <dd>{garment.occasions.map((o) => labelOf(OCCASIONS, o)).join(', ') || '—'}</dd>
            <dt>Temporada</dt>
            <dd>{garment.seasons.map((s) => labelOf(SEASONS, s)).join(', ') || '—'}</dd>
            <dt>Color</dt>
            <dd>
              <data value={garment.color}>{garment.color}</data>
            </dd>
            <dt>Fecha</dt>
            <dd>
              <time dateTime={new Date(garment.createdAt).toISOString()}>{new Date(garment.createdAt).toLocaleString()}</time>
            </dd>
            <dt>Mejora IA</dt>
            <dd>{garment.enhance}</dd>
          </dl>
          <button
            onClick={() =>
              setEditing({ category: garment.category, occasions: garment.occasions, seasons: garment.seasons, color: garment.color })
            }
          >
            Editar
          </button>{' '}
          <button onClick={remove}>Borrar</button>
        </>
      )}

      {!garment.images.base && (
        <p>
          <button onClick={removeBackground} disabled={!!progress}>
            Quitar fondo
          </button>
          {progress && <span role="status"> {progress}…</span>}
          {!editing && error && <span role="alert"> {error}</span>}
        </p>
      )}

      {kinds.length > 1 && (
        <details>
          <summary>Versiones de la imagen</summary>
          {kinds.map((k) => (
            <figure key={k}>
              <GarmentImage garment={garment} kind={k} alt={KIND_LABEL[k]} width={150} />
              <figcaption>{KIND_LABEL[k]}</figcaption>
            </figure>
          ))}
        </details>
      )}
    </section>
  )
}
