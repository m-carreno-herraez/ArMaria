import { CATEGORIES, OCCASIONS, SEASONS, type GarmentInput } from '../../domain/garment'

interface Props {
  value: GarmentInput
  onChange: (value: GarmentInput) => void
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

/** Campos editables de una prenda (alta y edición). */
export function GarmentFields({ value, onChange }: Props) {
  return (
    <>
      <p>
        <label>
          Categoría{' '}
          <select value={value.category} onChange={(e) => onChange({ ...value, category: e.target.value as GarmentInput['category'] })}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
      </p>
      <fieldset>
        <legend>Ocasión</legend>
        {OCCASIONS.map((o) => (
          <label key={o.id}>
            <input
              type="checkbox"
              checked={value.occasions.includes(o.id)}
              onChange={() => onChange({ ...value, occasions: toggle(value.occasions, o.id) })}
            />
            {o.label}{' '}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Temporada</legend>
        {SEASONS.map((s) => (
          <label key={s.id}>
            <input
              type="checkbox"
              checked={value.seasons.includes(s.id)}
              onChange={() => onChange({ ...value, seasons: toggle(value.seasons, s.id) })}
            />
            {s.label}{' '}
          </label>
        ))}
      </fieldset>
      <p>
        <label>
          Color <input type="color" value={value.color} onChange={(e) => onChange({ ...value, color: e.target.value })} />
        </label>
      </p>
    </>
  )
}
