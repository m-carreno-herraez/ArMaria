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
/** Se descartan componentes con menos de esta fracción del área del mayor (motas, restos de fondo). */
export const MIN_COMPONENT_RATIO = 0.02

export interface CleanedMask {
  /** Copia de la máscara sin motas ni restos sueltos. */
  data: Uint8Array
  /** Rectángulo que contiene la prenda (todas sus partes). */
  bounds: Rect
  /** Componentes que se han conservado y descartado. */
  kept: number
  dropped: number
}

/**
 * Limpia la salida del modelo: agrupa los píxeles con máscara > `threshold` en componentes conexos
 * (4 vecinos) y descarta los que no tienen ningún píxel sólido o son diminutos frente al mayor.
 * Conserva varias partes grandes (p. ej. un par de zapatos) y los bordes suaves unidos a la prenda.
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
  const labels = new Int32Array(total) // 0 = sin etiquetar / fondo
  const stack = new Int32Array(total)
  const areas: number[] = [0]
  const peaks: number[] = [0]

  for (let start = 0; start < total; start++) {
    if (labels[start] !== 0 || mask[start] <= threshold) continue
    const label = areas.length
    let area = 0
    let peak = 0
    let top = 0
    stack[top++] = start
    labels[start] = label
    while (top > 0) {
      const p = stack[--top]
      area++
      if (mask[p] > peak) peak = mask[p]
      const x = p % width
      const neighbours = [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, p >= width ? p - width : -1, p < total - width ? p + width : -1]
      for (const q of neighbours) {
        if (q >= 0 && labels[q] === 0 && mask[q] > threshold) {
          labels[q] = label
          stack[top++] = q
        }
      }
    }
    areas.push(area)
    peaks.push(peak)
  }

  const largest = Math.max(0, ...areas.slice(1).filter((_, i) => peaks[i + 1] >= SOLID_THRESHOLD))
  if (largest === 0) return null
  const keep = areas.map((area, label) => label > 0 && peaks[label] >= SOLID_THRESHOLD && area >= largest * MIN_COMPONENT_RATIO)

  const data = new Uint8Array(total)
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let p = 0; p < total; p++) {
    if (!keep[labels[p]]) continue
    data[p] = mask[p]
    const x = p % width
    const y = (p - x) / width
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  const keptCount = keep.filter(Boolean).length
  return {
    data,
    bounds: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
    kept: keptCount,
    dropped: areas.length - 1 - keptCount,
  }
}
