import { useState } from 'react'
import { listGarments } from '../../db/garments'
import { CATEGORIES, labelOf, type Category } from '../../domain/garment'
import { href } from '../../routes'
import { useLiveQuery } from '../../ui/hooks'
import { GarmentImage } from './GarmentImage'

export function GarmentList() {
  const [category, setCategory] = useState<Category | ''>('')
  const state = useLiveQuery(listGarments, [])

  return (
    <section>
      <h1>Armario</h1>
      <p>
        <a href={href('armario', 'nueva')}>Añadir prenda</a>
      </p>
      <p>
        <label>
          Filtrar{' '}
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | '')}>
            <option value="">Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </p>
      {state.status === 'loading' && <p>Cargando…</p>}
      {state.status === 'error' && <p role="alert">{state.error.message}</p>}
      {state.status === 'ok' &&
        (() => {
          const items = state.value.filter((g) => !category || g.category === category)
          if (items.length === 0) return <p>No hay prendas.</p>
          return (
            <ul aria-label="Prendas">
              {items.map((g) => (
                <li key={g.id}>
                  <a href={href('armario', g.id)}>
                    <GarmentImage garment={g} alt={labelOf(CATEGORIES, g.category)} width={120} />
                    <span>{labelOf(CATEGORIES, g.category)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )
        })()}
    </section>
  )
}
