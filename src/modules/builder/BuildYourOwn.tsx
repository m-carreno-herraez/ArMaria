import { useRef, useState } from 'react'
import { saveOutfit } from '../../db/outfits'
import { CATEGORIES, COLORS, labelOf, MAX_COLORS, OCCASIONS, SEASONS, type ColorId, type Garment, type Occasion, type Season } from '../../domain/garment'
import { SLOTS, slotsOf, type SlotId } from '../../domain/outfit'
import { href } from '../../routes'
import { bump, flyInto, flyTo } from '../../ui/motion'
import { useStoredState } from '../../ui/stored'
import { TagGroup } from '../../ui/TagGroup'
import { toggleMulti, toggleSingle } from '../../ui/tags'
import { OutfitBoard } from '../outfits/OutfitBoard'
import { GarmentImage } from '../wardrobe/GarmentImage'
import { SavedNotice } from './SavedNotice'

/** Orden de los selectores: lo imprescindible primero. */
const PICK_ORDER: SlotId[] = ['top', 'bottom', 'shoes', 'jacket', 'coat']
const NONE_OF: Record<SlotId, string> = {
  coat: 'No tienes abrigos.',
  jacket: 'No tienes chaquetas ni jerséis.',
  top: 'No tienes partes de arriba.',
  bottom: 'No tienes pantalones.',
  shoes: 'No tienes zapatos.',
}

interface Tags {
  occasion: Occasion | null
  season: Season | null
}
interface PickFilters {
  occasions: Occasion[]
  season: Season | null
  colors: ColorId[]
}
const NO_PICK_FILTERS: PickFilters = { occasions: [], season: null, colors: [] }

/** Mismo criterio que el Armario: dentro de un grupo basta con una coincidencia; una prenda sin temporada vale todo el año. */
const fits = (g: Garment, f: PickFilters) =>
  (f.occasions.length === 0 || g.occasions.some((o) => f.occasions.includes(o))) &&
  (!f.season || g.seasons.length === 0 || g.seasons.includes(f.season)) &&
  (f.colors.length === 0 || g.colors.some((c) => f.colors.includes(c)))

/**
 * Montar un outfit a mano: una prenda por hueco, todas opcionales. No se comenta el outfit mientras se monta.
 * Junto al tablero se eligen su categoría y su temporada; debajo, un filtro para ver solo la ropa que interesa.
 */
