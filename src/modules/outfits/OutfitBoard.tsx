import { CATEGORIES, labelOf, type Garment } from '../../domain/garment'
import { SLOTS, slotOf, type SlotId } from '../../domain/outfit'
import { GarmentImage } from '../wardrobe/GarmentImage'

interface Props {
  garments: readonly Garment[]
  /**
   * auto: la composición se adapta a lo que hay (con o sin abrigo/chaqueta).
   * full: siempre los cinco huecos, con su nombre en los vacíos (para montar un outfit).
   */
  layout?: 'auto' | 'full'
  /** Texto alternativo del conjunto. */
  label?: string
}

/**
 * Outfit como "flat lay": las prendas sobre el mismo gris que el fondo de sus fotos, de modo que se leen
 * como una sola superficie. Exterior a la izquierda, arriba y pantalón a la derecha, zapatos abajo.
 */
export function OutfitBoard({ garments, layout = 'auto', label }: Props) {
  const bySlot = new Map<SlotId, Garment>()
  for (const g of garments) bySlot.set(slotOf(g.category), g)
  const hasCoat = bySlot.has('coat')
  const hasJacket = bySlot.has('jacket')
  const variant = layout === 'full' || (hasCoat && hasJacket) ? 'two-outer' : hasCoat || hasJacket ? 'outer' : 'plain'
  const shown = SLOTS.filter((s) => layout === 'full' || bySlot.has(s.id))
  const alt = label ?? garments.map((g) => labelOf(CATEGORIES, g.category)).join(', ')

  return (
    <div className={`board board--${variant}`} role="img" aria-label={alt}>
      {shown.map((s) => {
        const g = bySlot.get(s.id)
        // con una sola capa exterior, ocupa la columna entera
        const area = variant === 'outer' && (s.id === 'coat' || s.id === 'jacket') ? 'outer' : s.id
        return (
          <div key={s.id} className="board__cell" style={{ gridArea: area }}>
            {g ? <GarmentImage garment={g} alt="" /> : <span className="board__empty label">{s.label}</span>}
          </div>
        )
      })}
    </div>
  )
}
