import { useState } from 'react'
import { listGarments } from '../../db/garments'
import { deleteOutfit, getOutfit, listOutfits, updateOutfit } from '../../db/outfits'
import { CATEGORIES, labelOf, OCCASIONS, SEASONS, type Garment, type Occasion, type Season } from '../../domain/garment'
import { bySlotOrder, type Outfit } from '../../domain/outfit'
import { href, navigate } from '../../routes'
import { useLiveQuery } from '../../ui/hooks'
import { TagGroup } from '../../ui/TagGroup'
import { toggleSingle } from '../../ui/tags'
import { OutfitBoard } from '../outfits/OutfitBoard'

const shortDate = (ms: number) => new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
/** "Cena · Invierno", o vacío si no tiene ninguna. */
const tagsOf = (o: Outfit) => [o.occasion && labelOf(OCCASIONS, o.occasion), o.season && labelOf(SEASONS, o.season)].filter(Boolean).join(' · ')
const garmentsOf = (o: Outfit, byId: Map<string, Garment>) => bySlotOrder(o.garmentIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])))

export function SavedOutfitsPage({ params }: { params: string[] }) {
  const [id] = params
  return id ? <OutfitDetail id={id} /> : <OutfitList />
}

function OutfitList() {
  return (
    <section>
      <h1 className="visually-hidden">Outfits guardados</h1>
      <OutfitGrid />
    </section>
  )
}

function OutfitGrid() {
  const outfits = useLiveQuery(listOutfits, [])
  const garments = useLiveQuery(listGarments, [])
  if (outfits.status === 'error' || garments.status === 'error')
    return (
      <p role="alert" className="empty">
        {(outfits.status === 'error' ? outfits.error : (garments as { error: Error }).error).message}
      </p>
    )
  if (outfits.status === 'loading' || garments.status === 'loading') return <p className="empty">Cargando…</p>
  const byId = new Map(garments.value.map((g) => [g.id, g]))

  return (
    <>
      {outfits.value.length === 0 ? (
        <div className="empty empty--action">
          <p>Aún no has guardado ningún outfit.</p>
          <a className="btn label" href={href('outfit')}>
            Construye tu outfit
          </a>
        </div>
      ) : (
        <ul className="outfit-grid" aria-label="Outfits">
          {outfits.value.map((o) => (
            <li key={o.id}>
              <a className="outfit-card" href={href('guardados', o.id)}>
                <OutfitBoard garments={garmentsOf(o, byId)} label={o.name || `Outfit del ${shortDate(o.createdAt)}`} />
                <span className="outfit-card__meta">
                  <span className="outfit-card__name">{o.name || shortDate(o.createdAt)}</span>
                  {tagsOf(o) && <span className="label outfit-card__occasion">{tagsOf(o)}</span>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function OutfitDetail({ id }: { id: string }) {
  const outfit = useLiveQuery(() => getOutfit(id), [id])
  const garments = useLiveQuery(listGarments, [])
  if (outfit.status === 'loading' || garments.status === 'loading') return <p className="empty">Cargando…</p>
  if (outfit.status === 'error' || garments.status === 'error')
    return (
      <p role="alert" className="empty">
        No se ha podido cargar el outfit.
      </p>
    )
  if (!outfit.value)
    return (
      <div className="empty empty--action">
        <p>Este outfit ya no existe.</p>
        <a className="btn label" href={href('guardados')}>
          Volver a guardados
        </a>
      </div>
    )
  return <Detail key={outfit.value.id} outfit={outfit.value} byId={new Map(garments.value.map((g) => [g.id, g]))} />
}

function Detail({ outfit, byId }: { outfit: Outfit; byId: Map<string, Garment> }) {
  const [name, setName] = useState(outfit.name)
  const [error, setError] = useState<string | null>(null)
  const items = garmentsOf(outfit, byId)

  async function run(action: () => Promise<unknown>) {
    try {
      setError(null)
      await action()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const saveName = () => name.trim() !== outfit.name && void run(() => updateOutfit(outfit.id, { name }))

  async function remove() {
    if (!window.confirm('¿Borrar este outfit? Las prendas siguen en el armario.')) return
    await run(async () => {
      await deleteOutfit(outfit.id)
      navigate('guardados')
    })
  }

  return (
    <article className="outfit-detail">
      <div className="layer-bar">
        <a className="label back" href={href('guardados')}>
          ‹ Guardados
        </a>
      </div>
      {items.length > 0 ? (
        <OutfitBoard garments={items} label={outfit.name || 'Outfit'} />
      ) : (
        <p className="empty">Las prendas de este outfit ya no están en el armario.</p>
      )}

      <div className="detail__body">
        <h1 className="detail__name">{outfit.name || 'Outfit'}</h1>
        <label className="field">
          <span className="label">Nombre</span>
          <input
            type="text"
            value={name}
            placeholder="Sin nombre"
            maxLength={60}
            enterKeyHint="done"
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          />
        </label>
        <TagGroup
          legend="Categoría"
          options={OCCASIONS}
          selected={outfit.occasion ? [outfit.occasion] : []}
          onToggle={(o) => void run(() => updateOutfit(outfit.id, { occasion: toggleSingle<Occasion>(outfit.occasion ?? null, o as Occasion) ?? undefined }))}
        />
        <TagGroup
          legend="Temporada"
          options={SEASONS}
          selected={outfit.season ? [outfit.season] : []}
          onToggle={(s) => void run(() => updateOutfit(outfit.id, { season: toggleSingle<Season>(outfit.season ?? null, s as Season) ?? undefined }))}
        />
        <ul className="detail__tags" aria-label="Prendas">
          {items.map((g) => (
            <li key={g.id}>
              <a className="chip label" href={href('armario', g.id)}>
                {labelOf(CATEGORIES, g.category)}
              </a>
            </li>
          ))}
        </ul>
        <p className="label">
          Guardado el <time dateTime={new Date(outfit.createdAt).toISOString()}>{new Date(outfit.createdAt).toLocaleDateString('es-ES')}</time>
        </p>
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <button type="button" className="btn btn--block label" onClick={() => void remove()}>
          Borrar outfit
        </button>
      </div>
    </article>
  )
}
