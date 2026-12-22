/** Aviso de cambios en los datos para que la UI se refresque (p. ej. tras un paso en segundo plano). */
const target = new EventTarget()
const EVENT = 'armaria:data-changed'

export function notifyDataChanged(): void {
  target.dispatchEvent(new Event(EVENT))
}

export function onDataChanged(listener: () => void): () => void {
  target.addEventListener(EVENT, listener)
  return () => target.removeEventListener(EVENT, listener)
}
