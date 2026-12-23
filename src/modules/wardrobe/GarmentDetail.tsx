import { useState } from 'react'
import { deleteGarment, getGarment, getImage, putImage, updateGarment } from '../../db/garments'
import { CATEGORIES, COLORS, labelOf, OCCASIONS, SEASONS, type Garment } from '../../domain/garment'
import { buildBase } from '../../pipeline/processUpload'
import { href, navigate } from '../../routes'
import { useLiveQuery } from '../../ui/hooks'
import { draftFromGarment, draftProblem, draftToInput, type Draft } from './draft'
import { GarmentImage } from './GarmentImage'
import { TagEditor } from './TagEditor'

export function GarmentDetail({ id }: { id: string }) {
  const state = useLiveQuery(() => getGarment(id), [id])
  if (state.status === 'loading') return <p className="empty">Cargando…</p>
  if (state.status === 'error')
    return (
      <p role="alert" className="empty">
        {state.error.message}
      </p>
    )
  if (!state.value)
    return (
      <div className="detail__body">
        <h1 className="label">Prenda no encontrada</h1>
        <a className="btn label" href={href('armario')}>
          Volver al armario
        </a>
      </div>
    )
  return <Detail garment={state.value} />
}

function Detail({ garment }: { garment: Garment }) {
  const [editing, setEditing] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<string | null>(null)
  const typeLabel = labelOf(CATEGORIES, garment.category)

  async function save() {
    if (!editing) return
    try {
      await updateGarment(garment.id, draftToInput(editing))
      setEditing(null)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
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

  return (
    <article>
      <div className="layer-bar">
        <a className="label back" href={href('armario')}>
          ‹ Armario
        </a>
      </div>
      <div className="detail__photo">
        <GarmentImage garment={garment} alt={typeLabel} />
      </div>

      <div className="detail__body">
        <h1 className="detail__name">{typeLabel}</h1>
        {editing ? (
          <>
            <TagEditor value={editing} onChange={setEditing} />
            {draftProblem(editing) && <p className="label">{draftProblem(editing)}</p>}
            <div className="detail__actions">
              <button type="button" className="btn label" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn--solid label" disabled={!!draftProblem(editing)} onClick={() => void save()}>
                Guardar
              </button>
            </div>
          </>
        ) : (
          <>
            <dl className="facts" aria-label="Etiquetas">
              <div>
                <dt className="label">Color</dt>
                <dd>
                  {garment.colors.map((c) => (
                    <span key={c} className="chip label">
                      <span className="swatch" data-color={c} aria-hidden="true" />
                      {labelOf(COLORS, c)}
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="label">Categoría</dt>
                <dd>
                  {garment.occasions.length ? (
                    garment.occasions.map((o) => (
                      <span key={o} className="chip label">
                        {labelOf(OCCASIONS, o)}
                      </span>
                    ))
                  ) : (
                    <span className="facts__none">Sin categoría</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="label">Temporada</dt>
                <dd>
                  {garment.seasons.length ? (
                    garment.seasons.map((s) => (
                      <span key={s} className="chip label">
                        {labelOf(SEASONS, s)}
                      </span>
                    ))
                  ) : (
                    <span className="facts__none">Todo el año</span>
                  )}
                </dd>
              </div>
            </dl>
            <p className="label">
              Subida el <time dateTime={new Date(garment.createdAt).toISOString()}>{new Date(garment.createdAt).toLocaleDateString('es-ES')}</time>
            </p>
            {!garment.images.base && (
              <button type="button" className="btn btn--block label" onClick={() => void removeBackground()} disabled={!!progress}>
                {progress ? `${progress}…` : 'Quitar fondo'}
              </button>
            )}
            <div className="detail__actions">
              <button type="button" className="btn label" onClick={() => setEditing(draftFromGarment(garment))}>
                Editar
              </button>
              <button type="button" className="btn label" onClick={() => void remove()}>
                Borrar
              </button>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
      </div>
    </article>
  )
}
