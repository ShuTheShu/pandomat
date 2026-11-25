import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App shell', () => {
  it('renders the German start page with navigation, landmarks and planned areas', () => {
    window.location.hash = ''
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Panda Garden' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(within(nav).getByRole('link', { name: 'Start' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Sandbox' })).toHaveAttribute('href', '#/sandbox/table')
    expect(screen.getByRole('link', { name: 'Sandbox öffnen' })).toHaveAttribute('href', '#/sandbox/table')
    const areas = screen.getByRole('region', { name: 'Geplante Bereiche' })
    expect(
      within(areas)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Projekte', 'Einstellungen und Hilfe'])
    expect(within(nav).getByRole('link', { name: 'Lernen' })).toHaveAttribute('href', '#/learn')
    expect(within(nav).getByRole('link', { name: 'Level erstellen' })).toHaveAttribute('href', '#/create')
    expect(screen.getByRole('link', { name: 'Lernpfad öffnen' })).toHaveAttribute('href', '#/learn')
    expect(document.title).toBe('Panda Garden')
  })
})
