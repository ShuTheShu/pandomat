// Import with review (security-and-recovery.md §4, PD-008, persistence.md "Import"): every level
// and project of a checked file is listed with its status; defaults never overwrite, replacing asks
// once more, and nothing is written before „Importieren“.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Level } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import type { BackupDocument } from '../../persistence/documents'
import { serializeDocument } from '../../persistence/export'
import { packOf, worldDocument, type AnyDocument } from '../../state/files'
import { levelLibrary, progress, projectLibrary } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { progressKey } from '../../state/progress'
import { emptyProgram, projectDocument } from '../../state/projects'
import { ImportFlow, importSource } from './ImportFlow'

const L01 = 'L01-vor-dem-felsen'
const builtIn = (): Level => {
  const level = findLevel(levelLibrary().getState(), L01)?.level
  if (level === undefined) throw new Error('missing built-in level')
  return level
}
/** A custom level built from L01 under a new id and title. */
const ownLevel = (id: string, title: string): Level => ({
  ...builtIn(),
  id,
  metadata: { ...builtIn().metadata, title },
})
const project = (id: string, title: string) =>
  projectDocument({ id, title, program: emptyProgram(), world: createWorld(5, 5) })

const fileOf = (doc: AnyDocument, name = 'import.json') =>
  new File([serializeDocument(doc)], name, { type: 'application/json' })

afterEach(() => {
  vi.restoreAllMocks()
})

function setup(expected: Parameters<typeof ImportFlow>[0]['expected'], mode?: 'stored') {
  const onImported = vi.fn()
  render(
    <ImportFlow
      label="Datei importieren"
      expected={expected}
      onImported={onImported}
      {...(mode ? { mode } : {})}
    />,
  )
  const user = userEvent.setup()
  const choose = async (doc: AnyDocument) => {
    await user.upload(screen.getByLabelText('Datei importieren'), fileOf(doc))
    return screen.findByRole('region', { name: 'Import prüfen' })
  }
  const status = () => screen.getAllByRole('status').at(-1)
  return { user, onImported, choose, status }
}

describe('ImportFlow: review before anything is written', () => {
  it('lists a new level with „Hinzufügen“ preselected and adds it only on „Importieren“', async () => {
    const { user, onImported, choose, status } = setup(['level', 'pack'])
    const review = await choose({ kind: 'level', document: ownLevel('import-neu', 'Neues Level') })
    const item = within(review).getByRole('group', { name: 'Level „Neues Level“ – neu' })
    expect(within(item).getByRole('radio', { name: 'Hinzufügen' })).toBeChecked()
    expect(within(item).getByRole('radio', { name: 'Vorhandenes behalten' })).not.toBeChecked()
    expect(findLevel(levelLibrary().getState(), 'import-neu')).toBeUndefined()

    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(findLevel(levelLibrary().getState(), 'import-neu')?.level.metadata.title).toBe('Neues Level')
    expect(screen.queryByRole('region', { name: 'Import prüfen' })).toBeNull()
    expect(status()).toHaveTextContent(
      'Import abgeschlossen: 1 hinzugefügt, 0 als Kopie, 0 ersetzt, 0 behalten; 0 Fortschrittseinträge übernommen.',
    )
    expect(onImported).toHaveBeenCalledWith(
      { added: 1, copied: 0, replaced: 0, skipped: 0, progressChanged: 0 },
      expect.objectContaining({ items: [expect.objectContaining({ id: 'import-neu', status: 'new' })] }),
    )
  })

  it('„Abbrechen“ ends the review and changes nothing', async () => {
    const { user, onImported, choose, status } = setup(['level'])
    const review = await choose({ kind: 'level', document: ownLevel('import-abbruch', 'Abbruch') })
    await user.click(within(review).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('region', { name: 'Import prüfen' })).toBeNull()
    expect(status()).toHaveTextContent('Import abgebrochen. Es wurde nichts verändert.')
    expect(findLevel(levelLibrary().getState(), 'import-abbruch')).toBeUndefined()
    expect(onImported).not.toHaveBeenCalled()
  })

  it('a new item can be skipped by choice', async () => {
    const { user, choose, status } = setup(['level'])
    const review = await choose({ kind: 'level', document: ownLevel('import-skip', 'Übersprungen') })
    await user.click(within(review).getByRole('radio', { name: 'Vorhandenes behalten' }))
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(findLevel(levelLibrary().getState(), 'import-skip')).toBeUndefined()
    expect(status()).toHaveTextContent('0 hinzugefügt, 0 als Kopie, 0 ersetzt, 1 behalten')
  })

  it('PD-008: a built-in level can only come in as a copy', async () => {
    const { user, choose } = setup(['level', 'pack'])
    const review = await choose({ kind: 'pack', document: packOf('pack-1', 'Paket', [builtIn()]) })
    const item = within(review).getByRole('group', {
      name: `Level „${builtIn().metadata.title}“ – eingebautes Level – nur als Kopie möglich`,
    })
    expect(
      within(item)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['Als Kopie importieren', 'Vorhandenes behalten'])
    expect(within(item).getByRole('radio', { name: 'Als Kopie importieren' })).toBeChecked()
    const before = levelLibrary().getState().custom.length
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    const custom = levelLibrary().getState().custom
    expect(custom).toHaveLength(before + 1)
    expect(custom.at(-1)?.metadata.title).toBe(`Kopie von ${builtIn().metadata.title}`)
    expect(findLevel(levelLibrary().getState(), L01)?.builtIn).toBe(true)
  })
})

