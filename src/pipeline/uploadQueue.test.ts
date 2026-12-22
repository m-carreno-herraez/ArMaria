import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProcessedUpload } from './processUpload'
import { dismissUpload, enqueueUpload, getUploads, resetUploads, subscribeUploads, type QueueDeps } from './uploadQueue'

const file = new Blob(['x'], { type: 'image/jpeg' })
const processed = (): ProcessedUpload => ({ original: new Blob(['o']), base: new Blob(['b']), mask: new Blob(['m']) })

function deferred<T>() {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}
const settle = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => resetUploads())

describe('uploadQueue', () => {
  it('vuelve enseguida con el trabajo "procesando" y pasa a "lista" con los colores', async () => {
    const gate = deferred<ProcessedUpload>()
    const deps: QueueDeps = { process: vi.fn(() => gate.promise), detectColors: vi.fn(async () => ['red' as const]) }
    const id = enqueueUpload(file, { smooth: false }, deps)
    expect(getUploads()).toEqual([{ id, status: 'processing', progress: 'En cola', file }])

    const p = processed()
    gate.resolve(p)
    await settle()
    expect(getUploads()).toEqual([{ id, status: 'ready', processed: p, colors: ['red'], smooth: false }])
    expect(deps.detectColors).toHaveBeenCalledWith(p.base, p.mask)
  })

  it('lleva hasta la revisión si hay que alisar o no', async () => {
    const deps: QueueDeps = { process: vi.fn(async () => processed()), detectColors: vi.fn(async () => []) }
    enqueueUpload(file, { smooth: true }, deps)
    enqueueUpload(file, { smooth: false }, deps)
    await settle()
    await settle()
    expect(getUploads().map((j) => j.status === 'ready' && j.smooth)).toEqual([true, false])
  })

  it('guarda el progreso que informa el procesado', async () => {
    const gate = deferred<ProcessedUpload>()
    const deps: QueueDeps = {
      process: vi.fn((_f, onProgress) => (onProgress('Quitando el fondo'), gate.promise)),
      detectColors: vi.fn(async () => []),
    }
    const id = enqueueUpload(file, { smooth: false }, deps)
    await settle()
    expect(getUploads()[0]).toEqual({ id, status: 'processing', progress: 'Quitando el fondo', file })
    gate.resolve(processed())
    await settle()
  })

  it('procesa las fotos de una en una, por orden', async () => {
    const first = deferred<ProcessedUpload>()
    const order: string[] = []
    const deps: QueueDeps = {
      process: vi.fn(async (f: Blob) => {
        const name = await f.text()
        order.push(`start ${name}`)
        if (name === 'a') await first.promise
        order.push(`end ${name}`)
        return processed()
      }),
      detectColors: vi.fn(async () => []),
    }
    enqueueUpload(new Blob(['a']), { smooth: false }, deps)
    enqueueUpload(new Blob(['b']), { smooth: false }, deps)
    await settle()
    expect(order).toEqual(['start a'])
    first.resolve(processed())
    await settle()
    await settle()
    expect(order).toEqual(['start a', 'end a', 'start b', 'end b'])
    expect(getUploads().map((j) => j.status)).toEqual(['ready', 'ready'])
  })

  it('si falla el procesado deja un error y no bloquea la siguiente foto', async () => {
    const deps: QueueDeps = {
      process: vi.fn().mockRejectedValueOnce(new Error('El archivo no es una imagen')).mockResolvedValueOnce(processed()),
      detectColors: vi.fn(async () => []),
    }
    const bad = enqueueUpload(file, { smooth: false }, deps)
    const good = enqueueUpload(file, { smooth: false }, deps)
    await settle()
    await settle()
    expect(getUploads().find((j) => j.id === bad)).toMatchObject({ status: 'error', message: 'El archivo no es una imagen' })
    expect(getUploads().find((j) => j.id === good)?.status).toBe('ready')
  })

  it('si falla la detección de colores, la foto queda lista sin colores', async () => {
    const deps: QueueDeps = { process: vi.fn(async () => processed()), detectColors: vi.fn(async () => Promise.reject(new Error('x'))) }
    enqueueUpload(file, { smooth: false }, deps)
    await settle()
    expect(getUploads()[0]).toMatchObject({ status: 'ready', colors: [] })
  })

  it('sin fondo quitado no detecta colores', async () => {
    const deps: QueueDeps = { process: vi.fn(async () => ({ original: new Blob(['o']), warning: 'sin modelo' })), detectColors: vi.fn() }
    enqueueUpload(file, { smooth: false }, deps)
    await settle()
    expect(deps.detectColors).not.toHaveBeenCalled()
    expect(getUploads()[0]).toMatchObject({ status: 'ready', colors: [] })
  })

  it('avisa a los suscriptores y permite descartar un trabajo', async () => {
    const deps: QueueDeps = { process: vi.fn(async () => processed()), detectColors: vi.fn(async () => []) }
    const listener = vi.fn()
    const off = subscribeUploads(listener)
    const id = enqueueUpload(file, { smooth: false }, deps)
    await settle()
    expect(listener).toHaveBeenCalled()
    dismissUpload(id)
    expect(getUploads()).toEqual([])
    off()
    listener.mockClear()
    enqueueUpload(file, { smooth: false }, deps)
    expect(listener).not.toHaveBeenCalled()
  })
})
