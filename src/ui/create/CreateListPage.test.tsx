// „Level erstellen“ list for everyone, without login (PD-002, ADR-016): own levels with their
// actions, level packs and built-in levels as templates (PD-008).
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addCriterion } from '../../core/level-commands'
import { dropLevelSession, levelLibrary, navigationStore } from '../../state/hooks'
import { currentAutomaton, initialProgramEditorState } from '../../state/program-editor'
import { CreateListPage } from './CreateListPage'

afterEach(() => {
  act(() => {
    for (const level of levelLibrary().getState().custom) {
      levelLibrary().getState().deleteCustom(level.id)
      dropLevelSession(level.id)
    }
    navigationStore().getState().navigate({ area: 'create' })
  })
  vi.restoreAllMocks()
})

const ownLevels = () => levelLibrary().getState().custom

function addOwnLevel(): string {
  let id = ''
  act(() => {
    id = levelLibrary().getState().createCustom()
  })
  return id
}

/**
 * Captures downloads: jsdom has no object URLs and does not save files. The object URL is revoked
 * after a delay, so fake timers run that delay while the stubs are in place.
 */
function captureDownloads(url: string) {
  const files: { name: string; text: Promise<string> }[] = []
  const names = ['createObjectURL', 'revokeObjectURL'] as const
  const saved = names.map((name) => Object.getOwnPropertyDescriptor(URL, name))
  const revoke = vi.fn()
  const stub = (name: (typeof names)[number], value: unknown) => {
    Object.defineProperty(URL, name, { configurable: true, writable: true, value })
  }
  stub('createObjectURL', (blob: Blob) => {
    files.push({ name: '', text: blob.text() })
    return url
  })
  stub('revokeObjectURL', revoke)
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    const last = files.at(-1)
    if (last !== undefined) last.name = this.download
  })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  return {
    files,
    revoke,
    restore: () => {
      vi.runOnlyPendingTimers()
      vi.useRealTimers()
      names.forEach((name, i) => {
        const descriptor = saved[i]
        if (descriptor === undefined) Reflect.deleteProperty(URL, name)
        else Object.defineProperty(URL, name, descriptor)
      })
    },
  }
}

describe('CreateListPage: own levels (PD-002)', () => {
  it('without own levels it says so; „Neues Level“ creates one and opens it', () => {
    render(<CreateListPage />)
    expect(screen.getByText('Noch keine eigenen Level.')).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Titel des Levelpakets' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Neues Level' }))
    const created = ownLevels()[0]
    expect(created?.metadata.title).toBe('Neues Level')
    expect(navigationStore().getState().route).toEqual({ area: 'editLevel', levelId: created?.id })
  })

  it('lists an own level with its revision, solvability and actions', () => {
    const id = addOwnLevel()
    render(<CreateListPage />)
    const card = screen.getByRole('heading', { level: 3, name: 'Neues Level' }).closest('li')
    if (card === null) throw new Error('no card')
    expect(within(card).getByText('Revision 1')).toBeVisible()
    expect(within(card).getByText('Lösbarkeit nicht bestätigt')).toBeVisible()
    expect(within(card).getByRole('link', { name: '„Neues Level“ bearbeiten' })).toHaveAttribute(
      'href',
      `#/create/${id}`,
    )
    expect(within(card).getByRole('link', { name: '„Neues Level“ ausprobieren' })).toHaveAttribute(
      'href',
      `#/learn/${id}/task`,
    )
    expect(within(card).getByRole('button', { name: '„Neues Level“ exportieren' })).toBeEnabled()
  })

  it('deletes a level only after the question is confirmed', () => {
    addOwnLevel()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<CreateListPage />)
    const remove = screen.getByRole('button', { name: '„Neues Level“ löschen' })
    fireEvent.click(remove)
    expect(confirm).toHaveBeenCalledWith('Soll das Level „Neues Level“ wirklich gelöscht werden?')
    expect(ownLevels()).toHaveLength(1)
    confirm.mockReturnValue(true)
    fireEvent.click(remove)
    expect(ownLevels()).toHaveLength(0)
    expect(screen.getByText('Noch keine eigenen Level.')).toBeVisible()
  })

  it('a level with errors cannot be exported', () => {
    const id = addOwnLevel()
    act(() => {
      levelLibrary()
        .getState()
        .editCustom(id, (l) => addCriterion(l, 'main', { type: 'pandaAt', x: 99, y: 0 }))
    })
    render(<CreateListPage />)
    expect(screen.getByRole('button', { name: '„Neues Level“ exportieren' })).toBeDisabled()
  })

  it('exports one level as its own file', async () => {
    const id = addOwnLevel()
    render(<CreateListPage />)
    const downloads = captureDownloads('blob:level')
    try {
      fireEvent.click(screen.getByRole('button', { name: '„Neues Level“ exportieren' }))
      await vi.waitFor(() => {
        expect(downloads.files).toHaveLength(1)
      })
      expect(downloads.files[0]?.name).toBe('neues-level.pmlevel.json')
      const level = JSON.parse(await (downloads.files[0]?.text ?? Promise.resolve('{}'))) as { id?: string }
      expect(level.id).toBe(id)
    } finally {
      downloads.restore()
    }
  })

  it('PD-003 a level whose reference solution passes counts as confirmed', () => {
    const id = addOwnLevel()
    act(() => {
      levelLibrary().getState().setReference(id, currentAutomaton(initialProgramEditorState()))
    })
    render(<CreateListPage />)
    expect(screen.getByText('Lösbarkeit bestätigt (Referenzlösung besteht alle Pflichtgärten)')).toBeVisible()
  })
})

