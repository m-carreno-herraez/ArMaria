import { useState } from 'react'
import { backupFileName, exportBackup, importBackup, type ImportMode } from '../../db/backup'
import { getStorageInfo } from '../../db/storage'
import { useLiveQuery } from '../../ui/hooks'

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`

export function BackupSection() {
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<ImportMode>('merge')
  const storage = useLiveQuery(getStorageInfo, [])

  async function onExport() {
    setBusy(true)
    setMessage(null)
    try {
      const blob = await exportBackup()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = backupFileName()
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setMessage(`Copia exportada (${mb(blob.size)})`)
    } catch (err) {
      setMessage(`Error al exportar: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setBusy(false)
    }
  }

  async function onImport(file: File | undefined) {
    if (!file) return
    if (mode === 'replace' && !window.confirm('Se borrará todo el armario actual antes de importar. ¿Continuar?')) return
    setBusy(true)
    setMessage(null)
    try {
      const r = await importBackup(file, mode)
      setMessage(`Importado: ${r.garments} prendas, ${r.images} imágenes, ${r.outfits} outfits`)
    } catch (err) {
      setMessage(`Error al importar: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="settings">
      <h2>Copia de seguridad</h2>
      <p>
        <button type="button" className="btn btn--block label" onClick={onExport} disabled={busy}>
          Exportar copia
        </button>
      </p>
      <fieldset>
        <legend className="label">Importar copia</legend>
        <label>
          <input type="radio" name="mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
          Combinar con lo actual
        </label>{' '}
        <label>
          <input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
          Reemplazar todo
        </label>
        <p>
          <label>
            Archivo <input type="file" accept=".armaria,application/octet-stream" disabled={busy} onChange={(e) => {
              void onImport(e.target.files?.[0])
              e.target.value = ''
            }} />
          </label>
        </p>
      </fieldset>
      {message && <p role="status">{message}</p>}
      {storage.status === 'ok' && storage.value && (
        <p>
          Almacenamiento: {mb(storage.value.usage)} de {mb(storage.value.quota)} ·{' '}
          {storage.value.persisted ? 'persistente' : 'no persistente (el navegador podría borrarlo si falta espacio)'}
        </p>
      )}
    </section>
  )
}
