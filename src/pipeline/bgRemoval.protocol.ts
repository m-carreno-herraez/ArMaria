/** Mensajes entre el hilo principal y el worker de quitar fondo. */
export type BgProgress =
  | { stage: 'download'; loaded: number; total: number | null }
  | { stage: 'init' }
  | { stage: 'infer' }

export interface BgRequest {
  id: number
  bitmap: ImageBitmap
  baseUrl: string
}

export type BgResponse =
  | { id: number; type: 'progress'; progress: BgProgress }
  | { id: number; type: 'done'; width: number; height: number; mask: Uint8Array; ms: { load: number; infer: number } }
  | { id: number; type: 'error'; message: string }

export const MODEL_PATH = 'models/rmbg-1.4/model_quantized.onnx'
export const ORT_PATH = 'ort/'
/** RMBG-1.4 trabaja con entradas cuadradas de 1024 px. */
export const MODEL_SIZE = 1024
