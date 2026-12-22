/// <reference lib="webworker" />
// Worker: ejecuta RMBG-1.4 (ONNX cuantizado) con onnxruntime-web (WASM, un hilo) y devuelve la máscara alfa.
import * as ort from 'onnxruntime-web/wasm'
import { MODEL_PATH, MODEL_SIZE, ORT_PATH, type BgRequest, type BgResponse } from './bgRemoval.protocol'

let session: Promise<ort.InferenceSession> | null = null
let loadMs = 0

const post = (msg: BgResponse, transfer: Transferable[] = []) => self.postMessage(msg, { transfer })

async function download(url: string, onProgress: (loaded: number, total: number | null) => void): Promise<Uint8Array> {
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`No se pudo cargar el modelo (HTTP ${res.status})`)
  const header = Number(res.headers.get('content-length'))
  const total = Number.isFinite(header) && header > 0 ? header : null
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    onProgress(loaded, total)
  }
  const out = new Uint8Array(loaded)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

function getSession(baseUrl: string, id: number): Promise<ort.InferenceSession> {
  session ??= (async () => {
    const t0 = performance.now()
    ort.env.wasm.wasmPaths = `${baseUrl}${ORT_PATH}`
    ort.env.wasm.numThreads = 1 // GitHub Pages no envía COOP/COEP: sin SharedArrayBuffer no hay multihilo
    ort.env.wasm.proxy = false // ya estamos en un worker
    const bytes = await download(`${baseUrl}${MODEL_PATH}`, (loaded, total) =>
      post({ id, type: 'progress', progress: { stage: 'download', loaded, total } }),
    )
    post({ id, type: 'progress', progress: { stage: 'init' } })
    const s = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
    loadMs = performance.now() - t0
    return s
  })().catch((err) => {
    session = null // permite reintentar
    throw err
  })
  return session
}

/** Bitmap → tensor CHW normalizado como el preprocesador de RMBG-1.4: (x/255 - 0.5) / 1. */
function toTensor(bitmap: ImageBitmap): ort.Tensor {
  const canvas = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, MODEL_SIZE, MODEL_SIZE) // el preprocesador original también deforma a 1024x1024
  const { data } = ctx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE)
  const plane = MODEL_SIZE * MODEL_SIZE
  const out = new Float32Array(3 * plane)
  for (let i = 0; i < plane; i++) {
    out[i] = data[i * 4] / 255 - 0.5
    out[plane + i] = data[i * 4 + 1] / 255 - 0.5
    out[2 * plane + i] = data[i * 4 + 2] / 255 - 0.5
  }
  return new ort.Tensor('float32', out, [1, 3, MODEL_SIZE, MODEL_SIZE])
}

/** Salida del modelo (1024x1024, 0..1) → máscara uint8 al tamaño original, normalizada min-max. */
function toMask(output: Float32Array, width: number, height: number): Uint8Array {
  let min = Infinity
  let max = -Infinity
  for (const v of output) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const range = max - min || 1
  const small = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE)
  const sctx = small.getContext('2d')!
  const img = sctx.createImageData(MODEL_SIZE, MODEL_SIZE)
  for (let i = 0; i < output.length; i++) {
    const v = Math.round(((output[i] - min) / range) * 255)
    img.data[i * 4] = v
    img.data[i * 4 + 1] = v
    img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  sctx.putImageData(img, 0, 0)
  const big = new OffscreenCanvas(width, height)
  const bctx = big.getContext('2d', { willReadFrequently: true })!
  bctx.imageSmoothingQuality = 'high'
  bctx.drawImage(small, 0, 0, width, height)
  const { data } = bctx.getImageData(0, 0, width, height)
  const mask = new Uint8Array(width * height)
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4]
  return mask
}

self.onmessage = async (e: MessageEvent<BgRequest>) => {
  const { id, bitmap, baseUrl } = e.data
  try {
    const s = await getSession(baseUrl, id)
    post({ id, type: 'progress', progress: { stage: 'infer' } })
    const t0 = performance.now()
    const results = await s.run({ [s.inputNames[0]]: toTensor(bitmap) })
    const output = results[s.outputNames[0]].data as Float32Array
    const { width, height } = bitmap
    const mask = toMask(output, width, height)
    bitmap.close()
    post({ id, type: 'done', width, height, mask, ms: { load: loadMs, infer: performance.now() - t0 } }, [mask.buffer])
  } catch (err) {
    post({ id, type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
