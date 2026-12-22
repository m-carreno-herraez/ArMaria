import { useEffect, useState, useSyncExternalStore } from 'react'
import { onDataChanged } from '../db/events'
import { getUploads, subscribeUploads, type UploadJob } from '../pipeline/uploadQueue'

/** Fotos que se están procesando, listas para revisar o con error. */
export function useUploads(): readonly UploadJob[] {
  return useSyncExternalStore(subscribeUploads, getUploads)
}

/** URL temporal para mostrar un Blob en <img>; se libera al desmontar o cambiar. */
export function useObjectUrl(blob: Blob | undefined | null): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export type AsyncState<T> = { status: 'loading' } | { status: 'ok'; value: T } | { status: 'error'; error: Error }

/** Carga asíncrona que se repite cuando cambian `deps` o los datos de IndexedDB. */
export function useLiveQuery<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' })
  const [version, setVersion] = useState(0)
  useEffect(() => onDataChanged(() => setVersion((v) => v + 1)), [])
  useEffect(() => {
    let cancelled = false
    load().then(
      (value) => !cancelled && setState({ status: 'ok', value }),
      (error) => !cancelled && setState({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) }),
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version])
  return state
}
