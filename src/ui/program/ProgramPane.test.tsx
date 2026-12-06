// Program pane: toolbar, keyboard undo/redo, rejections, the list of notes, help and run marks.
// Read-only given programs (PD-034) have no undo/redo and no „Zustand hinzufügen“, only a note.
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AcceptorContext } from '../../core/acceptor'
import type { Automaton, EditLocks, World } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { commit, createDocumentHistory } from '../../state/document-history'
import { ruleViews, type ProgramEditorStoreApi } from '../../state/hooks'
import type { RuleView } from '../../state/rule-views'
import { resetProgramHelpSeen } from '../../state/program-help'
import {
  createProgramEditorStore,
  currentAutomaton,
  initialProgramEditorState,
  type ProgramEditorState,
} from '../../state/program-editor'
import { createSimulationStore } from '../../state/simulation'
import { ProgramPane } from './ProgramPane'

const given: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Los', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 'STOP', conditions: {}, actions: ['move'] }],
}

function renderPane(extra: { readOnly?: boolean; locks?: EditLocks }) {
  const store = createProgramEditorStore({
    ...initialProgramEditorState(),
    history: createDocumentHistory({ automaton: given, layout: {} }),
    ...(extra.readOnly === undefined ? {} : { readOnly: extra.readOnly }),
    ...(extra.locks === undefined ? {} : { start: { automaton: given, locks: extra.locks } }),
  })
  const world = createWorld(4, 3)
  const simulation = createSimulationStore({
    world: () => world,
    automaton: () => currentAutomaton(store.getState()),
  })
  return render(<ProgramPane store={store} simulation={simulation} view="table" showHelp={false} />)
}

