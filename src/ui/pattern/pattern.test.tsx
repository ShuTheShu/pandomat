// Patterns in the UI (PD-081): the editor by keyboard and palette with errors in words, the
// tiles that light up while the panda reads, the given pattern, and the texts of the checks.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { wordWorld } from '../../core/acceptor'
import { error } from '../../core/diagnostics'
import type { Level } from '../../core/types'
import { createProgramEditorStore, currentProgram, patternProgram } from '../../state/program-editor'
import { programEditorStateFrom } from '../../state/projects'
import { createSimulationStore } from '../../state/simulation'
import { describeDiagnostic } from '../program/labels'
import { GivenPattern } from './GivenPattern'
import { LevelPattern, levelPatterns } from './LevelPattern'
import { PatternEditor } from './PatternEditor'
import { differsText, patternErrorText, wordOfLetters } from './pattern-text'
import { PatternShown } from './PatternShown'
import { patternSpoken } from './PatternTiles'

const context = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'nextStates' } as const

afterEach(() => {
  cleanup()
})

const editorStore = (text = '') =>
  createProgramEditorStore(programEditorStateFrom(patternProgram(text, context), context))

const simulationFor = (store: ReturnType<typeof editorStore>, word: readonly ('none' | 'pink')[]) =>
  createSimulationStore({
    world: () => wordWorld(word),
    automaton: () => currentProgram(store.getState()).automaton,
    acceptor: () => context,
  })

describe('PatternEditor', () => {
  it('types tokens at the cursor by keyboard, moves the cursor and deletes', () => {
    const store = editorStore()
    render(<PatternEditor store={store} alphabet={context.alphabet} />)
    const row = screen.getByRole('textbox', { name: /Dein Muster/ })
    for (const key of ['(', 'b', 'L', ')', '*']) fireEvent.keyDown(row, { key })
    expect(currentProgram(store.getState()).pattern).toBe('(BL)*')
    // A letter the beds do not have is not typed: W is not in „Lücke, Bambus“.
    fireEvent.keyDown(row, { key: 'w' })
    expect(currentProgram(store.getState()).pattern).toBe('(BL)*')
    fireEvent.keyDown(row, { key: 'Home' })
    fireEvent.keyDown(row, { key: 'Delete' })
    expect(currentProgram(store.getState()).pattern).toBe('BL)*')
    fireEvent.keyDown(row, { key: 'End' })
    fireEvent.keyDown(row, { key: 'ArrowLeft' })
    fireEvent.keyDown(row, { key: 'Backspace' })
    expect(currentProgram(store.getState()).pattern).toBe('BL*')
    fireEvent.keyDown(row, { key: 'ArrowRight' })
    fireEvent.keyDown(row, { key: '|' })
    expect(currentProgram(store.getState()).pattern).toBe('BL*|')
    // Modifier keys stay with the browser.
    fireEvent.keyDown(row, { key: 'b', ctrlKey: true })
    expect(currentProgram(store.getState()).pattern).toBe('BL*|')
    expect(row).toHaveAccessibleName('Dein Muster, Schreibmarke nach 4 von 4 Kacheln')
  })

  it('builds a pattern with the palette and says what is missing, without blocking', () => {
    const store = editorStore()
    render(<PatternEditor store={store} alphabet={context.alphabet} />)
    const palette = screen.getByRole('group', { name: 'Muster bauen' })
    fireEvent.click(within(palette).getByRole('button', { name: /Bambus/ }))
    fireEvent.click(within(palette).getByRole('button', { name: /oder/ }))
    expect(screen.getByRole('status')).toHaveTextContent('Nach „oder“ fehlt etwas.')
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
    fireEvent.click(within(palette).getByRole('button', { name: /Lücke/ }))
    fireEvent.click(within(palette).getByRole('button', { name: /beliebig oft/ }))
    expect(currentProgram(store.getState()).pattern).toBe('B|L*')
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('textbox')).toHaveTextContent('Muster: Bambus, oder, Lücke, beliebig oft')
    for (const name of ['Klammer auf', 'Klammer zu'])
      fireEvent.click(within(palette).getByRole('button', { name }))
    expect(currentProgram(store.getState()).pattern).toBe('B|L*()')
    expect(screen.getByRole('status')).toHaveTextContent('Zwischen den Klammern fehlt etwas.')
  })

  it('moves the cursor and deletes with the tools, and undoes and redoes as one program', () => {
    const store = editorStore('BL')
    render(<PatternEditor store={store} alphabet={context.alphabet} />)
    const tools = screen.getByRole('group', { name: 'Dein Muster' })
    expect(within(tools).getByRole('button', { name: 'Schreibmarke nach rechts' })).toBeDisabled()
    fireEvent.click(within(tools).getByRole('button', { name: 'Schreibmarke nach links' }))
    fireEvent.click(within(tools).getByRole('button', { name: /Löschen/ }))
    expect(currentProgram(store.getState()).pattern).toBe('L')
    fireEvent.click(within(tools).getByRole('button', { name: 'Schreibmarke nach rechts' }))
    expect(within(tools).getByRole('button', { name: 'Schreibmarke nach rechts' })).toBeDisabled()
    fireEvent.click(within(tools).getByRole('button', { name: /Rückgängig/ }))
    expect(currentProgram(store.getState()).pattern).toBe('BL')
    fireEvent.click(within(tools).getByRole('button', { name: /Wiederholen/ }))
    expect(currentProgram(store.getState()).pattern).toBe('L')
  })

  it('an empty pattern is no error yet, but says so in the error text', () => {
    render(<PatternEditor store={editorStore()} alphabet={context.alphabet} />)
    expect(screen.queryByRole('status')).toBeNull()
    expect(patternErrorText('', context.alphabet)).toBe('Das Muster ist noch leer.')
    expect(patternErrorText('B', context.alphabet)).toBeUndefined()
  })
})