export function BuildYourOwn({ garments }: { garments: Garment[] }) {
  const [picked, setPicked] = useStoredState<Partial<Record<SlotId, string>>>('armaria.builder.picked', {})
  const [tags, setTags] = useStoredState<Tags>('armaria.builder.tags', { occasion: null, season: null })
  const [filters, setFilters] = useState<PickFilters>(NO_PICK_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)

  const byId = new Map(garments.map((g) => [g.id, g]))
  const selected = SLOTS.map((s) => picked[s.id]).flatMap((id) => (id && byId.has(id) ? [byId.get(id)!] : []))
  const filterCount = filters.occasions.length + (filters.season ? 1 : 0) + filters.colors.length

  // Lo último elegido, aunque aún no se haya pintado: varias prendas pueden ir volando a la vez
  const latest = useRef(picked)
  latest.current = picked
  function commit(slot: SlotId, id: string, add: boolean) {
    // Una prenda solo puede estar en un hueco (el jersey sale arriba y en chaqueta)
    const next: Partial<Record<SlotId, string>> = {}
    for (const [s, g] of Object.entries(latest.current) as [SlotId, string | undefined][]) if (g && g !== id && !(add && s === slot)) next[s] = g
    if (add) next[slot] = id
    latest.current = next
    setPicked(next)
  }

  function toggle(slot: SlotId, id: string, thumb: HTMLElement) {
    setSaved(false)
    if (picked[slot] === id) return commit(slot, id, false)
    // La prenda salta desde la miniatura hasta su hueco y entonces aparece en el tablero
    flyInto(thumb.querySelector('.cutout, img'), boardRef.current?.querySelector(`[data-slot="${slot}"]`) ?? null, () => commit(slot, id, true))
  }

  async function onSave() {
    setSaving(true)
    setError(null)
    try {
      await saveOutfit({ garmentIds: selected.map((g) => g.id), occasion: tags.occasion ?? undefined, season: tags.season ?? undefined })
      const tab = document.querySelector(`.tabbar a[href="${href('guardados')}"]`)
      flyTo(boardRef.current?.querySelector('.board') ?? null, tab, () => bump(tab))
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="build">
      <div className="build__preview">
        <div ref={boardRef} className="build__board">
          <OutfitBoard garments={selected} layout="full" label={selected.length ? undefined : 'Outfit vacío'} />
        </div>
        <div className="build__side">
          <fieldset className="tagbox">
            <legend className="visually-hidden">Categoría del outfit</legend>
            <div className="tagbox__row tagbox__row--3">
              {OCCASIONS.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className="label"
                  aria-pressed={tags.occasion === o.id}
                  onClick={() => setTags({ ...tags, occasion: toggleSingle<Occasion>(tags.occasion, o.id) })}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="tagbox">
            <legend className="visually-hidden">Temporada del outfit</legend>
            <div className="tagbox__row tagbox__row--2">
              {SEASONS.map((s) => (
                <button key={s.id} type="button" className="label" aria-pressed={tags.season === s.id} onClick={() => setTags({ ...tags, season: toggleSingle<Season>(tags.season, s.id) })}>
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>
          <button type="button" className="btn btn--solid btn--block label" disabled={selected.length < 2 || saving} onClick={() => void onSave()}>
            {saving ? 'Guardando…' : 'Guardar outfit'}
          </button>
        </div>
        {saved && <SavedNotice onClose={() => setSaved(false)} />}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
      </div>

      <div className="build__filters">
        <div className="tools">
          <span className="tools__left">
            <button type="button" className="label" aria-expanded={filtersOpen} aria-controls="pick-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
              Filtrar{filterCount > 0 ? ` (${filterCount})` : ''}
            </button>
            {filterCount > 0 && (
              <button type="button" className="label tools__clear" onClick={() => setFilters(NO_PICK_FILTERS)}>
                Limpiar
              </button>
            )}
          </span>
        </div>
        {filtersOpen && (
          <div className="filter-panel" id="pick-filters">
            <TagGroup
              legend="Categoría"
              options={OCCASIONS}
              selected={filters.occasions}
              onToggle={(id) => setFilters({ ...filters, occasions: toggleMulti<Occasion>(filters.occasions, id as Occasion) })}
            />
            <TagGroup
              legend="Temporada"
              options={SEASONS}
              selected={filters.season ? [filters.season] : []}
              onToggle={(id) => setFilters({ ...filters, season: toggleSingle<Season>(filters.season, id as Season) })}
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

      {PICK_ORDER.map((slot) => {
        const label = SLOTS.find((s) => s.id === slot)!.label
        const all = garments.filter((g) => slotsOf(g.category).includes(slot))
        const options = all.filter((g) => fits(g, filters))
        return (
          <fieldset key={slot} className="group picker">
            <legend className="label">
              <span>{label}</span>
              <span className="picker__count" aria-hidden="true">{options.length}</span>
            </legend>
            {all.length === 0 ? (
              <p className="picker__none">
                {NONE_OF[slot]}{' '}
                <a className="label" href={href('armario')}>
                  Añadir
                </a>
              </p>
            ) : options.length === 0 ? (
              <p className="picker__none">Ninguna con estos filtros.</p>
            ) : (
              <div className="picker__row">
                {options.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="thumb"
                    aria-pressed={picked[slot] === g.id}
                    aria-label={`${labelOf(CATEGORIES, g.category)}, ${g.colors.map((c) => labelOf(COLORS, c)).join(' y ')}`}
                    onClick={(e) => toggle(slot, g.id, e.currentTarget)}
                  >
                    <GarmentImage garment={g} alt="" />
                  </button>
                ))}
              </div>
            )}
          </fieldset>
        )
      })}
    </div>
  )
}
