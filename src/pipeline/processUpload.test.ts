import { describe, expect, it, vi } from 'vitest'
import * as resize from '../image/resize'
import { NoGarmentError } from './compose'
import { describeProgress, processUpload, type PipelineDeps } from './processUpload'

vi.spyOn(resize, 'resizeImage').mockImplementation(async (b) => new Blob(['orig:', b], { type: 'image/jpeg' }))

const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
const mask = { width: 2, height: 2, data: new Uint8Array(4), ms: { load: 0, infer: 0 } }
const composed = { base: new Blob(['base']), mask: new Blob(['mask']) }

describe('processUpload', () => {
  it('devuelve original, base y máscara y avisa de cada paso', async () => {
    const deps: PipelineDeps = { removeBackground: vi.fn(async (_i, on) => (on?.({ stage: 'infer' }), mask)), composeBase: vi.fn(async () => composed) }
    const steps: string[] = []
    const out = await processUpload(file, (s) => steps.push(s), deps)
    expect(out.base).toBe(composed.base)
    expect(out.mask).toBe(composed.mask)
    expect(out.warning).toBeUndefined()
    expect(steps).toEqual(['Preparando la foto', 'Quitando el fondo', 'Recortando y centrando'])
    expect(deps.composeBase).toHaveBeenCalledWith(out.original, mask)
  })

  it('si quitar el fondo falla, conserva la original y devuelve un aviso (no lanza)', async () => {
    const deps: PipelineDeps = { removeBackground: vi.fn(async () => Promise.reject(new Error('modelo no disponible'))), composeBase: vi.fn() }
    const out = await processUpload(file, undefined, deps)
    expect(out.original).toBeInstanceOf(Blob)
    expect(out.base).toBeUndefined()
    expect(out.warning).toBe('modelo no disponible')
    expect(deps.composeBase).not.toHaveBeenCalled()
  })

  it('si no hay prenda en la foto, avisa igual', async () => {
    const deps: PipelineDeps = { removeBackground: vi.fn(async () => mask), composeBase: vi.fn(async () => Promise.reject(new NoGarmentError())) }
    const out = await processUpload(file, undefined, deps)
    expect(out.warning).toMatch(/ninguna prenda/)
    expect(out.base).toBeUndefined()
  })

  it('rechaza archivos que no son imágenes', async () => {
    await expect(processUpload(new File(['x'], 'a.txt', { type: 'text/plain' }))).rejects.toThrow(/no es una imagen/)
  })
})

describe('describeProgress', () => {
  it('describe la descarga con y sin tamaño total', () => {
    expect(describeProgress({ stage: 'download', loaded: 22 * 1024 * 1024, total: 44 * 1024 * 1024 })).toMatch(/22 de 44 MB/)
    expect(describeProgress({ stage: 'download', loaded: 5 * 1024 * 1024, total: null })).toMatch(/5 MB/)
  })
})
