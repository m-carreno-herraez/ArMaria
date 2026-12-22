/** Tamaño que cabe en `maxSide` manteniendo proporción (nunca amplía). */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) throw new Error('Dimensiones no válidas')
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Decodifica respetando la orientación EXIF (fotos de móvil en vertical). */
export function decodeImage(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(blob, { imageOrientation: 'from-image' })
}

type Canvas2D = { canvas: HTMLCanvasElement | OffscreenCanvas; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D }

export function createCanvas(width: number, height: number): Canvas2D {
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')
    if (ctx) return { canvas, ctx }
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  return { canvas, ctx }
}

export function canvasToBlob(canvas: HTMLCanvasElement | OffscreenCanvas, type: string, quality?: number): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type, quality })
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo codificar la imagen'))), type, quality),
  )
}

export interface ResizeOptions {
  maxSide: number
  type?: 'image/jpeg' | 'image/png' | 'image/webp'
  quality?: number
}

/** Reduce una imagen a `maxSide` de lado largo y la recodifica. */
export async function resizeImage(blob: Blob, { maxSide, type = 'image/jpeg', quality = 0.9 }: ResizeOptions): Promise<Blob> {
  const bitmap = await decodeImage(blob)
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide)
    const { canvas, ctx } = createCanvas(width, height)
    ctx.imageSmoothingQuality = 'high'
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#ffffff' // JPEG no tiene transparencia
      ctx.fillRect(0, 0, width, height)
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    return await canvasToBlob(canvas, type, quality)
  } finally {
    bitmap.close()
  }
}
