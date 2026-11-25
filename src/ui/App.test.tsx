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
    expect(within(nav).getByRole('link', { name: 'Welt gestalten' })).toHaveAttribute(
      'href',
      '#/sandbox/world',
    )
    expect(screen.getByRole('link', { name: 'Welteditor öffnen' })).toHaveAttribute('href', '#/sandbox/world')
    const areas = screen.getByRole('region', { name: 'Geplante Bereiche' })
    expect(
      within(areas)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Lernen', 'Sandbox', 'Level erstellen', 'Projekte', 'Einstellungen und Hilfe'])
    expect(document.title).toBe('Panda Garden')
  })
})
