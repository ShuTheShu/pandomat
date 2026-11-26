import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App shell', () => {
  it('renders the German start page with navigation, landmarks and all areas', () => {
    window.location.hash = ''
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Panda Garden' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(within(nav).getByRole('link', { name: 'Start' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Sandbox' })).toHaveAttribute('href', '#/sandbox/table')
    expect(screen.getByRole('link', { name: 'Sandbox öffnen' })).toHaveAttribute('href', '#/sandbox/table')
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual([
      'Start',
      'Lernen',
      'Lernbuch',
      'Sandbox',
      'Level erstellen',
      'Projekte',
      'Einstellungen und Hilfe',
    ])
    expect(within(nav).getByRole('link', { name: 'Projekte' })).toHaveAttribute('href', '#/projects')
    expect(within(nav).getByRole('link', { name: 'Einstellungen und Hilfe' })).toHaveAttribute(
      'href',
      '#/settings',
    )
    expect(within(nav).getByRole('link', { name: 'Lernen' })).toHaveAttribute('href', '#/learn')
    expect(within(nav).getByRole('link', { name: 'Level erstellen' })).toHaveAttribute('href', '#/create')
    expect(within(nav).getByRole('link', { name: 'Lernbuch' })).toHaveAttribute('href', '#/book')
    expect(screen.getByRole('link', { name: 'Lernpfad öffnen' })).toHaveAttribute('href', '#/learn')
    expect(document.title).toBe('Panda Garden')
  })
})
