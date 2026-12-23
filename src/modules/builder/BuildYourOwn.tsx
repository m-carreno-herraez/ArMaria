import { useState } from 'react'
import { saveOutfit } from '../../db/outfits'
import { CATEGORIES, COLORS, labelOf, type Garment, type Occasion, type Season } from '../../domain/garment'
import { checkOutfit, SLOTS, slotOf, type SlotId } from '../../domain/outfit'
import { href } from '../../routes'
import { useStoredState } from '../../ui/stored'
import { OutfitBoard } from '../outfits/OutfitBoard'
import { GarmentImage } from '../wardrobe/GarmentImage'
import { SavedNotice } from './SavedNotice'

/** Orden de los selectores: lo imprescindible primero. */
const PICK_ORDER: SlotId[] = ['top', 'bottom', 'shoes', 'jacket', 'coat']
const NONE_OF: Record<SlotId, string> = {
  coat: 'No tienes abrigos.',
  jacket: 'No tienes chaquetas.',
  top: 'No tienes partes de arriba.',
  bottom: 'No tienes pantalones.',
  shoes: 'No tienes zapatos.',
}

interface Props {
  garments: Garment[]
  occasion: Occasion | null
  season: Season | null
}

/** Montar un outfit a mano: una prenda por hueco, todas opcionales, con la revisión de reglas al momento. */
export function BuildYourOwn({ garments, occasion, season }: Props) {
  const [picked, setPicked] = useStoredState<Partial<Record<SlotId, string>>>('armaria.builder.picked', {})
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const byId = new Map(garments.map((g) => [g.id, g]))
  const selected = SLOTS.map((s) => picked[s.id]).flatMap((id) => (id && byId.has(id) ? [byId.get(id)!] : []))
  const check = selected.length >= 2 ? checkOutfit(selected, { occasion, season: season ?? undefined }) : null

  function toggle(slot: SlotId, id: string) {
    setSaved(false)
    setPicked({ ...picked, [slot]: picked[slot] === id ? undefined : id })
  }

  async function onSave() {
    setSaving(true)
    setError(null)
    try {
      await saveOutfit({ garmentIds: selected.map((g) => g.id), occasion: occasion ?? undefined })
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
        <OutfitBoard garments={selected} layout="full" label={selected.length ? undefined : 'Outfit vacío'} />
        <div className="build__verdict" aria-live="polite">
          {!check && <p className="build__hint">Elige al menos dos prendas.</p>}
          {check && check.problems.length === 0 && (
            <p>
              <span className="label">Combina bien</span> {check.reason}
            </p>
          )}
          {check && check.problems.length > 0 && (
            <ul className="build__problems" aria-label="Qué no encaja">
              {check.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
        {saved && <SavedNotice onClose={() => setSaved(false)} />}
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <button type="button" className="btn btn--solid btn--block label" disabled={selected.length < 2 || saving} onClick={() => void onSave()}>
          {saving ? 'Guardando…' : 'Guardar outfit'}
        </button>
      </div>

      {PICK_ORDER.map((slot) => {
        const label = SLOTS.find((s) => s.id === slot)!.label
        const options = garments.filter((g) => slotOf(g.category) === slot)
        return (
          <fieldset key={slot} className="group picker">
            <legend className="label">{label}</legend>
            {options.length === 0 ? (
              <p className="picker__none">
                {NONE_OF[slot]}{' '}
                <a className="label" href={href('armario')}>
                  Añadir
                </a>
              </p>
            ) : (
              <div className="picker__row">
                {options.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className="thumb"
                    aria-pressed={picked[slot] === g.id}
                    aria-label={`${labelOf(CATEGORIES, g.category)}, ${g.colors.map((c) => labelOf(COLORS, c)).join(' y ')}`}
                    onClick={() => toggle(slot, g.id)}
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
