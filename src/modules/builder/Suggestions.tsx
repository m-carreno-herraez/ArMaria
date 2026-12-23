import { useEffect, useMemo, useRef, useState } from 'react'
import { saveOutfit } from '../../db/outfits'
import { labelOf, OCCASIONS, type Garment, type Occasion, type Season } from '../../domain/garment'
import { bySlotOrder, missingSlots, outfitKey, suggestOutfits, type Outfit, type SlotId, type Suggestion } from '../../domain/outfit'
import { href } from '../../routes'
import { useStoredState } from '../../ui/stored'
import { OutfitBoard } from '../outfits/OutfitBoard'
import { SavedNotice } from './SavedNotice'

const NEEDED: Record<SlotId, string> = {
  top: 'una parte de arriba',
  bottom: 'unos pantalones',
  shoes: 'unos zapatos',
  jacket: 'una chaqueta',
  coat: 'un abrigo',
}
const SEASON_OF: Record<Season, string> = { spring: 'de primavera', summer: 'de verano', autumn: 'de otoño', winter: 'de invierno' }

const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}` : items[0])

/** "Para sugerirte outfits de Cena de invierno necesito al menos unos pantalones y unos zapatos." */
export function missingMessage(slots: SlotId[], occasion: Occasion | null, season: Season | null): string {
  const scope = [occasion ? `de ${labelOf(OCCASIONS, occasion)}` : '', season ? SEASON_OF[season] : ''].filter(Boolean).join(' ')
  return `Para sugerirte outfits${scope ? ` ${scope}` : ''} necesito al menos ${list(slots.map((s) => NEEDED[s]))}.`
}

interface Props {
  garments: Garment[]
  outfits: Outfit[]
  occasion: Occasion | null
  season: Season | null
}

const LEAVE_MS = 220

/** Carrusel de hasta 15 outfits sugeridos: deslizar, guardar o descartar. */
export function Suggestions({ garments, outfits, occasion, season }: Props) {
  const [discarded, setDiscarded] = useStoredState<string[]>('armaria.outfits.discarded', [], 'local')
  const [leaving, setLeaving] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const focusAfter = useRef<number | null>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const exclude = useMemo(() => new Set([...discarded, ...outfits.map((o) => outfitKey(o.garmentIds))]), [discarded, outfits])
  const options = { occasion, season: season ?? undefined }
  const suggestions = useMemo(() => suggestOutfits(garments, { ...options, exclude }), [garments, occasion, season, exclude]) // eslint-disable-line react-hooks/exhaustive-deps
  const missing = missingSlots(garments, options)

  // Tras guardar o descartar, el foco pasa a la sugerencia que ocupa su sitio
  useEffect(() => {
    if (focusAfter.current === null) return
    const slides = listRef.current?.querySelectorAll<HTMLButtonElement>('.slide .btn--solid')
    const target = slides?.[Math.min(focusAfter.current, slides.length - 1)]
    target?.focus({ preventScroll: true })
    focusAfter.current = null
  }, [suggestions])

  function leave(s: Suggestion, index: number, then: () => Promise<void> | void) {
    setLeaving(s.key)
    setError(null)
    window.setTimeout(async () => {
      try {
        await then()
        focusAfter.current = index
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setLeaving(null)
      }
    }, LEAVE_MS)
  }

  const onSave = (s: Suggestion, i: number) =>
    leave(s, i, async () => {
      await saveOutfit({ garmentIds: bySlotOrder(s.garments).map((g) => g.id), occasion: occasion ?? undefined })
      setSaved(true)
    })
  const onDiscard = (s: Suggestion, i: number) => leave(s, i, () => setDiscarded([...discarded, s.key]))

  if (missing.length) {
    return (
      <div className="empty empty--action">
        <p>{missingMessage(missing, occasion, season)}</p>
        <a className="btn label" href={href('armario')}>
          Ir al armario
        </a>
      </div>
    )
  }

  return (
    <>
      {saved && <SavedNotice onClose={() => setSaved(false)} />}
      {error && (
        <p role="alert" className="notice notice--inset">
          {error}
        </p>
      )}
      {suggestions.length === 0 ? (
        <div className="empty empty--action">
          <p>No quedan combinaciones nuevas con estas prendas.</p>
          {discarded.length > 0 && (
            <button type="button" className="btn label" onClick={() => setDiscarded([])}>
              Volver a ver las descartadas
            </button>
          )}
        </div>
      ) : (
        <ul className="carousel" aria-label="Sugerencias" ref={listRef}>
          {suggestions.map((s, i) => (
            <li key={s.key} className={`slide${leaving === s.key ? ' slide--leaving' : ''}`} aria-label={`Sugerencia ${i + 1} de ${suggestions.length}`}>
              <OutfitBoard garments={s.garments} />
              <p className="slide__reason">{s.reason}</p>
              <div className="slide__actions">
                <span className="label slide__count">
                  {i + 1} / {suggestions.length}
                </span>
                <button type="button" className="btn label" disabled={!!leaving} onClick={() => onDiscard(s, i)}>
                  Descartar
                </button>
                <button type="button" className="btn btn--solid label" disabled={!!leaving} onClick={() => onSave(s, i)}>
                  Guardar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
