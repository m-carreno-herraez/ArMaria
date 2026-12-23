import { COLORS, labelOf, OCCASIONS, type Category, type ColorId, type Garment, type Occasion, type Season } from './garment'

/** Outfit guardado: referencias a prendas del armario, con nombre, categoría y temporada opcionales. */
export interface Outfit {
  id: string
  /** Puede estar vacío. */
  name: string
  garmentIds: string[]
  occasion?: Occasion
  season?: Season
  createdAt: number
}

/**
 * Huecos de un outfit, en el orden en que se visten de fuera hacia dentro. Todos opcionales.
 * El jersey sirve de parte de arriba o de capa encima (hueco de chaqueta), p. ej. sobre una camisa.
 */
export const SLOTS = [
  { id: 'coat', label: 'Abrigo', categories: ['coat'] },
  { id: 'jacket', label: 'Chaqueta', categories: ['jacket', 'sweater'] },
  { id: 'top', label: 'Parte de arriba', categories: ['tshirt', 'shirt', 'sweater'] },
  { id: 'bottom', label: 'Pantalón', categories: ['trousers'] },
  { id: 'shoes', label: 'Zapatos', categories: ['shoes'] },
] as const satisfies readonly { id: string; label: string; categories: readonly Category[] }[]

export type SlotId = (typeof SLOTS)[number]['id']

/** Huecos que puede ocupar un tipo, por preferencia (el jersey: primero arriba, si no, como capa). */
export function slotsOf(category: Category): SlotId[] {
  if (category === 'sweater') return ['top', 'jacket']
  const slot = SLOTS.find((s) => (s.categories as readonly Category[]).includes(category))
  if (!slot) throw new Error(`Tipo sin hueco: ${category}`)
  return [slot.id]
}

/** Hueco principal de un tipo. */
export function slotOf(category: Category): SlotId {
  return slotsOf(category)[0]
}

/**
 * Coloca cada prenda en un hueco: primero las que solo tienen uno y después las que tienen varios (jersey),
 * en el primero libre. Devuelve null si alguna no cabe (p. ej. dos pantalones).
 */
export function assignSlots(garments: readonly Garment[]): Map<SlotId, Garment> | null {
  const placed = new Map<SlotId, Garment>()
  const fixed = garments.filter((g) => slotsOf(g.category).length === 1)
  const flexible = garments.filter((g) => slotsOf(g.category).length > 1)
  for (const g of [...fixed, ...flexible]) {
    const slot = slotsOf(g.category).find((s) => !placed.has(s))
    if (!slot) return null
    placed.set(slot, g)
  }
  return placed
}

/** Huecos imprescindibles para sugerir un outfit completo. */
export const REQUIRED_SLOTS: readonly SlotId[] = ['top', 'bottom', 'shoes']

/** Temporada en España según el mes (invierno: dic-feb). */
export function currentSeason(date = new Date()): Season {
  const m = date.getMonth()
  if (m === 11 || m <= 1) return 'winter'
  if (m <= 4) return 'spring'
  if (m <= 7) return 'summer'
  return 'autumn'
}

// ---------- Color (refs/combinaciones-de-ropa.md, apartado 1.1) ----------

/** Neutros: la estructura del look. */
const NEUTRALS = new Set<ColorId>(['black', 'white', 'grey', 'beige', 'brown', 'navy'])

/** Parejas que la guía recomienda ("Con qué combinarlo"), sin orden. */
const GOOD_PAIRS: readonly [ColorId, ColorId][] = [
  ['purple', 'grey'], ['purple', 'black'], ['purple', 'beige'], ['purple', 'green'], ['purple', 'navy'],
  ['brown', 'white'], ['brown', 'blue'], ['brown', 'pink'], ['brown', 'red'], ['brown', 'purple'], ['red', 'purple'],
  ['green', 'brown'], ['green', 'black'], ['green', 'grey'], ['green', 'white'], ['green', 'blue'], ['green', 'beige'],
  ['yellow', 'grey'], ['yellow', 'brown'], ['yellow', 'blue'], ['yellow', 'white'],
  ['pink', 'grey'], ['pink', 'brown'], ['pink', 'red'],
  ['red', 'navy'], ['red', 'grey'], ['blue', 'pink'],
]
const isGoodPair = (a: ColorId, b: ColorId) => GOOD_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

