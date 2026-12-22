import { resizeImage } from '../image/resize'
import { removeBackground, type BgProgress, type RemoveBackgroundFn } from './bgRemoval'
import { composeBase, type ComposedBase } from './compose'

/** Lado largo máximo de la foto original guardada (evita llenar el almacenamiento del móvil). */
export const ORIGINAL_MAX_SIDE = 2048

export interface ProcessedUpload {
  original: Blob
  /** Pasos 4a+4b: sin fondo, recortada, centrada y sobre fondo liso. */
  base?: Blob
  /** Máscara de la prenda del paso 4a, con la misma colocación que `base`. */
  mask?: Blob
  /** Si el paso de quitar el fondo falló, el motivo. La foto original siempre se conserva. */
  warning?: string
}

export type ProgressFn = (step: string) => void

export interface PipelineDeps {
  removeBackground: RemoveBackgroundFn
  composeBase: (original: Blob, mask: Awaited<ReturnType<RemoveBackgroundFn>>) => Promise<ComposedBase>
}

const defaultDeps: PipelineDeps = { removeBackground, composeBase }

const mb = (bytes: number) => (bytes / 1024 / 1024).toFixed(0)

export function describeProgress(p: BgProgress): string {
  switch (p.stage) {
    case 'download':
      return p.total
        ? `Descargando el modelo (solo la primera vez): ${mb(p.loaded)} de ${mb(p.total)} MB`
        : `Descargando el modelo (solo la primera vez): ${mb(p.loaded)} MB`
    case 'init':
      return 'Preparando el modelo'
    case 'infer':
      return 'Quitando el fondo'
  }
}

/**
 * Pasos 4a+4b sobre una foto ya reducida. Nunca lanza por fallos del modelo o de la foto:
 * devuelve un `warning` con el motivo y sin base ni máscara.
 */
export async function buildBase(
  original: Blob,
  onProgress: ProgressFn = () => {},
  deps: PipelineDeps = defaultDeps,
): Promise<Pick<ProcessedUpload, 'base' | 'mask' | 'warning'>> {
  try {
    const mask = await deps.removeBackground(original, (p) => onProgress(describeProgress(p)))
    onProgress('Recortando y centrando')
    const { base, mask: maskBlob } = await deps.composeBase(original, mask)
    return { base, mask: maskBlob }
  } catch (err) {
    return { warning: err instanceof Error ? err.message : String(err) }
  }
}

/**
 * Pipeline local al subir una prenda:
 *  original (reducida) → 4a quitar fondo → 4b recortar, centrar y fondo liso.
 * La foto original siempre se conserva. La mejora generativa (4c) va aparte y en segundo plano (fase 4).
 */
export async function processUpload(file: Blob, onProgress: ProgressFn = () => {}, deps: PipelineDeps = defaultDeps): Promise<ProcessedUpload> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen')
  onProgress('Preparando la foto')
  const original = await resizeImage(file, { maxSide: ORIGINAL_MAX_SIDE, type: 'image/jpeg', quality: 0.9 })
  return { original, ...(await buildBase(original, onProgress, deps)) }
}
