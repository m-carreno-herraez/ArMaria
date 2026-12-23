import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { listGarments } from '../../db/garments'
import { CATEGORIES, COLORS, labelOf, MAX_COLORS, OCCASIONS, type Category, type ColorId, type Occasion } from '../../domain/garment'
import { href } from '../../routes'
import { dismissUpload } from '../../pipeline/uploadQueue'
import { useLiveQuery, useObjectUrl, useUploads } from '../../ui/hooks'
import { useFlip } from '../../ui/motion'
import { useStoredState } from '../../ui/stored'
import { toggleMulti } from '../../ui/tags'
import { TagGroup } from '../../ui/TagGroup'
import { AddFlow } from './AddFlow'
import { applyFilters, countActive, NO_FILTERS, type Filters } from './filters'
import { GarmentImage } from './GarmentImage'

const PLURAL: Record<Category, string> = {
  tshirt: 'Camisetas',
  shirt: 'Camisas',
  sweater: 'Jerséis',
  jacket: 'Chaquetas',
  coat: 'Abrigos',
  trousers: 'Pantalones',
  shoes: 'Zapatos',
}
const DENSITIES = [2, 3, 4] as const

function PlusIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1">
      <path d="M14 2v24M2 14h24" />
    </svg>
  )
}

function ColumnsIcon({ n }: { n: number }) {
  const gap = 2
  const w = (16 - gap * (n - 1)) / n
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={i * (w + gap)} y="0" width={w} height="16" />
      ))}
    </svg>
  )
}

/** Hueco de una foto en proceso: la foto subida, en gris, con una línea que la recorre y la etiqueta "Procesando". */
function ProcessingCell({ file, progress }: { file: Blob; progress: string }) {
  const url = useObjectUrl(file)
  return (
    <div className="cell cell--processing" role="status" aria-label={`Procesando: ${progress}`}>
      {url && <img src={url} alt="" decoding="async" />}
      <span className="cell__tag label">Procesando</span>
    </div>
  )
}

/** Tipos de prenda como índice, con cuántas hay de cada uno y una línea que se desliza bajo el elegido. */
function TypeIndex({ counts, total, value, onChange }: { counts: Map<Category, number>; total: number; value: Category | null; onChange: (c: Category | null) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  const items: [Category | null, string, number][] = [[null, 'Todo', total], ...CATEGORIES.filter((c) => counts.get(c.id)).map((c): [Category, string, number] => [c.id, PLURAL[c.id], counts.get(c.id)!])]
  useLayoutEffect(() => {
    const b = ref.current?.querySelector<HTMLElement>('button[aria-pressed="true"]')
    if (!b || !line.current) return
    line.current.style.width = `${b.offsetWidth}px`
    line.current.style.transform = `translateX(${b.offsetLeft}px)`
  })
  return (
    <div className="index" role="group" aria-label="Tipo de prenda" ref={ref}>
      <span className="index__line" ref={line} aria-hidden="true" />
      {items.map(([id, label, n]) => (
        <button
          key={id ?? 'all'}
          type="button"
          aria-pressed={value === id}
          aria-label={`${label} (${n})`}
          onClick={(e) => {
            onChange(value === id ? null : id)
            e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest' })
          }}
        >
          {label}
          <sup aria-hidden="true">{n}</sup>
        </button>
      ))}
    </div>
  )
}

export function GarmentList() {
  const [adding, setAdding] = useState(false)
  const [open, setOpen] = useState(false)
  const [filters, setFiltersState] = useState<Filters>(NO_FILTERS)
  const [cols, setColsState] = useStoredState<number>('armaria.wardrobe.cols', 3, 'local')
  const state = useLiveQuery(listGarments, [])
  const uploads = useUploads()
  const processing = uploads.filter((j) => j.status === 'processing')
  const failed = uploads.filter((j) => j.status === 'error')
  const { ref: gridRef, capture } = useFlip<HTMLUListElement>([filters, cols])
  // Antes de cambiar lo que se ve, se apuntan las posiciones para que las prendas se deslicen a su nuevo sitio
  const setFilters = (f: Filters) => (capture(), setFiltersState(f))
  const setCols = (n: number) => (capture(), setColsState(n))
  const panelCount = filters.occasions.length + filters.colors.length

  const all = state.status === 'ok' ? state.value : []
  const items = applyFilters(all, filters)
  const counts = new Map<Category, number>()
  for (const g of all) counts.set(g.category, (counts.get(g.category) ?? 0) + 1)

  return (
    <>
      <h1 className="visually-hidden">Armario</h1>
      {failed.map((j) => (
        <div key={j.id} role="alert" className="notice notice--row notice--top">
          <span>{j.message}</span>
          <button type="button" className="label" onClick={() => dismissUpload(j.id)}>
            Cerrar
          </button>
        </div>
      ))}

      <div className="toolbar">
        <TypeIndex counts={counts} total={all.length} value={filters.category} onChange={(category) => setFilters({ ...filters, category })} />
        <div className="tools">
          <span className="tools__left">
            <button type="button" className="label" aria-expanded={open} aria-controls="filter-panel" onClick={() => setOpen(!open)}>
              Filtrar{panelCount > 0 ? ` (${panelCount})` : ''}
            </button>
            {countActive(filters) > 0 && (
              <button type="button" className="label tools__clear" onClick={() => setFilters(NO_FILTERS)}>
                Limpiar
              </button>
            )}
          </span>
          <span className="density" role="group" aria-label="Columnas">
            {DENSITIES.map((n) => (
              <button key={n} type="button" aria-label={`${n} columnas`} aria-pressed={cols === n} onClick={() => setCols(n)}>
                <ColumnsIcon n={n} />
              </button>
            ))}
          </span>
        </div>
        {open && (
          <div className="filter-panel" id="filter-panel">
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
      </div>

      {/* La rejilla está siempre: Añadir es su primera celda y no cuenta como prenda */}
      <ul className="grid" aria-label="Prendas" ref={gridRef} style={{ '--cols': cols } as CSSProperties}>
        <li role="none" data-flip="add" style={{ '--k': 0 } as CSSProperties}>
          <button type="button" className="cell cell--add" onClick={() => setAdding(true)} aria-label="Añadir prenda">
            <PlusIcon />
          </button>
        </li>
        {/* Las más nuevas primero: el hueco de lo que se está procesando ocupa el sitio que tendrá la prenda */}
        {processing.map((j) => (
          <li key={j.id}>
            <ProcessingCell file={j.file} progress={j.progress} />
          </li>
        ))}
        {items.map((g, i) => (
          <li key={g.id} data-flip={g.id} style={{ '--k': i + 1 } as CSSProperties}>
            <a className="cell" href={href('armario', g.id)} aria-label={labelOf(CATEGORIES, g.category)}>
              <GarmentImage garment={g} alt="" />
            </a>
          </li>
        ))}
      </ul>
      {state.status === 'loading' && <p className="empty">Cargando…</p>}
      {state.status === 'error' && (
        <p role="alert" className="empty">
          {state.error.message}
        </p>
      )}
      {state.status === 'ok' && items.length === 0 && processing.length === 0 && (
        <p className="empty">{all.length === 0 ? 'Aún no hay prendas. Pulsa + para añadir la primera.' : 'Ninguna prenda coincide con los filtros.'}</p>
      )}

      {adding && <AddFlow onClose={() => setAdding(false)} />}
    </>
  )
}
