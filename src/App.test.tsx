import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App'

afterEach(() => {
  window.location.hash = ''
})

describe('App', () => {
  it('muestra la navegación con los tres módulos y ajustes', () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    for (const label of ['Armario', 'Construye tu outfit', 'Outfits guardados', 'Ajustes']) {
      expect(nav).toHaveTextContent(label)
    }
  })

  it('abre Armario por defecto y cambia de módulo con el hash', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Armario')
    await act(async () => {
      window.location.hash = '#/guardados'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Outfits guardados')
  })
})
