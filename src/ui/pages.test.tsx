// Every page without PixiJS renders without errors (catches unstable store selectors, which
// make React loop with "Maximum update depth exceeded" – found twice in M5/M6 only by E2E tests).
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CreateListPage } from './create/CreateListPage'
import { LevelListPage } from './learn/LevelListPage'
import { ProjectsPage } from './projects/ProjectsPage'
import { SettingsPage } from './settings/SettingsPage'

describe('pages render', () => {
  it.each([
    ['Lernen', LevelListPage],
    ['Level erstellen', CreateListPage],
    ['Projekte', ProjectsPage],
    ['Einstellungen und Hilfe', SettingsPage],
  ] as const)('%s', (heading, Page) => {
    render(<Page />)
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })
})
