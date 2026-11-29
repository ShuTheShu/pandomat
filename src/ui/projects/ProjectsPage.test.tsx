// „Projekte“ (level-and-project-model.md §1, security-and-recovery.md): sandbox projects and the
// working states of levels – open, rename, export, import, delete. Runs without local storage, so
// earlier versions are not available here (see VersionList.test.tsx for restoring them).
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { serializeDocument } from '../../persistence/export'
import { worldDocument } from '../../state/files'
import { levelLibrary, navigationStore, projectLibrary, sandbox, workspace } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { emptyProgram, projectDocument } from '../../state/projects'
import { currentWorld } from '../../state/world-editor'
import { ProjectsPage } from './ProjectsPage'

const L01 = 'L01-vor-dem-felsen'
const library = () => projectLibrary().getState()
const route = () => navigationStore().getState().route

const sandboxProject = (id: string, title: string, world: World = createWorld(5, 5)) =>
  projectDocument({ id, title, program: emptyProgram(), world })
const levelProject = (id: string, title: string, levelId: string) =>
  projectDocument({ id, title, program: emptyProgram(), level: { id: levelId, revision: 1 } })

beforeEach(() => {
  for (const id of Object.keys(library().projects)) library().remove(id)
  navigationStore().getState().navigate({ area: 'projects' })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The card of a project, found by its heading. */
const card = (title: string) => {
  const item = screen.getByRole('heading', { level: 3, name: title }).closest('li')
  if (item === null) throw new Error(`no card for ${title}`)
  return within(item)
}

describe('ProjectsPage: list', () => {
  it('without projects it says so and links to the sandbox', () => {
    render(<ProjectsPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Projekte' })).toBeInTheDocument()
    expect(screen.getByText(/^Noch keine Projekte\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Sandbox' })).toHaveAttribute('href', '#/sandbox/table')
  })

  it('names the kind of every project, newest first, and marks the one open in the sandbox', () => {
    const title = findLevel(levelLibrary().getState(), L01)?.level.metadata.title ?? ''
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime('2026-11-20T10:00:00.000Z')
    library().upsert(levelProject('p-level', 'Mein Felsen', L01))
    vi.setSystemTime('2026-11-20T11:00:00.000Z')
    library().upsert(levelProject('p-gone', 'Verwaist', 'geloeschtes-level'))
    vi.setSystemTime('2026-11-20T12:00:00.000Z')
    library().upsert(sandboxProject('p-box', 'Spielwiese'))
    vi.useRealTimers()
    workspace().openSandboxProject('p-box')
    render(<ProjectsPage />)
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Spielwiese',
      'Verwaist',
      'Mein Felsen',
    ])
    expect(card('Spielwiese').getByText('Sandbox-Projekt')).toBeInTheDocument()
    expect(card('Spielwiese').getByText('In der Sandbox geöffnet')).toBeInTheDocument()
    expect(card('Spielwiese').getByText(/^Zuletzt geändert: /)).toBeInTheDocument()
    expect(card('Mein Felsen').getByText(`Arbeitsstand zu „${title}“`)).toBeInTheDocument()
    expect(card('Mein Felsen').queryByText('In der Sandbox geöffnet')).toBeNull()
    // The working state of a deleted level cannot be opened, but can still be exported or deleted.
    expect(card('Verwaist').getByText('Arbeitsstand zu einem gelöschten Level')).toBeInTheDocument()
    expect(card('Verwaist').getByRole('button', { name: '„Verwaist“ öffnen' })).toBeDisabled()
    expect(card('Verwaist').getByRole('button', { name: '„Verwaist“ löschen' })).toBeEnabled()
  })

  it('earlier versions need local storage', async () => {
    const user = userEvent.setup()
    library().upsert(sandboxProject('p-v', 'Versionen'))
    render(<ProjectsPage />)
    await user.click(screen.getByRole('button', { name: 'Frühere Versionen von „Versionen“' }))
    expect(
      await screen.findByText('Frühere Versionen gibt es nur, wenn lokal gespeichert wird.'),
    ).toBeInTheDocument()
  })
})

describe('ProjectsPage: actions', () => {
  it('„Neues Sandbox-Projekt“ starts an empty sandbox project and opens the sandbox', async () => {
    const user = userEvent.setup()
    const before = workspace().sandbox.getState().projectId
    render(<ProjectsPage />)
    await user.click(screen.getByRole('button', { name: 'Neues Sandbox-Projekt' }))
    expect(workspace().sandbox.getState().projectId).not.toBe(before)
    expect(route()).toEqual({ area: 'sandbox', view: 'table' })
    expect(window.location.hash).toBe('#/sandbox/table')
  })

  it('opens a sandbox project in the sandbox and a level project in its level', async () => {
    const user = userEvent.setup()
    const world: World = { ...createWorld(4, 4), rocks: [{ x: 0, y: 0 }] }
    library().upsert(sandboxProject('p-open', 'Zum Öffnen', world))
    library().upsert(levelProject('p-lvl', 'Levelstand', L01))
    render(<ProjectsPage />)
    await user.click(screen.getByRole('button', { name: '„Zum Öffnen“ öffnen' }))
    expect(workspace().sandbox.getState().projectId).toBe('p-open')
    expect(currentWorld(sandbox().world.getState())).toEqual(world)
    expect(route()).toEqual({ area: 'sandbox', view: 'table' })
    await user.click(screen.getByRole('button', { name: '„Levelstand“ öffnen' }))
    expect(route()).toEqual({ area: 'level', levelId: L01, view: 'task' })
  })

  it('renames a project when the name field is left or Enter is pressed', async () => {
    const user = userEvent.setup()
    library().upsert(sandboxProject('p-name', 'Alt'))
    render(<ProjectsPage />)
    const field = card('Alt').getByRole('textbox', { name: 'Name des Projekts' })
    await user.clear(field)
    await user.type(field, 'Neu{Enter}')
    expect(library().projects['p-name']?.title).toBe('Neu')
    expect(screen.getByRole('heading', { level: 3, name: 'Neu' })).toBeInTheDocument()
  })

  it('deletes a project only after confirmation', async () => {
    const user = userEvent.setup()
    library().upsert(sandboxProject('p-del', 'Weg damit'))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<ProjectsPage />)
    await user.click(screen.getByRole('button', { name: '„Weg damit“ löschen' }))
    expect(confirm).toHaveBeenCalledWith(
      'Soll das Projekt „Weg damit“ wirklich gelöscht werden? Dein Lernfortschritt bleibt erhalten.',
    )
    expect(library().projects['p-del']).toBeDefined()
    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: '„Weg damit“ löschen' }))
    expect(library().projects['p-del']).toBeUndefined()
    expect(screen.queryByRole('heading', { level: 3, name: 'Weg damit' })).toBeNull()
  })

  it('exports a project as a project file named after it', async () => {
    const user = userEvent.setup()
    const blobs: Blob[] = []
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: (blob: Blob) => {
        blobs.push(blob)
        return 'blob:project'
      },
      revokeObjectURL: () => undefined,
    })
    const downloads: string[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download)
    })
    library().upsert(sandboxProject('p-exp', 'Mein Garten'))
    render(<ProjectsPage />)
    await user.click(screen.getByRole('button', { name: '„Mein Garten“ exportieren' }))
    await waitFor(() => {
      expect(downloads).toEqual(['mein-garten.pmproject.json'])
    })
    const written = JSON.parse(await blobs[0]!.text()) as { format: string; id: string; title: string }
    expect(written).toMatchObject({ format: 'pandomat-project', id: 'p-exp', title: 'Mein Garten' })
  })

  it('imports a garden file as a new sandbox project and opens its garden', async () => {
    const user = userEvent.setup()
    const world: World = { ...createWorld(3, 3), bonsais: [{ x: 2, y: 2 }] }
    render(<ProjectsPage />)
    const file = (title?: string) =>
      new File([serializeDocument(worldDocument(world, title))], 'garten.json', { type: 'application/json' })
    await user.upload(screen.getByLabelText('Garten als neues Projekt importieren'), file('Bonsaigarten'))
    await waitFor(() => {
      expect(route()).toEqual({ area: 'sandbox', view: 'world' })
    })
    const opened = library().projects[workspace().sandbox.getState().projectId]
    expect(opened?.title).toBe('Bonsaigarten')
    expect(currentWorld(sandbox().world.getState())).toEqual(world)

    // A file without a title gets a name of its own.
    await user.upload(screen.getByLabelText('Garten als neues Projekt importieren'), file())
    await waitFor(() => {
      expect(library().projects[workspace().sandbox.getState().projectId]?.title).toBe('Importierter Garten')
    })
  })

  it('imports a project file through the review', async () => {
    const user = userEvent.setup()
    render(<ProjectsPage />)
    const doc = sandboxProject('p-import', 'Aus einer Datei')
    await user.upload(
      screen.getByLabelText('Projekt importieren'),
      new File([serializeDocument({ kind: 'project', document: doc })], 'p.json', {
        type: 'application/json',
      }),
    )
    const review = await screen.findByRole('region', { name: 'Import prüfen' })
    expect(library().projects['p-import']).toBeUndefined()
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(screen.getByRole('heading', { level: 3, name: 'Aus einer Datei' })).toBeInTheDocument()
  })
})
