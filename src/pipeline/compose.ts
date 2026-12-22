import { canvasToBlob, createCanvas, decodeImage } from '../image/resize'
import { BASE_BACKGROUND, BASE_SIZE, cleanMask, layoutCentered } from './geometry'
import type { Mask } from './bgRemoval'

export class NoGarmentError extends Error {
  constructor() {
    super('No se ha detectado ninguna prenda en la foto')
  }
}

export interface ComposedBase {
  /** Prenda recortada, centrada y sobre fondo liso (JPEG, cuadrada). */
  base: Blob
  /** Máscara de la prenda con la misma colocación que `base` (PNG en gris: blanco = prenda). */
  mask: Blob
}

/**
 * Paso 4b: aplica la máscara, recorta a la prenda, la centra en un cuadrado y la pone sobre fondo liso.
 * La máscara de salida usa exactamente la misma transformación, para poder comparar colores en la fase 4.
 */
export async function composeBase(original: Blob, mask: Mask, size = BASE_SIZE): Promise<ComposedBase> {
  const cleaned = cleanMask(mask.data, mask.width, mask.height)
  if (!cleaned) throw new NoGarmentError()
  const { bounds, data: alpha } = cleaned

  const bitmap = await decodeImage(original)
  try {
    if (bitmap.width !== mask.width || bitmap.height !== mask.height) {
      throw new Error('La máscara no coincide con la imagen')
    }
    const { width, height } = mask

    // Foto con la máscara como canal alfa, y máscara como imagen en gris (mismo tamaño).
    const cut = createCanvas(width, height)
    cut.ctx.drawImage(bitmap, 0, 0)
    const pixels = cut.ctx.getImageData(0, 0, width, height)
    const gray = new ImageData(width, height)
    for (let i = 0; i < alpha.length; i++) {
      const a = alpha[i]
      pixels.data[i * 4 + 3] = a
      gray.data[i * 4] = gray.data[i * 4 + 1] = gray.data[i * 4 + 2] = a
      gray.data[i * 4 + 3] = 255
    }
    cut.ctx.putImageData(pixels, 0, 0)
    const grayCanvas = createCanvas(width, height)
    grayCanvas.ctx.putImageData(gray, 0, 0)

    const { source, dest } = layoutCentered(bounds, size)
    const draw = (target: ReturnType<typeof createCanvas>, from: typeof cut, fill: string) => {
      target.ctx.fillStyle = fill
      target.ctx.fillRect(0, 0, size, size)
      target.ctx.imageSmoothingQuality = 'high'
      target.ctx.drawImage(from.canvas, source.x, source.y, source.width, source.height, dest.x, dest.y, dest.width, dest.height)
    }
    const baseCanvas = createCanvas(size, size)
    draw(baseCanvas, cut, BASE_BACKGROUND)
    const maskCanvas = createCanvas(size, size)
    draw(maskCanvas, grayCanvas, '#000000')

    const [base, maskBlob] = await Promise.all([
      canvasToBlob(baseCanvas.canvas, 'image/jpeg', 0.92),
      canvasToBlob(maskCanvas.canvas, 'image/png'),
    ])
    return { base, mask: maskBlob }
  } finally {
    bitmap.close()
  }
}
