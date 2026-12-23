import { useState, type CSSProperties } from 'react'
import { listGarments } from '../../db/garments'
import { listOutfits } from '../../db/outfits'
import { labelOf, OCCASIONS, SEASONS, type Occasion, type Season } from '../../domain/garment'
import { currentSeason } from '../../domain/outfit'
import { useLiveQuery } from '../../ui/hooks'
import { useStoredState } from '../../ui/stored'
import { TagGroup } from '../../ui/TagGroup'
import { toggleSingle } from '../../ui/tags'
import { BuildYourOwn } from './BuildYourOwn'
import { Suggestions } from './Suggestions'

type Mode = 'suggest' | 'build'

export function OutfitBuilderPage() {
  const [mode, setMode] = useStoredState<Mode>('armaria.builder.mode', 'suggest')
  const [occasion, setOccasion] = useStoredState<Occasion | null>('armaria.builder.occasion', null)
  const [season, setSeason] = useStoredState<Season | null>('armaria.builder.season', currentSeason())
  const [filtersOpen, setFiltersOpen] = useState(false)
  const summary = [occasion && labelOf(OCCASIONS, occasion), season && labelOf(SEASONS, season)].filter(Boolean).join(', ')
  const garments = useLiveQuery(listGarments, [])
  const outfits = useLiveQuery(listOutfits, [])

  return (
    <section className={mode === 'suggest' ? 'builder builder--suggest' : 'builder'}>
      <h1 className="visually-hidden">Construye tu outfit</h1>

      <div className="segmented" role="group" aria-label="Modo" style={{ '--i': mode === 'build' ? 1 : 0 } as CSSProperties}>
        <span className="segmented__slider" aria-hidden="true" />
        <button type="button" className="label" aria-pressed={mode === 'suggest'} onClick={() => setMode('suggest')}>
          Sugerencias
        </button>
        <button type="button" className="label" aria-pressed={mode === 'build'} onClick={() => setMode('build')}>
          Crea el tuyo
        </button>
      </div>

      {/* El filtro de categoría y temporada solo cambia las sugerencias; en Crea el tuyo hay su propio filtro de prendas */}
      {mode === 'suggest' && (
        <>
          <div className="filter-bar">
            <span className="tools__left">
              <button type="button" className="label" aria-expanded={filtersOpen} aria-controls="builder-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
                Filtrar
              </button>
              {summary && (
                <button
                  type="button"
                  className="label tools__clear"
                  onClick={() => {
                    setOccasion(null)
                    setSeason(null)
                  }}
                >
                  Limpiar
                </button>
              )}
            </span>
            {summary && <span className="label filter-bar__summary">{summary}</span>}
          </div>
          <div className="filter-panel" id="builder-filters" hidden={!filtersOpen}>
            <TagGroup
              legend="Categoría"
              options={OCCASIONS}
              selected={occasion ? [occasion] : []}
              onToggle={(id) => setOccasion(toggleSingle<Occasion>(occasion, id as Occasion))}
            />
            <TagGroup
              legend="Temporada"
              options={SEASONS}
              selected={season ? [season] : []}
              onToggle={(id) => setSeason(toggleSingle<Season>(season, id as Season))}
            />
          </div>
        </>
      )}

      {garments.status === 'loading' && <p className="empty">Cargando…</p>}
      {garments.status === 'error' && (
        <p role="alert" className="empty">
          {garments.error.message}
        </p>
      )}
      {garments.status === 'ok' &&
        (mode === 'suggest' ? (
          <Suggestions garments={garments.value} outfits={outfits.status === 'ok' ? outfits.value : []} occasion={occasion} season={season} />
        ) : (
          <BuildYourOwn garments={garments.value} />
        ))}
    </section>
  )
}
