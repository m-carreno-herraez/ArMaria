import { dominantColors, type ColorId } from '../domain/colors'
import { createCanvas, decodeImage } from '../image/resize'

/** Lado de la imagen sobre la que se cuentan colores: suficiente y barato en móviles. */
const SAMPLE_SIDE = 256

async function pixelsOf(blob: Blob): Promise<Uint8ClampedArray> {
  const bitmap = await decodeImage(blob)
  try {
    const { canvas, ctx } = createCanvas(SAMPLE_SIDE, SAMPLE_SIDE)
    void canvas
    ctx.drawImage(bitmap, 0, 0, SAMPLE_SIDE, SAMPLE_SIDE)
    return ctx.getImageData(0, 0, SAMPLE_SIDE, SAMPLE_SIDE).data
  } finally {
    bitmap.close()
  }
}

/** Colores principales (hasta 3) de la prenda de `base`, usando `mask` para ignorar el fondo. */
export async function detectGarmentColors(base: Blob, mask: Blob): Promise<ColorId[]> {
  const [rgba, maskRgba] = await Promise.all([pixelsOf(base), pixelsOf(mask)])
  const gray = new Uint8ClampedArray(SAMPLE_SIDE * SAMPLE_SIDE)
  for (let i = 0; i < gray.length; i++) gray[i] = maskRgba[i * 4]
  return dominantColors(rgba, gray)
}
