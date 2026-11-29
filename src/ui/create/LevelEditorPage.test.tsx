// „Level erstellen“ editor of one custom level (PD-002, ADR-016): task, kind of level, test gardens,
// the level check and the export. Built-in levels are read-only and can be copied (PD-008). The
// PixiJS renderer is replaced (no WebGL in jsdom); the world editor shows its text fallback.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addCriterion } from '../../core/level-commands'
import type { Level } from '../../core/types'
import { dropLevelSession, levelLibrary, navigationStore } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { currentAutomaton, initialProgramEditorState } from '../../state/program-editor'
import { LevelEditorPage } from './LevelEditorPage'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => Promise.reject(new Error('no WebGL in jsdom')) },
}))

function levelOf(id: string): Level {
  const found = findLevel(levelLibrary().getState(), id)?.level
  if (found === undefined) throw new Error(`no level ${id}`)
  return found
}

function removeCustomLevels() {
  act(() => {
    for (const level of levelLibrary().getState().custom) {
      levelLibrary().getState().deleteCustom(level.id)
      dropLevelSession(level.id)
    }
    levelLibrary().getState().dismissRejection()
  })
}

afterEach(() => {
  removeCustomLevels()
  vi.restoreAllMocks()
  act(() => {
    navigationStore().getState().navigate({ area: 'create' })
  })
})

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

describe('LevelEditorPage: levels that cannot be edited (PD-008)', () => {
  it('an unknown level says so and leads back to the list', () => {
    render(<LevelEditorPage levelId="gibt-es-nicht" />)
    expect(screen.getByRole('status')).toHaveTextContent('Dieses Level gibt es nicht (mehr).')
    expect(screen.getByRole('link', { name: 'Zur Liste der eigenen Level' })).toHaveAttribute(
      'href',
      '#/create',
    )
    expect(screen.queryByRole('button', { name: 'Als eigenes Level kopieren' })).toBeNull()
  })

  it('a built-in level is read-only; „Als eigenes Level kopieren“ opens an own copy', () => {
    const builtIn = levelLibrary().getState().builtIn[0]
    if (builtIn === undefined) throw new Error('no built-in level')
    render(<LevelEditorPage levelId={builtIn.id} />)
    expect(screen.getByRole('status')).toHaveTextContent(
      'Eingebaute Level sind schreibgeschützt. Kopiere es, um eine eigene Variante zu bearbeiten.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Als eigenes Level kopieren' }))
    const copy = levelLibrary().getState().custom[0]
    expect(copy?.metadata.title).toBe(`Kopie von ${builtIn.metadata.title}`)
    expect(navigationStore().getState().route).toEqual({ area: 'editLevel', levelId: copy?.id })
  })
})

