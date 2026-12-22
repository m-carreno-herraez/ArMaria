import type { Plugin } from 'vite'

/**
 * Content-Security-Policy de la app.
 * - Sin scripts de terceros: script-src solo 'self'.
 * - connect-src: mismo origen + Spaces de Hugging Face (*.hf.space) + huggingface.co.
 *   'self' es necesario para que la propia app pueda leer sus assets (p. ej. modelos locales).
 */
export const CSP_DIRECTIVES: Record<string, string[]> = {
  'default-src': ["'self'"],
  // 'wasm-unsafe-eval' solo permite compilar WebAssembly (onnxruntime-web); no habilita eval() de JS.
  'script-src': ["'self'", "'wasm-unsafe-eval'"],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'blob:', 'data:'],
  'connect-src': ["'self'", 'https://*.hf.space', 'https://huggingface.co'],
  'worker-src': ["'self'", 'blob:'],
  'manifest-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'none'"],
}

export function buildCsp(directives = CSP_DIRECTIVES): string {
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ')
}

/** Inyecta la CSP como <meta> solo en build (en dev rompería el HMR de Vite). */
export function cspPlugin(): Plugin {
  return {
    name: 'armaria-csp',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp() },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}
