// „Sprache und Beispielwörter“ of an acceptor level (PD-012, concept §5.6): alphabet, level rule,
// notation and the example words with their expected verdicts.
import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import type { Diagnostic } from '../../core/diagnostics'
import { createLevel, setLevelKind, setTaskChoice, type LevelEdit } from '../../core/level-commands'
import type { Automaton, Level } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { WordsEditor } from './WordsEditor'

const program = createLevel('own', 'Eigenes Level', 'Hauptgarten', createWorld(5, 3))
/** A new acceptor level starts with the empty word (Ja) and one blossom (Nein). */
const acceptorLevel = setLevelKind(program, 'acceptor', 'Hauptgarten', createWorld(8, 8))

/** The editor on a level kept in React state, like the level editor page does through the library. */
function renderWords(initial: Level) {
  const state: { level: Level; rejections: Diagnostic[] } = { level: initial, rejections: [] }
  function Harness() {
    const [level, setLevel] = useState(initial)
    const edit = (fn: (l: Level) => LevelEdit) => {
      const result = fn(state.level)
      if (!result.ok) {
        state.rejections.push(result.diagnostic)
        return
      }
      state.level = result.level
      setLevel(result.level)
    }
    return <WordsEditor level={level} edit={edit} />
  }
  const view = render(<Harness />)
  return { ...view, state }
}

const words = (level: Level) => level.acceptor?.words.map((w) => [w.word.join(' '), w.expected]) ?? []
const list = () => {
  const element = document.querySelector<HTMLElement>('.word-edit-list')
  if (element === null) throw new Error('no word list')
  return element
}

describe('WordsEditor: example words (PD-012)', () => {
  it('lists the words with their verdicts; the first one is the main word', () => {
    const { state } = renderWords(acceptorLevel)
    expect(screen.getByRole('heading', { name: 'Beispielwörter (2 von höchstens 63)' })).toBeVisible()
    const items = within(list()).getAllByRole('listitem')
    // Spelled out, not „(leer)“, so it is never mistaken for the symbol „Lücke“ (PD-070).
    expect(within(items[0] ?? list()).getAllByText('leeres Wort')).not.toHaveLength(0)
    expect(within(items[0] ?? list()).getByText('Hauptwort')).toBeVisible()
    expect(screen.getByRole('combobox', { name: 'Erwartetes Urteil für Wort 1' })).toHaveValue('accept')
    expect(screen.getByRole('combobox', { name: 'Erwartetes Urteil für Wort 2' })).toHaveValue('reject')
    fireEvent.click(screen.getByRole('button', { name: 'Wort 2 als Hauptwort' }))
    expect(words(state.level)).toEqual([
      ['pink', 'reject'],
      ['', 'accept'],
    ])
    expect(
      within(within(list()).getAllByRole('listitem')[0] ?? list()).getByText('Bambus'),
    ).toBeInTheDocument()
  })

  it('changes a verdict and deletes words, but never the last one', () => {
    const { state } = renderWords(acceptorLevel)
    fireEvent.change(screen.getByRole('combobox', { name: 'Erwartetes Urteil für Wort 2' }), {
      target: { value: 'accept' },
    })
    expect(words(state.level)[1]).toEqual(['pink', 'accept'])
    fireEvent.click(screen.getByRole('button', { name: 'Wort 2 löschen' }))
    expect(words(state.level)).toEqual([['', 'accept']])
    expect(screen.getByRole('button', { name: 'Wort 1 löschen' })).toBeDisabled()
  })

  it('builds a new word symbol by symbol and adds it as a Ja-Wort or a Nein-Wort', () => {
    const { state } = renderWords(acceptorLevel)
    const removeLast = screen.getByRole('button', { name: 'Letztes Zeichen löschen' })
    expect(removeLast).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Bambus anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lücke anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lücke anhängen' }))
    fireEvent.click(removeLast)
    expect(screen.getByText('Bambus, Lücke')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Als Ja-Wort hinzufügen' }))
    expect(words(state.level).at(-1)).toEqual(['pink none', 'accept'])
    expect(state.level.acceptor?.words.at(-1)?.id).toBe('w3')
    // The draft starts over after adding.
    expect(removeLast).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Lücke anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Als Nein-Wort hinzufügen' }))
    expect(words(state.level).at(-1)).toEqual(['none', 'reject'])
  })

  it('refuses a word that is already in the list', () => {
    const { state } = renderWords(acceptorLevel)
    fireEvent.click(screen.getByRole('button', { name: 'Bambus anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Als Ja-Wort hinzufügen' }))
    expect(state.rejections.map((d) => d.code)).toEqual(['DUPLICATE_WORD'])
    expect(words(state.level)).toHaveLength(2)
  })

  it('a word has at most 40 symbols: then the symbol buttons are disabled', () => {
    renderWords(acceptorLevel)
    const blossom = screen.getByRole('button', { name: 'Bambus anhängen' })
    for (let i = 0; i < 40; i++) fireEvent.click(blossom)
    expect(blossom).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Lücke anhängen' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Letztes Zeichen löschen' }))
    expect(blossom).toBeEnabled()
  })
})

