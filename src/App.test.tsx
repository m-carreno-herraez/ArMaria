import { act, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App'

afterEach(() => {
  window.location.hash = ''
})

describe('App', () => {
  it('el menú inferior tiene los tres módulos y Ajustes va en la barra superior', () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    const links = within(nav).getAllByRole('link').map((a) => a.textContent)
    expect(links).toEqual(['Armario', 'Construye tu outfit', 'Outfits guardados'])
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Ajustes' })).toBeInTheDocument()
  })

  it('abre Armario por defecto, marca el módulo activo y cambia con el hash', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(within(nav).getByRole('link', { name: 'Armario' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Añadir prenda' })).toBeInTheDocument()
    await act(async () => {
      window.location.hash = '#/guardados'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Outfits guardados')
    expect(within(nav).getByRole('link', { name: 'Outfits guardados' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Armario' })).not.toHaveAttribute('aria-current')
  })
})
