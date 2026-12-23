import { useEffect, useState } from 'react'

/** Estado que se recuerda entre visitas (localStorage) o mientras la pestaña está abierta (sessionStorage). */
export function useStoredState<T>(key: string, initial: T, storage: 'local' | 'session' = 'session'): [T, (value: T) => void] {
  const area = () => (storage === 'local' ? window.localStorage : window.sessionStorage)
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = area().getItem(key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      area().setItem(key, JSON.stringify(value))
    } catch {
      // sin almacenamiento (modo privado lleno): se queda solo en memoria
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value])
  return [value, setValue]
}
