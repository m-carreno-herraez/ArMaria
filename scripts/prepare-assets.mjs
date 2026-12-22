// Prepara los activos de ML que se sirven desde el propio sitio (la CSP no permite CDNs):
//  1) copia el runtime WASM de onnxruntime-web a public/ort/
//  2) descarga RMBG-1.4 (ONNX cuantizado) a public/models/rmbg-1.4/ con revisión y SHA-256 fijados
// Ambas carpetas están en .gitignore: se regeneran en `npm run dev`, `npm run build` y en CI.
import { createHash } from 'node:crypto'
import { copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']
const MODEL = {
  url: 'https://huggingface.co/briaai/RMBG-1.4/resolve/da1d078376e6691105a5530a374a010627fc60b5/onnx/model_quantized.onnx',
  sha256: 'a6648479275dfd0ede0f3a8abc20aa5c437b394681b05e5af6d268250aaf40f3',
  size: 44403226,
  dest: 'public/models/rmbg-1.4/model_quantized.onnx',
}

function copyOrt() {
  mkdirSync('public/ort', { recursive: true })
  for (const f of ORT_FILES) {
    const src = `node_modules/onnxruntime-web/dist/${f}`
    if (!existsSync(src)) throw new Error(`Falta ${src}: ejecuta npm install`)
    copyFileSync(src, `public/ort/${f}`)
  }
  console.log(`ort: ${ORT_FILES.length} archivos copiados a public/ort/`)
}

async function sha256(path) {
  const hash = createHash('sha256')
  await pipeline(createReadStream(path), hash)
  return hash.digest('hex')
}

async function fetchModel() {
  if (existsSync(MODEL.dest) && statSync(MODEL.dest).size === MODEL.size && (await sha256(MODEL.dest)) === MODEL.sha256) {
    console.log('modelo: ya descargado y verificado')
    return
  }
  mkdirSync(MODEL.dest.replace(/\/[^/]+$/, ''), { recursive: true })
  const tmp = `${MODEL.dest}.part`
  console.log(`modelo: descargando ${(MODEL.size / 1e6).toFixed(0)} MB…`)
  const res = await fetch(MODEL.url, { redirect: 'follow' })
  if (!res.ok || !res.body) throw new Error(`Descarga fallida: HTTP ${res.status}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(tmp))
  const got = await sha256(tmp)
  if (got !== MODEL.sha256) {
    rmSync(tmp, { force: true })
    throw new Error(`SHA-256 del modelo no coincide (esperado ${MODEL.sha256}, obtenido ${got})`)
  }
  renameSync(tmp, MODEL.dest)
  console.log('modelo: descargado y verificado')
}

copyOrt()
await fetchModel()