/** Color principal de una prenda (el más presente). */
const mainColor = (g: Garment): ColorId => g.colors[0]

/** ¿Cuenta como neutro en este outfit? El azul en un pantalón es vaquero, que combina como un neutro. */
function actsNeutral(g: Garment): boolean {
  const c = mainColor(g)
  return NEUTRALS.has(c) || (c === 'blue' && g.category === 'trousers')
}

const colorName = (c: ColorId) => labelOf(COLORS, c).toLowerCase()
/** Sujeto con artículo y verbo concordados: "La camiseta no es", "Los zapatos no son". */
const NOT_IS: Record<Category, string> = {
  jacket: 'La chaqueta no es',
  trousers: 'Los pantalones no son',
  shoes: 'Los zapatos no son',
  tshirt: 'La camiseta no es',
  shirt: 'La camisa no es',
  sweater: 'El jersey no es',
  coat: 'El abrigo no es',
}
const SEASON_NAMES: Record<Season, string> = { spring: 'primavera', summer: 'verano', autumn: 'otoño', winter: 'invierno' }

export interface OutfitCheck {
  /** Lo que no encaja con las reglas. Vacío = combina bien. */
  problems: string[]
  /** Por qué combina, en una frase corta. */
  reason: string
  /** Para ordenar sugerencias: más alto, mejor. */
  score: number
  /** Categorías que comparten todas las prendas etiquetadas. */
  occasions: Occasion[]
}

export interface CheckOptions {
  occasion?: Occasion | null
  season?: Season
}

/** Revisa un outfit con las reglas de la guía que se pueden aplicar con las etiquetas de las prendas. */
export function checkOutfit(garments: readonly Garment[], { occasion = null, season }: CheckOptions = {}): OutfitCheck {
  const problems: string[] = []
  let score = 0

  // Huecos repetidos (p. ej. dos pantalones)
  const placed = assignSlots(garments)
  if (!placed) problems.push('Hay dos prendas para el mismo hueco')
  if (garments.filter((g) => g.category === 'sweater').length > 1) problems.push('Dos jerséis a la vez sobran')

  // Categoría (Casual, Cena, Business). Las que comparten todas las prendas etiquetadas; si no comparten
  // ninguna no se avisa (las sugerencias, sin categoría elegida, sí lo exigen).
  let occasions: Occasion[] = OCCASIONS.map((o) => o.id)
  for (const g of garments) if (g.occasions.length) occasions = occasions.filter((o) => g.occasions.includes(o))
  if (occasion) {
    const off = garments.filter((g) => g.occasions.length && !g.occasions.includes(occasion))
    for (const g of off) problems.push(`${NOT_IS[g.category]} de ${labelOf(OCCASIONS, occasion)}`)
  }

  // Temporada
  if (season) {
    for (const g of garments) if (g.seasons.length && !g.seasons.includes(season)) problems.push(`${NOT_IS[g.category]} de ${SEASON_NAMES[season]}`)
    if (garments.some((g) => g.category === 'coat' && !g.seasons.length) && (season === 'summer' || season === 'spring')) {
      problems.push(`Un abrigo en ${SEASON_NAMES[season]} sobra`)
    }
  }

  // Color: neutros como base y un solo color intenso
  const accentGarments = garments.filter((g) => !actsNeutral(g))
  const accents = [...new Set(accentGarments.map(mainColor))]
  const mains = garments.map(mainColor)
  if (accents.length > 2) {
    problems.push(`Demasiados colores intensos a la vez (${accents.map(colorName).join(', ')})`)
  } else if (accents.length === 2 && !isGoodPair(accents[0], accents[1])) {
    problems.push(`El ${colorName(accents[0])} y el ${colorName(accents[1])} compiten entre sí`)
  }
  if (accentGarments.length > 1 && accents.length === 1 && accentGarments.length !== garments.length) {
    // El mismo color fuerte en varias prendas sin ser un total look: ocupa más de un tercio
    problems.push(`El ${colorName(accents[0])} queda mejor en una sola prenda`)
  }
  const hasBlack = garments.some((g) => mainColor(g) === 'black' && g.category !== 'shoes')
  const hasNavy = garments.some((g) => mainColor(g) === 'navy' && g.category !== 'shoes')
  if (hasBlack && hasNavy) problems.push('El negro y el marino juntos parecen un error')

  // Puntuación y motivo
  let reason = 'Base de neutros'
  const distinct = new Set(mains).size
  const pairs: [ColorId, ColorId][] = []
  for (let i = 0; i < mains.length; i++) for (let j = i + 1; j < mains.length; j++) if (mains[i] !== mains[j] && isGoodPair(mains[i], mains[j])) pairs.push([mains[i], mains[j]])
  if (accents.length === 1 && accentGarments.length === 1) {
    score += 3
    reason = `Neutros con un toque de ${colorName(accents[0])}`
  }
  if (pairs.length) {
    score += Math.min(pairs.length, 2)
    if (accents.length !== 1 || accentGarments.length !== 1) reason = `${labelOf(COLORS, pairs[0][0])} y ${colorName(pairs[0][1])}, colores que se llevan bien`
  }
  if (garments.length >= 2 && distinct <= 2 && accents.length === 0) {
    score += 2
    reason = distinct === 1 ? 'Total look de un solo color' : 'Tono sobre tono'
  }
  if (garments.length >= 2 && distinct === 1 && accents.length === 1) {
    score += 2
    reason = `Total look en ${colorName(accents[0])}`
  }
  const has = (slot: SlotId) => !!placed?.has(slot)
  if ((occasion === 'business' || (!occasion && occasions.includes('business') && occasions.length === 1)) && has('jacket')) score += 1
  if ((season === 'winter' || season === 'autumn') && has('coat')) score += 1
  if (occasion && garments.every((g) => g.occasions.includes(occasion))) score += 1

  return { problems, reason, score: score - problems.length * 10, occasions }
}

