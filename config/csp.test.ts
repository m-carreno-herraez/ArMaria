import { describe, expect, it } from 'vitest'
import { buildCsp, CSP_DIRECTIVES } from './csp'

describe('CSP', () => {
  it('connect-src solo permite el propio origen, *.hf.space y huggingface.co', () => {
    expect(CSP_DIRECTIVES['connect-src']).toEqual(["'self'", 'https://*.hf.space', 'https://huggingface.co'])
  })

  it('no permite scripts de terceros ni inline/eval; solo WebAssembly', () => {
    expect(CSP_DIRECTIVES['script-src']).toEqual(["'self'", "'wasm-unsafe-eval'"])
    expect(buildCsp()).not.toMatch(/unsafe-inline|'unsafe-eval'/)
  })

  it('no contiene comodines abiertos', () => {
    const csp = buildCsp()
    expect(csp).not.toMatch(/(^|\s)\*(\s|;|$)/)
    expect(csp).not.toMatch(/https:(\s|;|$)/)
  })

  it('serializa las directivas separadas por "; "', () => {
    expect(buildCsp({ a: ['1', '2'], b: ['3'] })).toBe('a 1 2; b 3')
  })
})