describe('LevelEditorPage: a custom level', () => {
  let levelId = ''

  beforeEach(() => {
    levelId = levelLibrary().getState().createCustom()
  })

  const field = (name: string) => screen.getByRole('textbox', { name })
  const commit = (element: HTMLElement, value: string) => {
    fireEvent.change(element, { target: { value } })
    fireEvent.blur(element)
  }

  it('shows the title, revision, solvability, „Ausprobieren“ and a valid check', () => {
    render(<LevelEditorPage levelId={levelId} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Level bearbeiten: Neues Level' })).toBeVisible()
    expect(screen.getByText('Revision 1')).toBeVisible()
    expect(screen.getByText('Lösbarkeit nicht bestätigt')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Ausprobieren' })).toHaveAttribute(
      'href',
      `#/learn/${levelId}/task`,
    )
    expect(screen.getByText('Das Level ist gültig.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Level exportieren' })).toBeEnabled()
    // The world editor of the main garden and its goals.
    expect(screen.getByRole('heading', { name: 'Ziele für „Hauptgarten“' })).toBeVisible()
  })

  it('edits title, story, description and hints, one edit per committed field', () => {
    render(<LevelEditorPage levelId={levelId} />)
    commit(field('Titel'), 'Bambus sammeln')
    commit(field('Satz des Pandas (optional, erscheint über der Aufgabe)'), 'Ich habe Hunger!')
    commit(field('Aufgabenbeschreibung'), 'Sammle allen Bambus.')
    commit(field('Hinweise (einer pro Zeile)'), 'Erst schauen\nDann ernten')
    const level = levelOf(levelId)
    expect(level.metadata).toMatchObject({
      title: 'Bambus sammeln',
      story: 'Ich habe Hunger!',
      description: 'Sammle allen Bambus.',
    })
    expect(level.hints).toEqual(['Erst schauen', 'Dann ernten'])
    expect(screen.getByRole('heading', { level: 1, name: 'Level bearbeiten: Bambus sammeln' })).toBeVisible()
  })

  it('PD-011 „Nur eine Aktion pro Regel“ and the difficulty of a program level', () => {
    render(<LevelEditorPage levelId={levelId} />)
    const one = screen.getByRole('checkbox', { name: /^Nur eine Aktion pro Regel/ })
    fireEvent.click(one)
    expect(levelOf(levelId).maxActionsPerRule).toBe(1)
    fireEvent.click(one)
    expect(levelOf(levelId).maxActionsPerRule).toBeUndefined()
    fireEvent.change(screen.getByRole('combobox', { name: 'Schwierigkeit' }), { target: { value: '4' } })
    expect(levelOf(levelId).metadata.difficulty).toBe(4)
  })

  it('ADR-035 direct control has difficulty 0 and no task; back to a program it is 1 again', () => {
    render(<LevelEditorPage levelId={levelId} />)
    const mode = screen.getByRole('combobox', { name: 'Lösungsweg' })
    fireEvent.change(mode, { target: { value: 'direct' } })
    expect(levelOf(levelId).metadata.difficulty).toBe(0)
    const difficulty = screen.getByRole('combobox', { name: 'Schwierigkeit' })
    expect([...difficulty.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Schwierigkeit 0 von 5',
    ])
    expect(screen.queryByRole('heading', { name: 'Art der Aufgabe' })).toBeNull()
    expect(screen.queryByRole('checkbox', { name: /^Nur eine Aktion pro Regel/ })).toBeNull()
    fireEvent.change(mode, { target: { value: 'program' } })
    expect(levelOf(levelId).metadata.difficulty).toBe(1)
    expect(screen.getByRole('heading', { name: 'Art der Aufgabe' })).toBeVisible()
  })

  it('PD-012 switching to an acceptor asks first, then example words replace the test gardens', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<LevelEditorPage levelId={levelId} />)
    const mode = screen.getByRole('combobox', { name: 'Lösungsweg' })
    fireEvent.change(mode, { target: { value: 'acceptor' } })
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(levelOf(levelId).acceptor).toBeUndefined()
    confirm.mockReturnValue(true)
    fireEvent.change(mode, { target: { value: 'acceptor' } })
    expect(levelOf(levelId).acceptor?.words).toHaveLength(2)
    expect(screen.getByRole('heading', { name: 'Sprache und Beispielwörter' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Testgärten' })).toBeNull()
    expect(screen.queryByRole('heading', { name: /^Ziele für/ })).toBeNull()
  })

  it('manages the test gardens: add, rename, duplicate, main, required, step limit, remove', () => {
    render(<LevelEditorPage levelId={levelId} />)
    fireEvent.click(screen.getByRole('button', { name: 'Testgarten hinzufügen' }))
    expect(levelOf(levelId).testCases.map((tc) => [tc.id, tc.name])).toEqual([
      ['main', 'Hauptgarten'],
      ['world-2', 'Testgarten 2'],
    ])
    commit(screen.getAllByRole('textbox', { name: 'Name des Testgartens' })[1] ?? document.body, 'Insel')
    fireEvent.click(screen.getByRole('button', { name: '„Insel“ duplizieren' }))
    expect(levelOf(levelId).testCases.map((tc) => [tc.id, tc.name])).toEqual([
      ['main', 'Hauptgarten'],
      ['world-2', 'Insel'],
      ['world-3', 'Kopie von Insel'],
    ])
    // The main garden is always required and cannot be removed.
    const required = screen.getAllByRole('checkbox', { name: 'Pflichtgarten' })
    expect(required[0]).toBeDisabled()
    expect(screen.getByRole('button', { name: '„Hauptgarten“ löschen' })).toBeDisabled()
    // A new garden is required; the author can make it optional.
    expect(required[2]).toBeChecked()
    fireEvent.click(required[2] ?? document.body)
    expect(levelOf(levelId).testCases[2]?.required).toBe(false)
    fireEvent.change(screen.getAllByRole('spinbutton', { name: 'Schrittlimit' })[1] ?? document.body, {
      target: { value: '50' },
    })
    expect(levelOf(levelId).testCases[1]?.maxSteps).toBe(50)
    fireEvent.click(screen.getAllByRole('radio', { name: 'Hauptgarten' })[1] ?? document.body)
    expect(levelOf(levelId).testCases.find((tc) => tc.role === 'main')?.id).toBe('world-2')
    fireEvent.click(screen.getByRole('button', { name: '„Kopie von Insel“ löschen' }))
    expect(levelOf(levelId).testCases.map((tc) => tc.id)).toEqual(['main', 'world-2'])
  })

  it('edits the goals of the chosen garden; removing it goes back to the main garden', () => {
    render(<LevelEditorPage levelId={levelId} />)
    fireEvent.click(screen.getByRole('button', { name: 'Testgarten hinzufügen' }))
    fireEvent.click(screen.getByRole('radio', { name: '„Testgarten 2“ bearbeiten' }))
    expect(screen.getByRole('heading', { name: 'Ziele für „Testgarten 2“' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '„Testgarten 2“ löschen' }))
    expect(screen.getByRole('heading', { name: 'Ziele für „Hauptgarten“' })).toBeVisible()
    expect(screen.getByRole('radio', { name: '„Hauptgarten“ bearbeiten' })).toBeChecked()
  })

  it('a refused edit says why until „Hinweis schließen“', () => {
    render(<LevelEditorPage levelId={levelId} />)
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Schrittlimit' }), { target: { value: '0' } })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText('Grenze überschritten')).toBeVisible()
    fireEvent.click(within(alert).getByRole('button', { name: 'Hinweis schließen' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('PD-003 a stored reference solution that passes every required garden confirms solvability', () => {
    act(() => {
      levelLibrary().getState().setReference(levelId, currentAutomaton(initialProgramEditorState()))
    })
    render(<LevelEditorPage levelId={levelId} />)
    expect(screen.getByText('Lösbarkeit bestätigt (Referenzlösung besteht alle Pflichtgärten)')).toBeVisible()
  })

  it('a field left without a change is no edit', () => {
    render(<LevelEditorPage levelId={levelId} />)
    const before = levelOf(levelId)
    const title = field('Titel')
    fireEvent.keyDown(title, { key: 'Tab' })
    fireEvent.blur(title)
    expect(levelOf(levelId)).toBe(before)
  })

  it('PD-034 a question without an answer is an error of the check until it has one', () => {
    render(<LevelEditorPage levelId={levelId} />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Was tun die Lernenden?' }), {
      target: { value: 'predict' },
    })
    // The given program comes from „Ausprobieren“: a new program stops at once.
    expect(screen.getByText('Lösbarkeit bestätigt (Referenzlösung besteht alle Pflichtgärten)')).toBeVisible()
    fireEvent.change(screen.getByRole('combobox', { name: 'Art der Frage 1' }), {
      target: { value: 'stateAfter' },
    })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Schritt von Frage 1' }), {
      target: { value: '5' },
    })
    const check = screen.getByRole('region', { name: 'Prüfung des Levels' })
    expect(within(check).getByRole('listitem')).toHaveTextContent(/gibt es keine sichere Antwort/)
    expect(screen.getByRole('button', { name: 'Level exportieren' })).toBeDisabled()
    expect(screen.getByText('Lösbarkeit nicht bestätigt')).toBeVisible()
  })

  it('PD-012 the check of an acceptor level names the example word of an error', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<LevelEditorPage levelId={levelId} />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Lösungsweg' }), { target: { value: 'acceptor' } })
    const alphabet = screen.getByRole('combobox', { name: 'Zeichen im Beet' })
    fireEvent.change(alphabet, { target: { value: 'colours' } })
    fireEvent.click(screen.getByRole('button', { name: 'golden anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Als Nein-Wort hinzufügen' }))
    expect(screen.getByText('Das Level ist gültig.')).toBeVisible()
    // Back to one kind of blossom: the golden word no longer fits the alphabet.
    fireEvent.change(alphabet, { target: { value: 'blossom' } })
    const check = screen.getByRole('region', { name: 'Prüfung des Levels' })
    expect(within(check).getByRole('listitem')).toHaveTextContent(
      'Wort 3 Das Beispielwort enthält ein Zeichen, das nicht zum Alphabet des Levels gehört.',
    )
  })

  it('the check names the garden of an error and blocks the export', () => {
    act(() => {
      levelLibrary()
        .getState()
        .editCustom(levelId, (l) => addCriterion(l, 'main', { type: 'pandaAt', x: 20, y: 0 }))
    })
    render(<LevelEditorPage levelId={levelId} />)
    const check = screen.getByRole('region', { name: 'Prüfung des Levels' })
    expect(within(check).getByRole('listitem')).toHaveTextContent(
      'Hauptgarten Ein Erfolgskriterium verweist auf Feld (20 | 0) außerhalb des Gartens.',
    )
    expect(screen.getByRole('button', { name: 'Level exportieren' })).toBeDisabled()
    expect(
      screen.getByText(/^Exportieren ist erst möglich, wenn das Level keine Fehler mehr hat/),
    ).toBeVisible()
  })

  it('„Frühere Version“ opens the version list, which needs local storage', () => {
    render(<LevelEditorPage levelId={levelId} />)
    const versions = screen.getByRole('button', { name: 'Frühere Version' })
    expect(versions).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(versions)
    expect(versions).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('heading', { name: 'Frühere Versionen' })).toBeVisible()
    expect(screen.getByText('Frühere Versionen gibt es nur, wenn lokal gespeichert wird.')).toBeVisible()
  })

  it('exports the level as a file named after its title', async () => {
    render(<LevelEditorPage levelId={levelId} />)
    const downloads = captureDownloads('blob:level')
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Level exportieren' }))
      await vi.waitFor(() => {
        expect(downloads.files).toHaveLength(1)
      })
      expect(downloads.files[0]?.name).toBe('neues-level.pmlevel.json')
      const exported = JSON.parse(await (downloads.files[0]?.text ?? Promise.resolve('{}'))) as {
        id?: string
      }
      expect(exported.id).toBe(levelId)
      // The download link is revoked later, for browsers that start the download asynchronously.
      expect(downloads.revoke).not.toHaveBeenCalled()
      vi.runOnlyPendingTimers()
      expect(downloads.revoke).toHaveBeenCalledWith('blob:level')
    } finally {
      downloads.restore()
    }
  })
})

describe('LevelEditorPage: the world editor fallback', () => {
  it('shows the text alternative of the garden when it cannot be drawn', async () => {
    const levelId = levelLibrary().getState().createCustom()
    render(<LevelEditorPage levelId={levelId} />)
    await waitFor(() => {
      expect(
        screen.getByText(
          'Der Garten konnte nicht gezeichnet werden. Die Objektliste zeigt ihn trotzdem vollständig.',
        ),
      ).toBeVisible()
    })
  })
})
