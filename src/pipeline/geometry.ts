/** Color de fondo liso de la foto base (el mismo gris claro que pide el prompt del Space). */
export const BASE_BACKGROUND = '#d9d9d9'
/** Lado del cuadrado de la imagen base. */
export const BASE_SIZE = 1024
/** Margen alrededor de la prenda, como fracción del lado. */
export const BASE_MARGIN = 0.08
/** Valor mínimo de máscara (0-255) para considerar que un píxel es prenda al calcular el recorte. */
export const MASK_THRESHOLD = 32

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Rectángulo mínimo que contiene los píxeles con máscara > threshold, o null si no hay ninguno. */
export function maskBounds(mask: Uint8Array | Uint8ClampedArray, width: number, height: number, threshold = MASK_THRESHOLD): Rect | null {
  if (mask.length !== width * height) throw new Error('La máscara no coincide con las dimensiones')
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) {
      if (mask[row + x] > threshold) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return null
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 }
}

export interface Layout {
  /** Zona de origen (recorte de la foto). */
  source: Rect
  /** Zona de destino dentro del cuadrado de salida. */
  dest: Rect
}

/**
 * Coloca `source` centrado en un cuadrado de `size` con `margin` (fracción) a cada lado,
 * ampliando o reduciendo para que ocupe el máximo posible sin deformarse.
 */
export function layoutCentered(source: Rect, size = BASE_SIZE, margin = BASE_MARGIN): Layout {
  if (source.width <= 0 || source.height <= 0) throw new Error('Recorte vacío')
  const inner = size * (1 - 2 * margin)
  const scale = inner / Math.max(source.width, source.height)
  const width = source.width * scale
  const height = source.height * scale
  return { source, dest: { x: (size - width) / 2, y: (size - height) / 2, width, height } }
}

/** Un componente de la máscara debe tener algún píxel casi opaco para contar como prenda. */
export const SOLID_THRESHOLD = 128
/**
 * Se descartan componentes con menos de esta fracción del área del mayor (motas, restos de fondo).
 * Medido con fotos reales: las manchas de fondo que el modelo confunde con prenda llegan al ~10 % del área de
 * la prenda, y la segunda pieza de un par de zapatos ronda el 90 %. Con 2 % las manchas se colaban en el
 * recorte y la prenda quedaba pequeña dentro del cuadrado.
 */
export const MIN_COMPONENT_RATIO = 0.2

export interface CleanedMask {
  /** Copia de la máscara sin motas ni restos sueltos. */
  data: Uint8Array
  /** Rectángulo que contiene la prenda (todas sus partes). */
  bounds: Rect
  /** Piezas sólidas que se han conservado y descartado. */
  kept: number
  dropped: number
}

/**
 * Hasta qué distancia de la prenda sólida se conserva el borde suave, como fracción del lado largo.
 * Sirve para cortar los "puentes" de píxeles tenues con los que el modelo une las manchas de fondo a la prenda.
 */
export const EDGE_REACH_RATIO = 0.008

/**
 * Un hueco rodeado por completo de prenda se rellena si ocupa menos de esta fracción de la prenda.
 * Son los puntitos en los que el modelo duda dentro de tejidos de punto o con brillos; los huecos grandes
 * y reales (p. ej. el espacio entre una percha y la prenda) se respetan.
 */
export const MAX_HOLE_RATIO = 0.02

/** Rellena (a opaco) los huecos pequeños de `data` que no se conectan con el borde de la imagen. */
function fillSmallHoles(data: Uint8Array, width: number, height: number, stack: Int32Array, maxArea: number): void {
  const total = width * height
  const open = (p: number) => data[p] < SOLID_THRESHOLD
  const mark = new Uint8Array(total) // 1 = visitado
  const flood = (start: number, collect: number[] | null): number => {
    let area = 0
    let top = 0
    stack[top++] = start
    mark[start] = 1
    while (top > 0) {
      const p = stack[--top]
      area++
      if (collect && collect.length <= maxArea) collect.push(p)
      const x = p % width
      if (x > 0 && !mark[p - 1] && open(p - 1)) (mark[p - 1] = 1, (stack[top++] = p - 1))
      if (x < width - 1 && !mark[p + 1] && open(p + 1)) (mark[p + 1] = 1, (stack[top++] = p + 1))
      if (p >= width && !mark[p - width] && open(p - width)) (mark[p - width] = 1, (stack[top++] = p - width))
      if (p < total - width && !mark[p + width] && open(p + width)) (mark[p + width] = 1, (stack[top++] = p + width))
    }
    return area
  }
  // 1) el fondo que sí llega al borde
  for (let x = 0; x < width; x++) {
    if (!mark[x] && open(x)) flood(x, null)
    const b = (height - 1) * width + x
    if (!mark[b] && open(b)) flood(b, null)
  }
  for (let y = 0; y < height; y++) {
    const l = y * width
    if (!mark[l] && open(l)) flood(l, null)
    const r = l + width - 1
    if (!mark[r] && open(r)) flood(r, null)
  }
  // 2) lo que queda abierto está rodeado de prenda: se rellena si es pequeño
  for (let p = 0; p < total; p++) {
    if (mark[p] || !open(p)) continue
    const region: number[] = []
    const area = flood(p, region)
    if (area <= maxArea) for (const q of region) data[q] = 255
  }
}