describe('CreateListPage: level packs', () => {
  it('a pack needs at least one chosen level without errors', () => {
    const broken = addOwnLevel()
    act(() => {
      levelLibrary()
        .getState()
        .editCustom(broken, (l) => addCriterion(l, 'main', { type: 'pandaAt', x: 99, y: 0 }))
    })
    render(<CreateListPage />)
    const pack = screen.getByRole('button', { name: 'Paket mit 0 Leveln exportieren' })
    expect(pack).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: '„Neues Level“ ins Paket aufnehmen' }))
    expect(screen.getByRole('button', { name: 'Paket mit 1 Level exportieren' })).toBeDisabled()
    expect(
      screen.getByText(/^Exportieren ist erst möglich, wenn das Level keine Fehler mehr hat/),
    ).toBeVisible()
    fireEvent.click(screen.getByRole('checkbox', { name: '„Neues Level“ ins Paket aufnehmen' }))
    expect(screen.getByRole('button', { name: 'Paket mit 0 Leveln exportieren' })).toBeDisabled()
  })

  it('an empty title falls back to „Mein Levelpaket“', () => {
    addOwnLevel()
    render(<CreateListPage />)
    const title = screen.getByRole('textbox', { name: 'Titel des Levelpakets' })
    expect(title).toHaveValue('Mein Levelpaket')
    fireEvent.change(title, { target: { value: 'Herbst' } })
    fireEvent.keyDown(title, { key: 'Enter' })
    expect(title).toHaveValue('Herbst')
    fireEvent.change(title, { target: { value: '   ' } })
    fireEvent.blur(title)
    expect(title).toHaveValue('Mein Levelpaket')
  })

  it('exports the chosen levels as one pack named after its title', async () => {
    const first = addOwnLevel()
    addOwnLevel()
    render(<CreateListPage />)
    const title = screen.getByRole('textbox', { name: 'Titel des Levelpakets' })
    fireEvent.change(title, { target: { value: 'Herbst' } })
    fireEvent.blur(title)
    fireEvent.click(
      screen.getAllByRole('checkbox', { name: '„Neues Level“ ins Paket aufnehmen' })[0] ?? document.body,
    )
    const downloads = captureDownloads('blob:pack')
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Paket mit 1 Level exportieren' }))
      await vi.waitFor(() => {
        expect(downloads.files).toHaveLength(1)
      })
      expect(downloads.files[0]?.name).toBe('herbst.pmpack.json')
      const pack = JSON.parse(await (downloads.files[0]?.text ?? Promise.resolve('{}'))) as {
        format?: string
        title?: string
        levels?: { id: string }[]
      }
      expect(pack.format).toBe('pandomat-pack')
      expect(pack.title).toBe('Herbst')
      expect(pack.levels?.map((l) => l.id)).toEqual([first])
    } finally {
      downloads.restore()
    }
  })
})

describe('CreateListPage: built-in levels as templates (PD-008)', () => {
  it('copies a built-in level as an own level and opens the copy', () => {
    const builtIn = levelLibrary().getState().builtIn[0]
    if (builtIn === undefined) throw new Error('no built-in level')
    render(<CreateListPage />)
    fireEvent.click(
      screen.getByRole('button', { name: `„${builtIn.metadata.title}“ als eigenes Level kopieren` }),
    )
    const copy = ownLevels()[0]
    expect(copy?.metadata.title).toBe(`Kopie von ${builtIn.metadata.title}`)
    expect(navigationStore().getState().route).toEqual({ area: 'editLevel', levelId: copy?.id })
    expect(
      screen.getByRole('heading', { level: 3, name: `Kopie von ${builtIn.metadata.title}` }),
    ).toBeVisible()
  })
})