/** Identificador de una combinación, sin importar el orden. */
export function outfitKey(garmentIds: readonly string[]): string {
  return [...garmentIds].sort().join('+')
}

export interface Suggestion {
  key: string
  garments: Garment[]
  reason: string
  score: number
}

export interface SuggestOptions {
  occasion?: Occasion | null
  season?: Season
  /** Combinaciones que no se deben proponer (descartadas o ya guardadas). */
  exclude?: ReadonlySet<string>
  limit?: number
  /** Cambia el desempate entre combinaciones igual de buenas ("otras sugerencias"). */
  seed?: number
  /** Veces que puede repetirse una misma prenda entre las sugerencias. */
  maxRepeats?: number
}

/** Generador pseudoaleatorio pequeño y determinista (mulberry32). */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Prendas que pueden entrar en una sugerencia: de la categoría y la temporada pedidas (las que no tienen etiquetas sirven). */
function eligible(garments: readonly Garment[], { occasion, season }: SuggestOptions): Garment[] {
  return garments.filter(
    (g) => (!occasion || !g.occasions.length || g.occasions.includes(occasion)) && (!season || !g.seasons.length || g.seasons.includes(season)),
  )
}

/** Huecos imprescindibles para los que no hay ninguna prenda que sirva. */
export function missingSlots(garments: readonly Garment[], options: SuggestOptions = {}): SlotId[] {
  const pool = eligible(garments, options)
  return REQUIRED_SLOTS.filter((slot) => !pool.some((g) => slotsOf(g.category).includes(slot)))
}

/**
 * Sugerencias: parte de arriba + pantalón + zapatos, y chaqueta y abrigo si mejoran el outfit.
 * Solo propone combinaciones sin ningún problema, de la mejor a la peor, sin repetir demasiado una misma prenda.
 * Cada base (arriba + pantalón + zapatos) sale una sola vez; si su mejor versión repite demasiado una capa
 * exterior, se prueba la versión con otra capa o sin ella. Si aun así faltan sugerencias, se relaja el tope.
 */
