// Example words of an acceptor level instead of world tabs (PD-012, concept §4.1, §2.3), and
// „Eigenes Wort testen“ to look for a counterexample.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LIMITS } from '../../core/limits'
import type { Level } from '../../core/types'
import { levelLibrary, levelSession, progress, projectLibrary, workspace } from '../../state/hooks'
import { CUSTOM_WORD_ID } from '../../state/level-session'
import { WordList } from './WordList'

let counter = 0
function acceptorLevel(fields: Partial<Level> = {}): Level {
  counter += 1
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `words-test-${String(counter)}`,
    revision: 1,
    mode: 'acceptor',
    metadata: { title: 'Wörter', description: 'Sag Ja zu jedem Bambus.', difficulty: 2 },
    testCases: [],
    acceptor: {
      alphabet: ['none', 'pink'],
      stage: 'classic',
      words: [
        { id: 'w1', word: ['pink', 'none'], expected: 'accept' },
        { id: 'w2', word: [], expected: 'reject' },
      ],
    },
    ...fields,
  }
}

function renderWords(level: Level, quiz = false) {
  levelLibrary().getState().putCustom(level)
  const s = levelSession(level.id)
  render(<WordList level={level} session={s.session} program={s.program} quiz={quiz} />)
  return s
}

const words = () => within(screen.getByRole('list', { name: 'Beispielwörter' })).getAllByRole('button')

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  workspace().dropAllLevelSessions()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
})

