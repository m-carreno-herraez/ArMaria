import { useLayoutEffect, useRef } from 'react'

export const EASE_OUT = 'cubic-bezier(0.2, 0.75, 0, 1)'

export const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Sin Web Animations (jsdom, navegadores viejos) o con movimiento reducido, se salta la animación. */
const canAnimate = () => !prefersReducedMotion() && typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function'

/**
 * Copia de `el` que viaja hasta `target` encogiéndose (p. ej. un outfit hacia la pestaña Guardados).
 * `done` se llama siempre, haya animación o no.
 */
export function flyTo(el: Element | null, target: Element | null, done: () => void = () => {}): void {
  if (!el || !target || !canAnimate()) return done()
  const a = el.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  const fly = el.cloneNode(true) as HTMLElement
  fly.classList.add('flyer')
  fly.setAttribute('aria-hidden', 'true')
  Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: '0' })
  document.body.append(fly)
  const scale = Math.min(b.height / a.height, 0.12)
  const tx = b.left + b.width / 2 - a.left - (a.width * scale) / 2
  const ty = b.top + b.height / 2 - a.top - (a.height * scale) / 2
  const anim = fly.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${tx * 0.35}px, ${ty * 0.15 - 30}px) scale(0.6)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${tx}px, ${ty}px) scale(${scale})`, opacity: 0.4 },
    ],
    { duration: 820, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
  )
  anim.onfinish = anim.oncancel = () => {
    fly.remove()
    done()
  }
}

/** Una miniatura salta desde su sitio hasta el hueco del tablero. */
export function flyInto(from: Element | null, to: Element | null, done: () => void): void {
  if (!from || !to || !canAnimate()) return done()
  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  const fly = from.cloneNode(true) as HTMLElement
  fly.classList.add('flyer')
  fly.setAttribute('aria-hidden', 'true')
  Object.assign(fly.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, margin: '0' })
  document.body.append(fly)
  const s = Math.min(b.width / a.width, b.height / a.height)
  const tx = b.left + (b.width - a.width * s) / 2 - a.left
  const ty = b.top + (b.height - a.height * s) / 2 - a.top
  const anim = fly.animate(
    [
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${tx * 0.5}px, ${ty * 0.5 - 40}px) scale(${(1 + s) / 2 + 0.1})`, offset: 0.5 },
      { transform: `translate(${tx}px, ${ty}px) scale(${s})` },
    ],
    { duration: 560, easing: 'cubic-bezier(0.45, 0, 0.15, 1)' },
  )
  anim.onfinish = anim.oncancel = () => {
    fly.remove()
    done()
  }
}

/** Pequeño salto para señalar que algo ha llegado (la pestaña Guardados tras guardar). */
export function bump(el: Element | null): void {
  if (!el || !canAnimate()) return
  el.animate([{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.06)' }, { transform: 'none' }], { duration: 600, easing: EASE_OUT })
}

/**
 * Recolocación animada (FLIP) de los hijos con `data-flip` de una lista: llama a `capture()` justo antes de cambiar
 * lo que se muestra y, tras pintar, cada elemento que sigue ahí se desliza desde donde estaba.
 */
export function useFlip<T extends HTMLElement>(deps: unknown[]) {
  const ref = useRef<T>(null)
  const before = useRef<Map<string, DOMRect> | null>(null)
  const capture = () => {
    if (!ref.current || !canAnimate()) return
    before.current = new Map([...ref.current.querySelectorAll<HTMLElement>('[data-flip]')].map((el) => [el.dataset.flip!, el.getBoundingClientRect()]))
  }
  useLayoutEffect(() => {
    const old = before.current
    before.current = null
    if (!old || !ref.current) return
    for (const el of ref.current.querySelectorAll<HTMLElement>('[data-flip]')) {
      const was = old.get(el.dataset.flip!)
      if (!was) continue
      const now = el.getBoundingClientRect()
      const dx = was.left - now.left
      const dy = was.top - now.top
      const sx = was.width / now.width
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01) continue
      el.animate([{ transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${sx})` }, { transformOrigin: 'top left', transform: 'none' }], { duration: 560, easing: EASE_OUT })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return { ref, capture }
}
