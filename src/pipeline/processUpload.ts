import { resizeImage } from '../image/resize'

/** Lado largo máximo de la foto original guardada (evita llenar el almacenamiento del móvil). */
export const ORIGINAL_MAX_SIDE = 2048

export interface ProcessedUpload {
  original: Blob
  /** Pasos 4a+4b (fase 3). */
  base?: Blob
  /** Máscara de la prenda del paso 4a (fase 3). */
  mask?: Blob
}

export type ProgressFn = (step: string) => void

/**
 * Pipeline local al subir una prenda. Fase 2: solo normaliza la foto original.
 * Las fases siguientes añaden quitar fondo (4a) y recorte/centrado/fondo liso (4b).
 */
export async function processUpload(file: Blob, onProgress: ProgressFn = () => {}): Promise<ProcessedUpload> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen')
  onProgress('Preparando foto')
  const original = await resizeImage(file, { maxSide: ORIGINAL_MAX_SIDE, type: 'image/jpeg', quality: 0.9 })
  return { original }
}