/** Marca los píxeles a distancia (Chebyshev) <= reach de algún píxel activo. Dos pasadas, O(n). */
function dilate(src: Uint8Array, width: number, height: number, reach: number): Uint8Array {
  const spread = (input: Uint8Array, outer: number, inner: number, stepOuter: number, stepInner: number): Uint8Array => {
    const out = new Uint8Array(input.length)
    for (let o = 0; o < outer; o++) {
      const base = o * stepOuter
      let last = -Infinity
      for (let i = 0; i < inner; i++) {
        const p = base + i * stepInner
        if (input[p]) last = i
        if (i - last <= reach) out[p] = 1
      }
      last = Infinity
      for (let i = inner - 1; i >= 0; i--) {
        const p = base + i * stepInner
        if (input[p]) last = i
        if (last - i <= reach) out[p] = 1
      }
    }
    return out
  }
  return spread(spread(src, height, width, width, 1), width, height, 1, width)
}

/**
 * Limpia la salida del modelo. Las piezas se buscan solo con los píxeles sólidos (>= SOLID_THRESHOLD, 4 vecinos),
 * para que un puente tenue no una una mancha de fondo con la prenda. Se descartan las piezas menores que
 * MIN_COMPONENT_RATIO del área de la mayor y se conserva el borde suave (> `threshold`) alrededor de las que quedan,
 * a poca distancia (EDGE_REACH_RATIO). Conserva varias partes grandes (p. ej. un par de zapatos).
 * Devuelve null si no queda nada.
 */
export function cleanMask(
  mask: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  threshold = MASK_THRESHOLD,
): CleanedMask | null {
  if (mask.length !== width * height) throw new Error('La máscara no coincide con las dimensiones')
  const total = width * height
  const labels = new Int32Array(total) // 0 = sin etiquetar / no sólido
  const stack = new Int32Array(total)
  const areas: number[] = [0]

  for (let start = 0; start < total; start++) {
    if (labels[start] !== 0 || mask[start] < SOLID_THRESHOLD) continue
    const label = areas.length
    let area = 0
    let top = 0
    stack[top++] = start
    labels[start] = label
    while (top > 0) {
      const p = stack[--top]
      area++
      const x = p % width
      if (x > 0 && labels[p - 1] === 0 && mask[p - 1] >= SOLID_THRESHOLD) (labels[p - 1] = label, (stack[top++] = p - 1))
      if (x < width - 1 && labels[p + 1] === 0 && mask[p + 1] >= SOLID_THRESHOLD) (labels[p + 1] = label, (stack[top++] = p + 1))
      if (p >= width && labels[p - width] === 0 && mask[p - width] >= SOLID_THRESHOLD) (labels[p - width] = label, (stack[top++] = p - width))
      if (p < total - width && labels[p + width] === 0 && mask[p + width] >= SOLID_THRESHOLD) (labels[p + width] = label, (stack[top++] = p + width))
    }
    areas.push(area)
  }

  let largest = 0
  for (let i = 1; i < areas.length; i++) if (areas[i] > largest) largest = areas[i]
  if (largest === 0) return null
  const keep = areas.map((area, label) => label > 0 && area >= largest * MIN_COMPONENT_RATIO)

  const core = new Uint8Array(total)
  for (let p = 0; p < total; p++) if (keep[labels[p]]) core[p] = 1
  const zone = dilate(core, width, height, Math.max(2, Math.round(Math.max(width, height) * EDGE_REACH_RATIO)))

  const data = new Uint8Array(total)
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let p = 0; p < total; p++) {
    if (!zone[p] || mask[p] <= threshold) continue
    data[p] = mask[p]
    const x = p % width
    const y = (p - x) / width
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  let coreArea = 0
  for (let p = 0; p < total; p++) coreArea += core[p]
  fillSmallHoles(data, width, height, stack, Math.floor(coreArea * MAX_HOLE_RATIO))

  const keptCount = keep.filter(Boolean).length
  return {
    data,
    bounds: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
    kept: keptCount,
    dropped: areas.length - 1 - keptCount,
  }
}