describe('ImportFlow: conflicts (PD-008)', () => {
  it('an identical project can only be kept', async () => {
    const { user, choose } = setup(['project'])
    projectLibrary().getState().upsert(project('import-gleich', 'Gleich'))
    const review = await choose({ kind: 'project', document: project('import-gleich', 'Gleich') })
    const item = within(review).getByRole('group', {
      name: 'Projekt „Gleich“ – bereits vorhanden (identisch)',
    })
    expect(within(item).getAllByRole('radio')).toHaveLength(1)
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(screen.getAllByRole('status').at(-1)).toHaveTextContent('1 behalten')
  })

  it('keeps the local version by default; „Vorhandenes ersetzen“ asks once more before it replaces', async () => {
    const { user, choose, status } = setup(['project'])
    projectLibrary().getState().upsert(project('import-anders', 'Lokal'))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const review = await choose({ kind: 'project', document: project('import-anders', 'Aus der Datei') })
    const item = within(review).getByRole('group', {
      name: 'Projekt „Aus der Datei“ – vorhanden, aber anders',
    })
    expect(within(item).getByRole('radio', { name: 'Vorhandenes behalten' })).toBeChecked()
    await user.click(within(item).getByRole('radio', { name: 'Vorhandenes ersetzen' }))

    // Declined: the review stays and the local project is untouched.
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(confirm).toHaveBeenCalledWith(
      '1 vorhandener Eintrag wird ersetzt. Die bisherige Fassung bleibt unter „Frühere Version“ erhalten. Fortfahren?',
    )
    expect(screen.getByRole('region', { name: 'Import prüfen' })).toBeInTheDocument()
    expect(projectLibrary().getState().projects['import-anders']?.title).toBe('Lokal')

    confirm.mockReturnValue(true)
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(projectLibrary().getState().projects['import-anders']?.title).toBe('Aus der Datei')
    expect(status()).toHaveTextContent('0 hinzugefügt, 0 als Kopie, 1 ersetzt, 0 behalten')
  })

  it('„Als Kopie importieren“ keeps both without asking', async () => {
    const { user, choose } = setup(['project'])
    projectLibrary().getState().upsert(project('import-kopie', 'Original'))
    const confirm = vi.spyOn(window, 'confirm')
    const review = await choose({ kind: 'project', document: project('import-kopie', 'Neue Fassung') })
    await user.click(within(review).getByRole('radio', { name: 'Als Kopie importieren' }))
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(confirm).not.toHaveBeenCalled()
    const titles = Object.values(projectLibrary().getState().projects).map((p) => p.title)
    expect(titles).toEqual(expect.arrayContaining(['Original', 'Kopie von Neue Fassung']))
  })
})

describe('ImportFlow: backups', () => {
  it('summarises the progress of a backup and merges it on import', async () => {
    const { user, choose, status } = setup(['backup'], 'stored')
    const level = builtIn()
    const backup: BackupDocument = {
      format: 'pandomat-backup',
      schemaVersion: 1,
      createdAt: '2026-11-20T10:00:00.000Z',
      projects: [],
      customLevels: [],
      progress: [
        {
          levelId: level.id,
          levelRevision: level.revision,
          status: 'completed',
          completedAt: '2026-11-20T09:00:00.000Z',
        },
      ],
    }
    const review = await choose({ kind: 'backup', document: backup })
    expect(
      within(review).getByText(
        'Fortschritt: 1 neu, 0 zusätzlich abgeschlossen, 0 unverändert. Abschlüsse gehen nie verloren.',
      ),
    ).toBeInTheDocument()
    expect(within(review).queryByRole('group')).toBeNull()
    await user.click(within(review).getByRole('button', { name: 'Importieren' }))
    expect(progress().getState().entries[progressKey(level.id, level.revision)]?.status).toBe('completed')
    await waitFor(() => {
      expect(status()).toHaveTextContent('1 Fortschrittseinträge übernommen.')
    })
  })
})

describe('importSource', () => {
  it('splits every kind into the parts to merge; worlds are handled elsewhere', () => {
    const level = ownLevel('a', 'A')
    const p = project('p', 'P')
    expect(importSource({ kind: 'level', document: level })).toEqual({ levels: [level] })
    expect(importSource({ kind: 'pack', document: packOf('pk', 'Paket', [level]) })).toEqual({
      levels: [level],
    })
    expect(importSource({ kind: 'project', document: p })).toEqual({ projects: [p] })
    expect(
      importSource({
        kind: 'backup',
        document: {
          format: 'pandomat-backup',
          schemaVersion: 1,
          createdAt: '',
          projects: [p],
          customLevels: [level],
          progress: [],
        },
      }),
    ).toEqual({ levels: [level], projects: [p], references: [], progress: [] })
    expect(importSource(worldDocument(createWorld(3, 3)))).toBeUndefined()
  })
})
