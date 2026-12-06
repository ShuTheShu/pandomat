import { act, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { motion, navigationStore } from '../state/hooks'
import type { Route } from '../state/navigation'
import { App } from './App'

// The workspaces load PixiJS; the renderer needs WebGL and is replaced by a double that never
// finishes loading.
vi.mock('../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

describe('App shell', () => {
  it('renders the German start page with navigation, landmarks and all areas', () => {
    window.location.hash = ''
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Pandomat' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    // The version stands small at the bottom of the start page (PD-074), not on other pages.
    expect(document.querySelector('.app-footer .app-version')).toHaveTextContent(/^Version /)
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
    expect(document.title).toBe('Pandomat')
  })
})

const go = (route: Route) => {
  act(() => {
    navigationStore().getState().navigate(route)
  })
}

describe('App routes (ADR-024)', () => {
  it.each<[Route, string, string, string]>([
    [{ area: 'learn' }, 'Lernen', 'Lernen – Pandomat', 'Lernen'],
    [{ area: 'book' }, 'Lernbuch', 'Lernbuch – Pandomat', 'Lernbuch'],
    [{ area: 'sandbox', view: 'world' }, 'Sandbox', 'Sandbox – Pandomat', 'Sandbox'],
    [{ area: 'create' }, 'Level erstellen', 'Level erstellen – Pandomat', 'Level erstellen'],
    // An unknown level in the editor belongs to „Level erstellen“.
    [
      { area: 'editLevel', levelId: 'gibt-es-nicht' },
      'Level erstellen',
      'Level erstellen – Pandomat',
      'Level erstellen',
    ],
    [{ area: 'projects' }, 'Projekte', 'Projekte – Pandomat', 'Projekte'],
    [
      { area: 'settings' },
      'Einstellungen und Hilfe',
      'Einstellungen und Hilfe – Pandomat',
      'Einstellungen und Hilfe',
    ],
  ])('%o is shown under „%s“ with the title „%s“', async (route, area, title, heading) => {
    render(<App />)
    go(route)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(within(nav).getByRole('link', { name: area })).toHaveAttribute('aria-current', 'page')
    expect(document.title).toBe(title)
    go({ area: 'home' })
  })

  it('a level and its introduction belong to „Lernen“', async () => {
    render(<App />)
    go({ area: 'lesson', levelId: 'gibt-es-nicht' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Einführung' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' })
    expect(within(nav).getByRole('link', { name: 'Lernen' })).toHaveAttribute('aria-current', 'page')
    expect(document.title).toBe('Lernen – Pandomat')
    expect(document.querySelector('.app-version')).toBeNull()
    go({ area: 'level', levelId: 'gibt-es-nicht', view: 'task' })
    expect(await screen.findByText(/^Dieses Level gibt es nicht \(mehr\)\./)).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Lernen' })).toHaveAttribute('aria-current', 'page')
    expect(document.title).toBe('Lernen – Pandomat')
    go({ area: 'home' })
  })

  it('an unknown address shows the start page with a notice', () => {
    window.location.hash = '#/gibt-es-nicht'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    render(<App />)
    expect(
      screen.getByText('Diese Seite gibt es nicht. Du bist wieder auf der Startseite.'),
    ).toBeInTheDocument()
    expect(document.title).toBe('Pandomat')
    go({ area: 'home' })
    expect(screen.queryByText('Diese Seite gibt es nicht. Du bist wieder auf der Startseite.')).toBeNull()
  })

  it('„Bewegung reduzieren“ marks the whole document (PD-010)', () => {
    render(<App />)
    act(() => {
      motion().getState().setReduceMotion(true)
    })
    expect(document.documentElement).toHaveClass('reduce-motion')
    act(() => {
      motion().getState().setReduceMotion(false)
    })
    expect(document.documentElement).not.toHaveClass('reduce-motion')
  })
})