describe('WordList (PD-012)', () => {
  it('lists every word with its expected verdict and selects one by click', () => {
    const s = renderWords(acceptorLevel())
    const [first, second] = words()
    expect(first).toHaveAccessibleName(/^Bambus, Lücke\s*soll: Ja\s*– noch nicht getestet$/)
    expect(second).toHaveAccessibleName(/leeres Wort\s*soll: Nein\s*– noch nicht getestet$/)
    expect(words()[0]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(words()[1]!)
    expect(s.session.getState().selectedTestCaseId).toBe('w2')
    expect(words()[1]).toHaveAttribute('aria-pressed', 'true')
  })

  it('marks each word as passed or not after the words were tested', () => {
    const s = renderWords(acceptorLevel())
    act(() => {
      s.session.getState().testAll()
    })
    // The empty program says no to every word: right for the empty word only.
    expect(words()[0]).toHaveTextContent('✗')
    expect(words()[0]).toHaveTextContent('– nicht bestanden')
    expect(words()[1]).toHaveTextContent('✓')
    expect(words()[1]).toHaveTextContent('– bestanden')
  })

  it('in „Was passiert?“ shows only the words: their verdicts are what the questions ask (ADR-098)', () => {
    renderWords(acceptorLevel(), true)
    expect(words()).toHaveLength(2)
    expect(screen.queryByText(/soll:/)).toBeNull()
    expect(screen.queryByText('Eigenes Wort testen')).toBeNull()
  })

  it('„Lauf finden“ marks each word as found once its row holds a run to Ja (PD-079, PD-097)', () => {
    const pink = (id: string, from: string, to: string, symbol: 'none' | 'pink') => ({
      id,
      from,
      to,
      conditions: { blossomKind: symbol },
      actions: ['move' as const],
    })
    const base = acceptorLevel()
    const level: Level = {
      ...base,
      acceptor: {
        ...base.acceptor!,
        nondeterminism: 'nextStates',
        runView: 'choose',
        words: [{ id: 'w1', word: ['pink', 'none'], expected: 'accept' }],
      },
      task: {
        type: 'findRun',
        program: {
          kind: 'acceptor',
          startStateId: 'A',
          states: ['A', 'B', 'C'].map((id) => ({
            id,
            name: id,
            selectedSensors: ['blossomKind' as const],
            accepting: id === 'C',
          })),
          transitions: [
            pink('aB', 'A', 'A', 'pink'),
            pink('aBb', 'A', 'B', 'pink'),
            pink('bL', 'B', 'C', 'none'),
          ],
        },
      },
    }
    const s = renderWords(level)
    expect(words()[0]).toHaveAccessibleName(/Bambus, Lücke\s*Lauf zum Ja finden/)
    expect(screen.queryByText(/soll:/)).toBeNull()
    act(() => {
      s.session.getState().chooseRunStep({ kind: 'read', to: 'B' })
      s.session.getState().chooseRunStep({ kind: 'read', to: 'C' })
    })
    expect(words()[0]).toHaveAccessibleName(/Lauf zum Ja gefunden/)
  })

  it('„Finde alle Läufe“ counts the rows of each word (PD-088, PD-097)', () => {
    const pink = (id: string, from: string, to: string, symbol: 'none' | 'pink') => ({
      id,
      from,
      to,
      conditions: { blossomKind: symbol },
      actions: ['move' as const],
    })
    const base = acceptorLevel()
    const level: Level = {
      ...base,
      acceptor: {
        ...base.acceptor!,
        nondeterminism: 'nextStates',
        runView: 'choose',
        words: [{ id: 'w1', word: ['pink', 'none'], expected: 'accept' }],
      },
      task: {
        type: 'findRun',
        all: true,
        program: {
          kind: 'acceptor',
          startStateId: 'A',
          states: ['A', 'B', 'C'].map((id) => ({
            id,
            name: id,
            selectedSensors: ['blossomKind' as const],
            accepting: id === 'C',
          })),
          transitions: [
            pink('aL', 'A', 'A', 'none'),
            pink('aB', 'A', 'A', 'pink'),
            pink('aBb', 'A', 'B', 'pink'),
            pink('bL', 'B', 'C', 'none'),
          ],
        },
      },
    }
    const s = renderWords(level)
    const state = () => s.session.getState()
    expect(words()[0]).toHaveAccessibleName(/0 von 2 Läufen gefunden/)
    act(() => {
      state().chooseRunStep({ kind: 'read', to: 'B' })
      state().chooseRunStep({ kind: 'read', to: 'C' })
    })
    expect(words()[0]).toHaveAccessibleName(/1 von 2 Läufen gefunden/)
    act(() => {
      state().nextRun()
      state().chooseRunStep({ kind: 'read', to: 'A' })
      state().chooseRunStep({ kind: 'read', to: 'A' })
    })
    expect(words()[0]).toHaveAccessibleName(/Alle Läufe gefunden/)
  })

  it('renders nothing for a level with gardens instead of words', () => {
    const level: Level = {
      format: 'pandomat-level',
      schemaVersion: 1,
      id: 'words-test-gardens',
      revision: 1,
      metadata: { title: 'Gärten', description: 'Kein Wort.', difficulty: 1 },
      testCases: [
        {
          id: 'main',
          name: 'Hauptgarten',
          role: 'main',
          required: true,
          visibility: 'visible',
          world: {
            width: 3,
            height: 3,
            topology: 'torus',
            panda: { x: 0, y: 0, direction: 'east' },
            rocks: [],
            bonsais: [],
            blossoms: [],
          },
          successCriteria: { all: [{ type: 'haltedNormally' }] },
          maxSteps: 10,
        },
      ],
    }
    levelLibrary().getState().putCustom(level)
    const s = levelSession(level.id)
    const { container } = render(<WordList level={level} session={s.session} program={s.program} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('„Eigenes Wort testen“ (concept §2.3)', () => {
  it('builds a word symbol by symbol, deletes the last one and lays it into the bed', () => {
    const s = renderWords(acceptorLevel())
    const symbols = screen.getByRole('group', { name: 'Zeichen anhängen' })
    const remove = within(symbols).getByRole('button', { name: 'Letztes Zeichen löschen' })
    expect(remove).toBeDisabled()
    fireEvent.click(within(symbols).getByRole('button', { name: 'Bambus anhängen' }))
    fireEvent.click(within(symbols).getByRole('button', { name: 'Lücke anhängen' }))
    fireEvent.click(within(symbols).getByRole('button', { name: 'Bambus anhängen' }))
    expect(remove).toBeEnabled()
    fireEvent.click(remove)
    expect(screen.getByText('Bambus, Lücke', { selector: 'details > p' })).toBeInTheDocument()
    fireEvent.click(within(symbols).getByRole('button', { name: 'Dieses Wort ins Beet legen' }))
    expect(s.session.getState().customWord).toEqual(['pink', 'none'])
    expect(s.session.getState().selectedTestCaseId).toBe(CUSTOM_WORD_ID)
    // The own word is shown open while it is the one in the bed; no example word is selected.
    expect(screen.getByText('Eigenes Wort testen').closest('details')).toHaveAttribute('open')
    expect(words().every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it(`stops at ${String(LIMITS.wordLengthMax)} symbols`, () => {
    renderWords(acceptorLevel())
    const add = screen.getByRole('button', { name: 'Bambus anhängen' })
    for (let i = 0; i < LIMITS.wordLengthMax; i++) fireEvent.click(add)
    expect(add).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Lücke anhängen' })).toBeDisabled()
  })
})
