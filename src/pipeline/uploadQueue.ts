import type { ColorId } from '../domain/garment'
import { detectGarmentColors } from './detectColors'
import { processUpload, type ProcessedUpload, type ProgressFn } from './processUpload'

/**
 * Cola de fotos en proceso. Vive fuera de los componentes para que el procesado siga
 * aunque se cierre la hoja de "Añadir" o se cambie de pantalla.
 * Las fotos se procesan de una en una (el modelo de fondo es pesado para el móvil).
 */
export type UploadJob =
  | { id: string; status: 'processing'; progress: string; file: Blob }
  | { id: string; status: 'ready'; processed: ProcessedUpload; colors: ColorId[]; smooth: boolean }
  | { id: string; status: 'error'; message: string }

export interface QueueDeps {
  process: (file: Blob, onProgress: ProgressFn) => Promise<ProcessedUpload>
  detectColors: (base: Blob, mask: Blob) => Promise<ColorId[]>
}

const defaultDeps: QueueDeps = { process: (file, onProgress) => processUpload(file, onProgress), detectColors: detectGarmentColors }

let jobs: readonly UploadJob[] = []
let running: Promise<void> = Promise.resolve()
const listeners = new Set<() => void>()

function set(next: readonly UploadJob[]) {
  jobs = next
  listeners.forEach((l) => l())
}

function update(id: string, job: UploadJob) {
  set(jobs.map((j) => (j.id === id ? job : j)))
}

export function subscribeUploads(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Foto instantánea de la cola; cambia de referencia solo cuando cambia algo. */
export function getUploads(): readonly UploadJob[] {
  return jobs
}

async function run(id: string, file: Blob, smooth: boolean, deps: QueueDeps) {
  try {
    const processed = await deps.process(file, (progress) => update(id, { id, status: 'processing', progress, file }))
    let colors: ColorId[] = []
    if (processed.base && processed.mask) {
      update(id, { id, status: 'processing', progress: 'Detectando colores', file })
      colors = await deps.detectColors(processed.base, processed.mask).catch(() => [])
    }
    update(id, { id, status: 'ready', processed, colors, smooth })
  } catch (err) {
    update(id, { id, status: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}

/**
 * Añade la foto a la cola y vuelve enseguida; el trabajo sigue en segundo plano. Devuelve el id del trabajo.
 * `smooth` (alisar con el modelo generativo) se decide antes de empezar, al elegir la foto.
 */
export function enqueueUpload(file: Blob, options: { smooth: boolean }, deps: QueueDeps = defaultDeps): string {
  const id = crypto.randomUUID()
  set([...jobs, { id, status: 'processing', progress: 'En cola', file }])
  running = running.then(() => run(id, file, options.smooth, deps))
  return id
}

/** Quita un trabajo de la cola (al subir la prenda, descartarla o cerrar un error). */
export function dismissUpload(id: string): void {
  set(jobs.filter((j) => j.id !== id))
}

/** Solo para tests: vacía la cola. */
export function resetUploads(): void {
  running = Promise.resolve()
  set([])
}