export function suggestOutfits(garments: readonly Garment[], options: SuggestOptions = {}): Suggestion[] {
  const { occasion = null, season, exclude = new Set(), limit = 15, seed = 1, maxRepeats = 3 } = options
  const pool = eligible(garments, options)
  const bySlot = (slot: SlotId) => pool.filter((g) => slotsOf(g.category).includes(slot))
  const [tops, bottoms, shoes, jackets, coats] = (['top', 'bottom', 'shoes', 'jacket', 'coat'] as const).map(bySlot)
  const rand = random(seed)
  // Sin categoría elegida, las prendas de una sugerencia tienen que compartir alguna
  const check = (gs: Garment[]) => {
    const c = checkOutfit(gs, { occasion, season })
    return !occasion && c.occasions.length === 0 ? { ...c, problems: [...c.problems, 'sin categoría común'] } : c
  }

  /** La capa (de `layers`) que más sube la puntuación sin romper nada, o null. */
  const bestLayer = (base: Garment[], baseScore: number, layers: Garment[]) => {
    let best: { outfit: Garment[]; check: OutfitCheck } | null = null
    for (const layer of layers) {
      if (base.includes(layer)) continue // el mismo jersey no puede ir arriba y encima
      const outfit = [layer, ...base]
      const c = check(outfit)
      if (!c.problems.length && c.score > (best?.check.score ?? baseScore)) best = { outfit, check: c }
    }
    return best
  }

  type Candidate = Suggestion & { base: string }
  const candidates: Candidate[] = []
  for (const top of tops) {
    for (const bottom of bottoms) {
      for (const shoe of shoes) {
        const base = [top, bottom, shoe]
        const baseCheck = check(base)
        if (baseCheck.problems.length) continue
        const variants: { outfit: Garment[]; check: OutfitCheck }[] = [{ outfit: base, check: baseCheck }]
        const withJacket = bestLayer(base, baseCheck.score, jackets)
        const withCoat = bestLayer(base, baseCheck.score, coats)
        if (withJacket) variants.push(withJacket)
        if (withCoat) variants.push(withCoat)
        if (withJacket) {
          const both = bestLayer(withJacket.outfit, withJacket.check.score, coats)
          if (both) variants.push(both)
        }
        const keys = variants.map((v) => outfitKey(v.outfit.map((g) => g.id)))
        if (keys.some((k) => exclude.has(k))) continue // ya guardada o descartada en alguna de sus versiones
        const jitter = rand()
        const baseKey = keys[0]
        variants.forEach((v, i) => candidates.push({ key: keys[i], base: baseKey, garments: v.outfit, reason: v.check.reason, score: v.check.score + jitter }))
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score)
  const uses = new Map<string, number>()
  const usedBases = new Set<string>()
  const picked: Suggestion[] = []
  for (const cap of [maxRepeats, Infinity]) {
    for (const c of candidates) {
      if (picked.length >= limit) break
      if (usedBases.has(c.base)) continue
      if (c.garments.some((g) => (uses.get(g.id) ?? 0) >= cap)) continue
      picked.push({ key: c.key, garments: c.garments, reason: c.reason, score: Math.floor(c.score) })
      usedBases.add(c.base)
      for (const g of c.garments) uses.set(g.id, (uses.get(g.id) ?? 0) + 1)
    }
  }
  return picked
}

/** Ordena las prendas de un outfit por hueco (abrigo, chaqueta, arriba, pantalón, zapatos). */
export function bySlotOrder(garments: readonly Garment[]): Garment[] {
  const placed = assignSlots(garments)
  if (placed) return SLOTS.flatMap((s) => (placed.has(s.id) ? [placed.get(s.id)!] : []))
  const order = SLOTS.map((s) => s.id)
  return [...garments].sort((a, b) => order.indexOf(slotOf(a.category)) - order.indexOf(slotOf(b.category)))
}
