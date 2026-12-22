import { CATEGORIES, COLORS, MAX_COLORS, OCCASIONS, SEASONS, type Category, type ColorId, type Occasion, type Season } from '../../domain/garment'
import { toggleMulti, toggleSingle } from '../../ui/tags'
import { TagGroup } from '../../ui/TagGroup'
import type { Draft } from './draft'

interface Props {
  value: Draft
  onChange: (value: Draft) => void
}

/** Las cuatro filas de etiquetas de una prenda: tipo (1), categoría (varias), color (máx. 3) y temporada (varias). */
export function TagEditor({ value, onChange }: Props) {
  return (
    <div className="stack">
      <TagGroup
        legend="Tipo de prenda"
        wrap
        options={CATEGORIES}
        selected={value.category ? [value.category] : []}
        onToggle={(id) => onChange({ ...value, category: toggleSingle<Category>(value.category, id as Category) })}
      />
      <TagGroup
        legend="Categoría"
        wrap
        options={OCCASIONS}
        selected={value.occasions}
        onToggle={(id) => onChange({ ...value, occasions: toggleMulti<Occasion>(value.occasions, id as Occasion) })}
      />
      <TagGroup
        legend={value.colors.length >= MAX_COLORS ? `Color (máx. ${MAX_COLORS})` : 'Color'}
        wrap
        color
        options={COLORS}
        selected={value.colors}
        disabled={(id) => value.colors.length >= MAX_COLORS && !value.colors.includes(id as ColorId)}
        onToggle={(id) => onChange({ ...value, colors: toggleMulti<ColorId>(value.colors, id as ColorId, MAX_COLORS) })}
      />
      <TagGroup
        legend="Temporada"
        wrap
        options={SEASONS}
        selected={value.seasons}
        onToggle={(id) => onChange({ ...value, seasons: toggleMulti<Season>(value.seasons, id as Season) })}
      />
    </div>
  )
}
