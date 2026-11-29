// „Frühere Version wiederherstellen“ (ADR-063): the stored versions of a project, newest first;
// restoring asks first and then replaces the current state, also in the open sandbox. Runs against
// a real repository on fake-indexeddb, so the versions come from the database itself.
import 'fake-indexeddb/auto'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Level } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { formatDateTime } from '../../i18n'
import { openRepository } from '../../persistence/database'
import type { ProjectDocument } from '../../state/files'
import { initializeAppState, projectLibrary, sandbox } from '../../state/hooks'
import { META_KEYS } from '../../state/persistence-sync'
import { emptyProgram, projectDocument } from '../../state/projects'
import { currentWorld } from '../../state/world-editor'
import { ProjectsPage } from '../projects/ProjectsPage'
import { VersionList } from './VersionList'

const ID = 'project-garten'
const TIMES = ['2026-11-20T10:00:00.000Z', '2026-11-20T10:05:00.000Z', '2026-11-20T10:10:00.000Z']
const version = (n: number): ProjectDocument =>
  projectDocument({
    id: ID,
    title: `Garten ${String(n)}`,
    program: emptyProgram(),
    world: { ...createWorld(5, 5), rocks: Array.from({ length: n }, (_, x) => ({ x, y: 0 })) },
  })

beforeAll(async () => {
  let time = TIMES[0] ?? ''
  const opened = await openRepository({ name: 'pandomat-version-list-test', now: () => time })
  if (opened.mode !== 'writable') throw new Error('repository not writable')
  const repository = opened.repository
  for (const [i, at] of TIMES.entries()) {
    time = at
    await repository.putProject(version(i + 1))
  }
  await repository.setMeta(META_KEYS.activeSandboxId, ID)
  initializeAppState({ mode: 'writable', repository, data: await repository.load() })
})
afterEach(() => {
  vi.restoreAllMocks()
})

const restoreButton = (at: string) =>
  screen.findByRole('button', { name: `Stand vom ${formatDateTime(at)} wiederherstellen` })

describe('VersionList', () => {
  it('lists the stored versions newest first after loading them', async () => {
    render(<VersionList kind="project" id={ID} onRestore={vi.fn()} />)
    expect(screen.getByText('Versionen werden geladen …')).toBeInTheDocument()
    await restoreButton(TIMES[0] ?? '')
    const region = screen.getByRole('region', { name: 'Frühere Versionen' })
    expect(
      within(region)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([...TIMES].reverse().map((at) => `Stand vom ${formatDateTime(at)} wiederherstellen`))
  })

  it('says so when a document has no versions yet', async () => {
    render(<VersionList kind="level" id="ohne-versionen" onRestore={vi.fn()} />)
    expect(await screen.findByText('Noch keine früheren Versionen gespeichert.')).toBeInTheDocument()
  })

  it('restores only after confirmation, with the document of that version', async () => {
    const user = userEvent.setup()
    const onRestore = vi.fn<(doc: ProjectDocument | Level) => void>()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<VersionList kind="project" id={ID} onRestore={onRestore} />)
    const oldest = await restoreButton(TIMES[0] ?? '')
    await user.click(oldest)
    expect(confirm).toHaveBeenCalledWith(
      `Den Stand vom ${formatDateTime(TIMES[0] ?? '')} wiederherstellen? Der aktuelle Stand wird dabei ersetzt.`,
    )
    expect(onRestore).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    await user.click(oldest)
    expect(onRestore).toHaveBeenCalledWith(version(1))
  })
})

describe('„Frühere Versionen“ on the projects page (ADR-063)', () => {
  it('replaces the project and the garden of the open sandbox with the chosen version', async () => {
    const user = userEvent.setup()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    expect(currentWorld(sandbox().world.getState()).rocks).toHaveLength(3)
    render(<ProjectsPage />)
    const toggle = screen.getByRole('button', { name: 'Frühere Versionen von „Garten 3“' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await user.click(await restoreButton(TIMES[1] ?? ''))
    expect(projectLibrary().getState().projects[ID]?.title).toBe('Garten 2')
    // The open sandbox is built again from the restored project, so no stale editor writes it back.
    expect(currentWorld(sandbox().world.getState()).rocks).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 3, name: 'Garten 2' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Frühere Versionen von „Garten 2“' }))
    expect(screen.queryByRole('region', { name: 'Frühere Versionen' })).toBeNull()
  })
})