describe('WordsEditor: alphabet, level rule and notation', () => {
  it('with two colours the symbols are „grün“ and „golden“ and words are generated up to length 3', () => {
    const { state } = renderWords(acceptorLevel)
    const upTo = screen.getByRole('combobox', { name: 'Alle Wörter bis Länge' })
    expect([...upTo.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['1', '2', '3', '4', '5'])
    fireEvent.change(screen.getByRole('combobox', { name: 'Zeichen im Beet' }), {
      target: { value: 'colours' },
    })
    expect(state.level.acceptor?.alphabet).toEqual(['none', 'pink', 'white'])
    expect(screen.getByRole('button', { name: 'grün anhängen' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'golden anhängen' })).toBeInTheDocument()
    expect([...upTo.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['1', '2', '3'])
    // The chosen length 3 (default) stays within the smaller range.
    expect(upTo).toHaveValue('3')
    fireEvent.change(upTo, { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Fehlende Wörter ergänzen' }))
    // „Lücke“ and „golden“ are new and wait for their verdict as „Nein“.
    expect(words(state.level)).toEqual([
      ['', 'accept'],
      ['pink', 'reject'],
      ['none', 'reject'],
      ['white', 'reject'],
    ])
    fireEvent.change(screen.getByRole('combobox', { name: 'Zeichen im Beet' }), {
      target: { value: 'blossom' },
    })
    expect(state.level.acceptor?.alphabet).toEqual(['none', 'pink'])
  })

  it('sets the level rule and the notation of the language', () => {
    const { state } = renderWords(acceptorLevel)
    const rule = screen.getByRole('combobox', { name: 'Nein sagen' })
    expect([...rule.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Mit Falle',
      'Ohne Falle („Nein“ als Folgezustand)',
    ])
    expect(rule).toHaveValue('required')
    // „Ohne Falle“ is stored as the stage „classic“ (ADR-133).
    fireEvent.change(rule, { target: { value: 'optional' } })
    expect(state.level.acceptor?.stage).toBe('classic')
    fireEvent.change(rule, { target: { value: 'required' } })
    expect(state.level.acceptor?.stage).toBe('explicit')
    const notation = screen.getByRole('textbox', { name: 'Schreibweise der Sprache (nur zur Anzeige)' })
    fireEvent.change(notation, { target: { value: ' Bambus* ' } })
    fireEvent.keyDown(notation, { key: 'Enter' })
    expect(state.level.metadata.languageNotation).toBe('Bambus*')
  })

  it('shows nothing for a level that is not an acceptor', () => {
    const { container } = renderWords(program)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('WordsEditor: several runs (PD-079)', () => {
  it('„Art des Automaten“ fixes „Ohne Falle“ and offers the start view of the runs', () => {
    const { state } = renderWords(acceptorLevel)
    expect(screen.queryByRole('combobox', { name: 'Ansicht der Läufe am Anfang' })).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: 'Art des Automaten' }), {
      target: { value: 'jumps' },
    })
    expect(state.level.acceptor).toMatchObject({ nondeterminism: 'jumps', stage: 'classic' })
    const trap = screen.getByRole('combobox', { name: 'Nein sagen' })
    expect(trap).toBeDisabled()
    expect(trap).toHaveAccessibleDescription('Mit mehreren Folgezuständen gilt „Ohne Falle“.')
    const view = screen.getByRole('combobox', { name: 'Ansicht der Läufe am Anfang' })
    expect(view).toHaveValue('all')
    fireEvent.change(view, { target: { value: 'choose' } })
    expect(state.level.acceptor?.runView).toBe('choose')
    fireEvent.change(screen.getByRole('combobox', { name: 'Art des Automaten' }), {
      target: { value: 'deterministic' },
    })
    expect(state.level.acceptor?.nondeterminism).toBeUndefined()
    expect(state.level.acceptor?.runView).toBeUndefined()
    expect(screen.getByRole('combobox', { name: 'Nein sagen' })).toBeEnabled()
  })

  it('„Lauf finden“ cannot go back to one next state per symbol', () => {
    const find = setTaskChoice(acceptorLevel, 'findRun', {
      kind: 'acceptor',
      startStateId: 'a',
      states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [],
    })
    renderWords(find)
    expect(screen.getByRole('option', { name: 'Ein Folgezustand je Zeichen' })).toBeDisabled()
  })
  it('„Zustandstabelle“ has no example words; with an NFA always several runs (PD-083, PD-087)', () => {
    const guess = (to: string) =>
      ({ id: `a-${to}`, from: 'a', to, conditions: { blossomKind: 'pink' }, actions: ['move'] }) as const
    const nfa = setTaskChoice(acceptorLevel, 'stateTable', {
      kind: 'acceptor',
      startStateId: 'a',
      states: [
        { id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: false },
        { id: 'b', name: 'B', selectedSensors: ['blossomKind'], accepting: true },
      ],
      transitions: [guess('a'), guess('b')],
    })
    const { unmount } = renderWords(nfa)
    expect(screen.getByRole('option', { name: 'Ein Folgezustand je Zeichen' })).toBeDisabled()
    expect(screen.queryByRole('heading', { name: /^Beispielwörter/ })).toBeNull()
    expect(document.querySelector('.word-edit-list')).toBeNull()
    unmount()
    const dfa = setTaskChoice(acceptorLevel, 'stateTable', {
      kind: 'acceptor',
      startStateId: 'a',
      states: [{ id: 'a', name: 'A', selectedSensors: ['blossomKind'], accepting: true }],
      transitions: [],
    })
    renderWords(dfa)
    expect(screen.getByRole('option', { name: 'Ein Folgezustand je Zeichen' })).toBeEnabled()
  })
})

describe('WordsEditor: „Mitlaufen“ (PD-085)', () => {
  /** Even number of bamboos: Ja. */
  const even: Automaton = {
    kind: 'acceptor',
    startStateId: 'g',
    states: [
      { id: 'g', name: 'gerade', selectedSensors: ['blossomKind'], accepting: true },
      { id: 'u', name: 'ungerade', selectedSensors: ['blossomKind'], accepting: false },
    ],
    transitions: [
      { id: 'g0', from: 'g', to: 'g', conditions: { blossomKind: 'none' }, actions: ['move'] },
      { id: 'g1', from: 'g', to: 'u', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'u0', from: 'u', to: 'u', conditions: { blossomKind: 'none' }, actions: ['move'] },
      { id: 'u1', from: 'u', to: 'g', conditions: { blossomKind: 'pink' }, actions: ['move'] },
    ],
  }

  it('the verdicts come from the given automaton: shown, not chosen', () => {
    const { state } = renderWords(setTaskChoice(acceptorLevel, 'followRun', even))
    expect(screen.queryByRole('combobox', { name: /^Erwartetes Urteil/ })).toBeNull()
    const items = within(list()).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('soll: Ja')
    expect(items[1]).toHaveTextContent('soll: Nein')
    expect(screen.queryByRole('button', { name: 'Als Ja-Wort hinzufügen' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Bambus anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lücke anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bambus anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Wort hinzufügen' }))
    expect(words(state.level).at(-1)).toEqual(['pink none pink', 'accept'])
    fireEvent.click(screen.getByRole('button', { name: 'Lücke anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bambus anhängen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Wort hinzufügen' }))
    expect(words(state.level).at(-1)).toEqual(['none pink', 'reject'])
  })
})
