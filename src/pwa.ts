import { registerSW } from 'virtual:pwa-register'

/** Registra el service worker (solo en build; en dev el plugin no lo genera). */
export function setupPwa() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  registerSW({ immediate: true })
}
