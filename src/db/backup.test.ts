// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { freshDB, pngBlob } from '../test/db'
import { backupFileName, exportBackup, importBackup, readBackupManifest } from './backup'
import { addGarment, getImage, listGarments } from './garments'
import { getDB } from './schema'

const input = { category: 'shoes' as const, occasions: ['party' as const], seasons: ['winter' as const], color: '#112233' }

beforeEach(freshDB)

async function seed() {
  const a = await addGarment(input, { original: pngBlob('a-orig'), base: pngBlob('a-base'), mask: pngBlob('a-mask') })
  const b = await addGarment({ ...input, category: 'bag' }, { original: new Blob([new Uint8Array([0, 255, 1, 254])], { type: 'image/jpeg' }) })
  await (await getDB()).put('outfits', { id: 'o1', name: 'Cena', garmentIds: [a.id, b.id], createdAt: 5 })
  return { a, b }
}

describe('backup', () => {
  it('ida y vuelta: exportar, borrar todo e importar restaura prendas, imágenes (bytes y tipo) y outfits', async () => {
    const { a, b } = await seed()
    const file = await exportBackup()

    await freshDB()
    expect(await listGarments()).toEqual([])

    const result = await importBackup(file, 'merge')
    expect(result).toEqual({ garments: 2, outfits: 1, images: 4 })

    const garments = await listGarments()
    expect(garments.map((g) => g.id).sort()).toEqual([a.id, b.id].sort())
    expect(garments.find((g) => g.id === a.id)).toEqual(a)
    expect(await (await getImage(a.id, 'mask'))!.text()).toBe('fake-png:a-mask')
    const jpg = (await getImage(b.id, 'original'))!
    expect(jpg.type).toBe('image/jpeg')
    expect([...new Uint8Array(await jpg.arrayBuffer())]).toEqual([0, 255, 1, 254])
    expect(await (await getDB()).get('outfits', 'o1')).toEqual({ id: 'o1', name: 'Cena', garmentIds: [a.id, b.id], createdAt: 5 })
  })

  it('merge conserva lo existente; replace lo borra', async () => {
    await seed()
    const file = await exportBackup()
    await freshDB()
    const local = await addGarment(input, { original: pngBlob('local') })

    await importBackup(file, 'merge')
    expect((await listGarments()).some((g) => g.id === local.id)).toBe(true)
    expect(await listGarments()).toHaveLength(3)

    await importBackup(file, 'replace')
    expect((await listGarments()).some((g) => g.id === local.id)).toBe(false)
    expect(await listGarments()).toHaveLength(2)
    expect(await getImage(local.id, 'original')).toBeUndefined()
  })

  it('importar dos veces no duplica', async () => {
    await seed()
    const file = await exportBackup()
    await importBackup(file)
    await importBackup(file)
    expect(await listGarments()).toHaveLength(2)
  })

  it('rechaza archivos que no son copias', async () => {
    await expect(readBackupManifest(new Blob(['hola mundo, esto no es'] ))).rejects.toThrow(/No es una copia/)
    await expect(readBackupManifest(new Blob(['x']))).rejects.toThrow(/pequeño/)
  })

  it('rechaza copias truncadas o manipuladas sin escribir nada', async () => {
    await seed()
    const file = await exportBackup()
    await freshDB()

    const truncated = file.slice(0, file.size - 3)
    await expect(importBackup(truncated)).rejects.toThrow(/fuera de rango/)

    const { manifest } = await readBackupManifest(file)
    manifest.garments[0].color = 'javascript:alert(1)'
    const json = new TextEncoder().encode(JSON.stringify(manifest))
    const header = new Uint8Array(12)
    header.set(new TextEncoder().encode('ARMARIA'))
    header[7] = 1
    new DataView(header.buffer).setUint32(8, json.length, true)
    await expect(importBackup(new Blob([header, json]))).rejects.toThrow(/Color/)

    expect(await listGarments()).toEqual([])
  })

  it('nombre de archivo con fecha', () => {
    expect(backupFileName(new Date(2026, 0, 5, 9, 7))).toBe('armaria-20260105-0907.armaria')
  })
})
