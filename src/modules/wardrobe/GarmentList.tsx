import { useState } from 'react'
import { listGarments } from '../../db/garments'
import { CATEGORIES, COLORS, labelOf, MAX_COLORS, OCCASIONS, type Category, type ColorId, type Occasion } from '../../domain/garment'
import { href } from '../../routes'
import { dismissUpload } from '../../pipeline/uploadQueue'
import { useLiveQuery, useObjectUrl, useUploads } from '../../ui/hooks'
import { toggleMulti, toggleSingle } from '../../ui/tags'
import { TagGroup } from '../../ui/TagGroup'
import { AddFlow } from './AddFlow'
import { applyFilters, countActive, NO_FILTERS, type Filters } from './filters'
import { GarmentImage } from './GarmentImage'

function PlusIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M14 2v24M2 14h24" />
    </svg>
  )
}

/** Hueco de una foto en proceso: la foto subida, sombreada en gris, con la etiqueta "Procesando" parpadeando. */
function ProcessingCell({ file, progress }: { file: Blob; progress: string }) {
  const url = useObjectUrl(file)
  return (
    <div className="cell cell--processing" role="status" aria-label={`Procesando: ${progress}`}>
      {url && <img src={url} alt="" decoding="async" />}
      <span className="cell__tag label">Procesando</span>
    </div>
  )
}

export function GarmentList() {
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(false)
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const state = useLiveQuery(listGarments, [])
  const uploads = useUploads()
  const processing = uploads.filter((j) => j.status === 'processing')
  const failed = uploads.filter((j) => j.status === 'error')
  const active = countActive(filters)

  return (
    <>
      <button type="button" className="add-button" onClick={() => setAdding(true)} aria-label="Añadir prenda">
        <PlusIcon />
      </button>

      {failed.map((j) => (
        <div key={j.id} role="alert" className="notice notice--row">
          <span>{j.message}</span>
          <button type="button" className="label" onClick={() => dismissUpload(j.id)}>
            Cerrar
          </button>
        </div>
      ))}

      <div className="filter-bar">
        <button type="button" className="label" aria-expanded={open} aria-controls="filter-panel" onClick={() => setOpen(!open)}>
          Filtrar{active > 0 ? ` (${active})` : ''}
        </button>
        {active > 0 && (
          <button type="button" className="label" onClick={() => setFilters(NO_FILTERS)}>
            Limpiar
          </button>
        )}
      </div>
      {open && (
        <div className="filter-panel" id="filter-panel">
          <TagGroup
            legend="Tipo de prenda"
            options={CATEGORIES}
            selected={filters.category ? [filters.category] : []}
            onToggle={(id) => setFilters({ ...filters, category: toggleSingle<Category>(filters.category, id as Category) })}
          />
          <TagGroup
            legend="Categoría"
            options={OCCASIONS}
            selected={filters.occasions}
            onToggle={(id) => setFilters({ ...filters, occasions: toggleMulti<Occasion>(filters.occasions, id as Occasion) })}
          />
          <TagGroup
            legend={filters.colors.length >= MAX_COLORS ? `Color (máx. ${MAX_COLORS})` : 'Color'}
            color
            options={COLORS}
            selected={filters.colors}
            disabled={(id) => filters.colors.length >= MAX_COLORS && !filters.colors.includes(id as ColorId)}
            onToggle={(id) => setFilters({ ...filters, colors: toggleMulti<ColorId>(filters.colors, id as ColorId, MAX_COLORS) })}
          />
        </div>
      )}

      {state.status === 'loading' && <p className="empty">Cargando…</p>}
      {state.status === 'error' && (
        <p role="alert" className="empty">
          {state.error.message}
        </p>
      )}
      {state.status === 'ok' &&
        (() => {
          const items = applyFilters(state.value, filters)
          if (items.length === 0 && processing.length === 0) {
            return <p className="empty">{state.value.length === 0 ? 'Aún no hay prendas. Pulsa + para añadir la primera.' : 'Ninguna prenda coincide con los filtros.'}</p>
          }
          return (
            <ul className="grid" aria-label="Prendas">
              {/* Las más nuevas primero: el hueco de lo que se está procesando ocupa el sitio que tendrá la prenda */}
              {processing.map((j) => (
                <li key={j.id}>
                  <ProcessingCell file={j.file} progress={j.progress} />
                </li>
              ))}
              {items.map((g) => (
                <li key={g.id}>
                  <a className="cell" href={href('armario', g.id)} aria-label={labelOf(CATEGORIES, g.category)}>
                    <GarmentImage garment={g} alt="" />
                  </a>
                </li>
              ))}
            </ul>
          )
        })()}

      {adding && <AddFlow onClose={() => setAdding(false)} />}
    </>
  )
}