describe('lit tiles while the panda reads', () => {
  it('lights the tiles the last symbol may have been and names them', () => {
    const store = editorStore('(B|L)*LB')
    const simulation = simulationFor(store, ['none', 'pink'])
    const { container } = render(
      <PatternShown pattern="(B|L)*LB" alphabet={context.alphabet} simulation={simulation} />,
    )
    expect(screen.queryByRole('status')).toBeNull()
    act(() => {
      simulation.getState().stepForward()
    })
    expect(screen.getByRole('status')).toHaveTextContent('Leuchtet: Stelle 2, Stelle 3')
    const lit = [...container.querySelectorAll('.pattern-tile.is-lit .pattern-tile-number')].map(
      (n) => n.textContent,
    )
    expect(lit).toEqual(['2', '3'])
    act(() => {
      simulation.getState().stepForward()
    })
    expect(screen.getByRole('status')).toHaveTextContent('Leuchtet: Stelle 1, Stelle 4')
  })

  it('says when no place is lit any more', () => {
    const store = editorStore('BL')
    const simulation = simulationFor(store, ['none'])
    render(<PatternShown pattern="BL" alphabet={context.alphabet} simulation={simulation} />)
    act(() => {
      simulation.getState().stepForward()
    })
    expect(screen.getByRole('status')).toHaveTextContent('Keine Stelle leuchtet.')
  })

  it('the run of an unfinished pattern does not start: the reason is the pattern', () => {
    const store = editorStore('B|')
    const simulation = createSimulationStore({
      world: () => wordWorld(['pink']),
      automaton: () => currentProgram(store.getState()).automaton,
      acceptor: () => context,
      blocked: () => [
        error('PATTERN_INCOMPLETE', { kind: 'automaton' }, { reason: 'missingAfterOr', at: 1 }),
      ],
    })
    simulation.getState().stepForward()
    expect(simulation.getState().run).toBeUndefined()
    const [blocked] = simulation.getState().startErrors
    expect(
      blocked === undefined
        ? ''
        : describeDiagnostic(currentProgram(store.getState()).automaton, blocked).detail,
    ).toBe('Nach „oder“ fehlt etwas. Erst wenn das Muster fertig ist, kann der Panda es lesen.')
  })
})

describe('pattern levels', () => {
  const level = (fields: Partial<Level>): Level =>
    ({
      id: 'x',
      acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
      ...fields,
    }) as unknown as Level

  it('know whether the learner writes a pattern or reads one or two', () => {
    expect(levelPatterns(level({}))).toBeUndefined()
    const write = level({
      acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [], writePattern: 'B*' },
    })
    expect(levelPatterns(write)).toEqual({ kind: 'write' })
  })

  it('show two patterns with their names, lit only on the side the world shows', () => {
    const store = editorStore('B')
    const simulation = simulationFor(store, ['pink'])
    const distinguish = level({
      task: { type: 'distinguish', names: ['Mia', 'Tom'], programs: [], patterns: ['B', 'B*'] },
    } as unknown as Partial<Level>)
    render(<LevelPattern level={distinguish} program={store} simulation={simulation} side={1} />)
    expect(screen.getByRole('heading', { name: 'Muster von Mia' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Muster von Tom' })).toBeInTheDocument()
    act(() => {
      simulation.getState().stepForward()
    })
    // Only Tom's pattern follows the run.
    expect(screen.getAllByRole('status')).toHaveLength(1)
  })

  it('the given pattern stands beside the task, read-only and spoken in words', () => {
    const given = level({
      acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [], givenPattern: '(BL)*' },
    } as unknown as Partial<Level>)
    render(<GivenPattern level={given} />)
    const section = screen.getByRole('region', { name: 'Gegebenes Muster' })
    expect(section).toHaveTextContent('Muster: Klammer auf, Bambus, Lücke, Klammer zu, beliebig oft')
    expect(within(section).queryByRole('textbox')).toBeNull()
    cleanup()
    const { container } = render(<GivenPattern level={level({})} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('texts of the checks', () => {
  it('name the shortest differing word in both directions, and the empty word', () => {
    expect(differsText('BLB', true)).toBe(
      'Dein Muster passt auf „Bambus, Lücke, Bambus“ – das Wort gehört aber nicht zur Sprache.',
    )
    expect(differsText('L', false)).toBe('Zur Sprache gehört „Lücke“, aber dein Muster passt nicht darauf.')
    expect(differsText('', true)).toBe(
      'Dein Muster passt auf das leere Wort – das Wort gehört aber nicht zur Sprache.',
    )
    expect(wordOfLetters('BLW')).toEqual(['pink', 'none', 'white'])
    expect(patternSpoken([], context.alphabet)).toBe('Noch leer')
  })
})