describe('program pane: read-only and locked programs (PD-034, ADR-096)', () => {
  it('a read-only program has no editing tools, only a note', () => {
    renderPane({ readOnly: true })
    expect(screen.getByText('Nur zum Ansehen: Dieses Programm ist vorgegeben.')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Zustand hinzufügen/ })).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('locked new states hide „Zustand hinzufügen“ but keep undo', () => {
    renderPane({ locks: { editable: ['actions'] } })
    expect(screen.queryByRole('button', { name: /Zustand hinzufügen/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeInTheDocument()
    expect(screen.queryByText('Nur zum Ansehen: Dieses Programm ist vorgegeben.')).toBeNull()
  })

  it('without flags the tools are all there', () => {
    renderPane({})
    expect(screen.getByRole('button', { name: /Zustand hinzufügen/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeInTheDocument()
  })
})

interface PaneOptions {
  readonly view?: 'table' | 'graph'
  readonly example?: boolean
  readonly showHelp?: boolean
  readonly helpAtStart?: boolean
  readonly world?: World
  readonly views?: readonly RuleView[]
}

function renderStore(store: ProgramEditorStoreApi, options: PaneOptions = {}) {
  const world = options.world ?? createWorld(4, 3)
  const simulation = createSimulationStore({
    world: () => world,
    automaton: () => currentAutomaton(store.getState()),
    acceptor: () => store.getState().acceptor,
  })
  const view = render(
    <ProgramPane
      store={store}
      simulation={simulation}
      view={options.view ?? 'table'}
      example={options.example ?? false}
      showHelp={options.showHelp ?? false}
      helpAtStart={options.helpAtStart ?? true}
      {...(options.views === undefined ? {} : { views: options.views })}
    />,
  )
  return { ...view, simulation }
}

const storeWith = (automaton: Automaton, extra: Partial<ProgramEditorState> = {}) =>
  createProgramEditorStore({
    ...initialProgramEditorState(extra.acceptor),
    history: createDocumentHistory({ automaton, layout: {} }),
    ...extra,
  })

const stateCount = (store: ProgramEditorStoreApi) => currentAutomaton(store.getState()).states.length

describe('program pane: undo and redo (ADR-038)', () => {
  it('the buttons follow the history: one edit, undo, redo', () => {
    const store = createProgramEditorStore()
    renderStore(store)
    const undo = screen.getByRole('button', { name: 'Rückgängig' })
    const redo = screen.getByRole('button', { name: 'Wiederholen' })
    expect(undo).toBeDisabled()
    expect(redo).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Zustand hinzufügen' }))
    expect(stateCount(store)).toBe(2)
    expect(undo).toBeEnabled()
    fireEvent.click(undo)
    expect(stateCount(store)).toBe(1)
    expect(redo).toBeEnabled()
    fireEvent.click(redo)
    expect(stateCount(store)).toBe(2)
    expect(redo).toBeDisabled()
  })

  it('Ctrl+Z undoes, Ctrl+Y and Ctrl+Shift+Z redo, ⌘ works as well; plain keys do nothing', () => {
    const store = createProgramEditorStore()
    renderStore(store)
    fireEvent.click(screen.getByRole('button', { name: 'Zustand hinzufügen' }))
    const target = screen.getByRole('button', { name: 'Rückgängig' })
    fireEvent.keyDown(target, { key: 'z' })
    expect(stateCount(store)).toBe(2)
    fireEvent.keyDown(target, { key: 'z', ctrlKey: true })
    expect(stateCount(store)).toBe(1)
    fireEvent.keyDown(target, { key: 'y', ctrlKey: true })
    expect(stateCount(store)).toBe(2)
    fireEvent.keyDown(target, { key: 'Z', metaKey: true })
    expect(stateCount(store)).toBe(1)
    fireEvent.keyDown(target, { key: 'Z', ctrlKey: true, shiftKey: true })
    expect(stateCount(store)).toBe(2)
  })

  it('leaves Ctrl+Z to a text field while a name is typed', () => {
    const store = createProgramEditorStore()
    renderStore(store)
    fireEvent.click(screen.getByRole('button', { name: 'Zustand hinzufügen' }))
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name von „Zustand 2“' }), {
      key: 'z',
      ctrlKey: true,
    })
    expect(stateCount(store)).toBe(2)
  })

  it('PD-034 a read-only program ignores Ctrl+Z even with a history', () => {
    const second = { ...given, states: [...given.states, { id: 's2', name: 'Zwei', selectedSensors: [] }] }
    const history = commit(createDocumentHistory({ automaton: given, layout: {} }), {
      automaton: second,
      layout: {},
    })
    const store = createProgramEditorStore({ ...initialProgramEditorState(), history, readOnly: true })
    const { container } = renderStore(store)
    const pane = container.querySelector<HTMLElement>('.program-pane')
    if (pane === null) throw new Error('no pane')
    fireEvent.keyDown(pane, { key: 'z', ctrlKey: true })
    expect(stateCount(store)).toBe(2)
  })
})

describe('program pane: rejections and notes', () => {
  it('a refused edit says why until „Hinweis schließen“', () => {
    const store = createProgramEditorStore()
    renderStore(store)
    const name = screen.getByRole('textbox', { name: 'Name von „Zustand 1“' })
    fireEvent.change(name, { target: { value: '   ' } })
    fireEvent.keyDown(name, { key: 'Enter' })
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText('Grenze überschritten')).toBeVisible()
    expect(currentAutomaton(store.getState()).states[0]?.name).toBe('Zustand 1')
    fireEvent.click(within(alert).getByRole('button', { name: 'Hinweis schließen' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('lists errors and warnings with names; „Anzeigen“ selects the state, not the whole program', () => {
    // An older file: both rules of „Suchen“ apply always, the stop is never reached, „Insel“ is cut off.
    const broken: Automaton = {
      startStateId: 's1',
      states: [
        { id: 's1', name: 'Suchen', selectedSensors: [] },
        { id: 's2', name: 'Insel', selectedSensors: [] },
      ],
      transitions: [
        { id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['move'] },
        { id: 't2', from: 's1', to: 's1', conditions: {}, actions: ['turnLeft'] },
        { id: 't3', from: 's2', to: 'STOP', conditions: {}, actions: [] },
      ],
    }
    const store = storeWith(broken)
    const { container } = renderStore(store)
    const notes = container.querySelector('details.diagnostics-summary')
    if (!(notes instanceof HTMLElement)) throw new Error('no notes')
    expect(notes).toHaveAttribute('open')
    expect(within(notes).getByText(/^Hinweise zum Programm/)).toHaveTextContent(
      'Hinweise zum Programm: 1 Fehler, 2 Warnungen',
    )
    const items = within(notes).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual([
      'Fehler: Regeln überschneiden sich Die Regeln Regel 1 in „Suchen“ und Regel 2 in „Suchen“ können gleichzeitig zutreffen. In jeder Situation darf nur eine Regel passen. Anzeigen',
      'Warnung: Zustand nicht erreichbar Dieser Zustand wird vom Startzustand aus nie erreicht. Anzeigen',
      'Warnung: Programm endet nie Keine erreichbare Regel führt zum Stopp-Zustand. Das Programm kann nicht normal enden. ',
    ])
    fireEvent.click(within(items[1] ?? notes).getByRole('button', { name: 'Anzeigen' }))
    expect(store.getState().selection).toEqual({ kind: 'state', id: 's2' })
  })

  it('a program without notes says so and keeps the notes folded', () => {
    const { container } = renderStore(storeWith(given))
    const notes = container.querySelector('details.diagnostics-summary')
    expect(notes).not.toHaveAttribute('open')
    expect(screen.getByText(/^Hinweise zum Programm/)).toHaveTextContent(
      'Hinweise zum Programm: 0 Fehler, 0 Warnungen',
    )
    expect(screen.getByText('Keine Fehler oder Warnungen.')).toBeInTheDocument()
  })

  it('ADR-046 an example shows only the editor: no notes and no help', () => {
    renderStore(storeWith(given), { example: true, showHelp: true })
    expect(screen.queryByText(/^Hinweise zum Programm/)).toBeNull()
    expect(screen.queryByText('Hilfe: So baust du ein Programm')).toBeNull()
    expect(screen.getByRole('button', { name: 'Zustand hinzufügen' })).toBeInTheDocument()
  })
})

describe('program pane: help (ADR-044, ADR-048)', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    resetProgramHelpSeen()
  })

  const help = (summary: string) => screen.getByText(summary).closest('details')

  it('a new program gets the program help, open at first', () => {
    renderStore(createProgramEditorStore(), { showHelp: true })
    expect(help('Hilfe: So baust du ein Programm')).toHaveAttribute('open')
  })

  it('PD-013 stays folded where a tutorial leads, and once the program does something', () => {
    const { unmount } = renderStore(createProgramEditorStore(), { showHelp: true, helpAtStart: false })
    expect(help('Hilfe: So baust du ein Programm')).not.toHaveAttribute('open')
    unmount()
    renderStore(storeWith(given), { showHelp: true })
    expect(help('Hilfe: So baust du ein Programm')).not.toHaveAttribute('open')
  })

  it('an acceptor gets the acceptor help', () => {
    const context: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional' }
    renderStore(createProgramEditorStore(initialProgramEditorState(context)), { showHelp: true })
    expect(screen.getByText('Hilfe: So baust du einen Akzeptor')).toBeVisible()
    expect(screen.getByText(/^Ohne Falle: Als Folgezustand kannst du/)).toBeInTheDocument()
    expect(screen.queryByText('Hilfe: So baust du ein Programm')).toBeNull()
  })
})

describe('program pane: acceptors and the views of their rules (PD-012, PD-076)', () => {
  const acceptor = (trap: 'required' | 'optional' = 'required') =>
    createProgramEditorStore(initialProgramEditorState({ alphabet: ['none', 'pink'], trap }))
  const group = () => screen.getByRole('group', { name: 'Regeln anzeigen' })
  const viewButton = (name: string) => within(group()).getByRole('button', { name: new RegExp(`^${name}`) })

  afterEach(() => {
    act(() => {
      ruleViews().setState({ chosen: undefined, hidden: [], tried: [], later: [] })
    })
    localStorage.clear()
  })

  it('starts „Mit Sensoren“; the other views carry „neu“ until tried, and the choice sticks', () => {
    const { unmount } = renderStore(acceptor())
    expect(screen.getByRole('list', { name: 'Regeln deines Akzeptors' })).toBeInTheDocument()
    expect(viewButton('Mit Sensoren')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('columnheader', { name: 'Auf Bambus' })).toBeInTheDocument()
    expect(viewButton('Mit Zeichen')).toHaveTextContent('Mit Zeichenneu')
    expect(viewButton('Kurz')).toHaveTextContent('Kurzneu')
    fireEvent.click(viewButton('Mit Zeichen'))
    expect(viewButton('Mit Zeichen')).toHaveAttribute('aria-pressed', 'true')
    expect(viewButton('Mit Zeichen')).toHaveTextContent(/^Mit Zeichen$/)
    expect(screen.getByRole('columnheader', { name: 'Zeichen' })).toBeInTheDocument()
    fireEvent.click(viewButton('Kurz'))
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getAllByText('bei Lücke').length).toBeGreaterThan(0)
    expect(ruleViews().getState()).toMatchObject({ chosen: 'short', tried: ['symbols', 'short'] })
    expect(localStorage.getItem('pandomat:acceptor-view')).toBe('short')
    unmount()
    // Another acceptor of the profile shows the view last chosen.
    renderStore(acceptor())
    expect(viewButton('Kurz')).toHaveAttribute('aria-pressed', 'true')
  })

  it('the panda invites to try a new view; „Später“ hides the invitation, „neu“ stays', () => {
    renderStore(acceptor(), { views: ['sensors', 'symbols'] })
    const invitation = () => screen.queryByRole('complementary', { name: 'Neu: „Mit Zeichen“.' })
    expect(invitation()).toBeVisible()
    // A new view is never chosen by force.
    expect(viewButton('Mit Sensoren')).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Später' }))
    expect(invitation()).toBeNull()
    expect(viewButton('Mit Zeichen')).toHaveTextContent('neu')
    act(() => {
      ruleViews().setState({ later: [] })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Ausprobieren' }))
    expect(viewButton('Mit Zeichen')).toHaveAttribute('aria-pressed', 'true')
    expect(invitation()).toBeNull()
  })

  it('an example, such as the given automaton beside a task, does not repeat the invitation', () => {
    renderStore(acceptor(), { views: ['sensors', 'symbols'], example: true })
    expect(screen.queryByRole('complementary', { name: 'Neu: „Mit Zeichen“.' })).toBeNull()
    expect(viewButton('Mit Zeichen')).toHaveTextContent('neu')
  })

  it('„⋯“ hides the current view; with one view left the whole switch disappears', () => {
    renderStore(acceptor(), { views: ['sensors', 'symbols'] })
    fireEvent.click(screen.getByTitle('Mehr zu den Ansichten'))
    expect(
      screen.getByText('Wieder einblenden kannst du sie in den Einstellungen unter „Darstellung“.'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '„Mit Sensoren“ ausblenden' }))
    expect(ruleViews().getState().hidden).toEqual(['sensors'])
    expect(screen.queryByRole('group', { name: 'Regeln anzeigen' })).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'Zeichen' })).toBeInTheDocument()
  })

  it('one view offered: no switch; a level that offers only hidden views shows its newest one', () => {
    act(() => {
      ruleViews().getState().choose('short')
      ruleViews().getState().hide('sensors')
    })
    renderStore(acceptor(), { views: ['sensors'] })
    expect(screen.queryByRole('group', { name: 'Regeln anzeigen' })).toBeNull()
    expect(screen.getByRole('columnheader', { name: 'Felsen vorne' })).toBeInTheDocument()
  })
})

describe('program pane: marks of the run (PD-049)', () => {
  /** Walks south in „Los“ until the run is stopped by hand. */
  const loop: Automaton = {
    startStateId: 's1',
    states: [{ id: 's1', name: 'Los', selectedSensors: [] }],
    transitions: [{ id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['move'] }],
  }

  it('marks the active state and the rule just used after a step', () => {
    const store = storeWith(loop)
    const { container, simulation } = renderStore(store)
    expect(screen.queryByText('aktiv')).toBeNull()
    act(() => {
      simulation.getState().stepForward()
    })
    expect(container.querySelector('[data-state-id="s1"]')).toHaveClass('is-active')
    expect(screen.getByText('aktiv')).toBeVisible()
    expect(screen.getByText('zuletzt ausgeführt')).toBeVisible()
  })

  it('a step blocked by a rock marks its rule and the action that failed', () => {
    const world = { ...createWorld(4, 3), rocks: [{ x: 1, y: 2 }] }
    const store = storeWith(loop)
    const { simulation } = renderStore(store, { world })
    act(() => {
      simulation.getState().stepForward()
    })
    expect(screen.getByText('hier ging es schief')).toBeVisible()
    expect(screen.getByText('ging nicht')).toBeVisible()
    expect(screen.queryByText('zuletzt ausgeführt')).toBeNull()
  })
})
