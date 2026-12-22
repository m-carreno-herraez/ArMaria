import { decodeImage } from '../image/resize'
import type { BgProgress, BgRequest, BgResponse } from './bgRemoval.protocol'

export type { BgProgress } from './bgRemoval.protocol'

export interface Mask {
  width: number
  height: number
  /** Opacidad de la prenda por píxel (0-255), del tamaño de la imagen de entrada. */
  data: Uint8Array
  /** Tiempos en ms: carga del modelo (0 si ya estaba cargado) e inferencia. */
  ms: { load: number; infer: number }
}

export type RemoveBackgroundFn = (image: Blob, onProgress?: (p: BgProgress) => void) => Promise<Mask>

let nextId = 1

/**
 * Quita el fondo con RMBG-1.4 en un Web Worker. El worker se crea para cada llamada y se
 * destruye al terminar, para liberar los ~200 MB del modelo en móviles con poca memoria
 * (el modelo se vuelve a leer de la caché del service worker, no de la red).
 */
export const removeBackground: RemoveBackgroundFn = async (image, onProgress) => {
  const bitmap = await decodeImage(image)
  const worker = new Worker(new URL('./bgRemoval.worker.ts', import.meta.url), { type: 'module' })
  const id = nextId++
  try {
    return await new Promise<Mask>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<BgResponse>) => {
        const msg = e.data
        if (msg.id !== id) return
        if (msg.type === 'progress') onProgress?.(msg.progress)
        else if (msg.type === 'done') resolve({ width: msg.width, height: msg.height, data: msg.mask, ms: msg.ms })
        else reject(new Error(msg.message))
      }
      worker.onerror = (e) => reject(new Error(e.message || 'Error en el worker de quitar fondo'))
      const request: BgRequest = { id, bitmap, baseUrl: import.meta.env.BASE_URL }
      worker.postMessage(request, [bitmap])
    })
  } finally {
    worker.terminate()
  }
}
