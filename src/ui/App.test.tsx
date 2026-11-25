import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App shell', () => {
  it('renders the German start page with landmarks and planned areas', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Panda Garden' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    const areas = screen.getByRole('region', { name: 'Geplante Bereiche' })
    expect(
      within(areas)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Lernen', 'Sandbox', 'Level erstellen', 'Projekte', 'Einstellungen und Hilfe'])
    expect(within(areas).getByText('5 Bereiche sind geplant.')).toBeInTheDocument()
  })
})
