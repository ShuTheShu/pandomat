// State diagram (ADR-009, ADR-039, PD-061): React Flow renders in jsdom once ResizeObserver and
// DOMMatrixReadOnly exist and elements report a size, so nodes count as measured and the rule
// lines and labels are drawn. Layout and fitting (ADR-125) need a real browser (E2E).
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useMemo } from 'react'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AcceptorContext } from '../../core/acceptor'
import type { Automaton, EditLocks } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { acceptorView } from '../../state/rule-views'
import { createDocumentHistory } from '../../state/document-history'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import {
  createProgramEditorStore,
  currentAutomaton,
  currentProgram,
  initialProgramEditorState,
  isAutoLayout,
  layoutOf,
  programReport,
  type ProgramEditorState,
} from '../../state/program-editor'
import { createSimulationStore } from '../../state/simulation'
import { ProgramGraph } from './ProgramGraph'
import { ProgramPane } from './ProgramPane'
import { TransitionTable, type ActiveMarks } from './TransitionTable'

/** Reports a size for every observed element, after React Flow has set up its store. */
class ResizeObserverStub {
  private readonly callback: ResizeObserverCallback
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback
  }
  observe(target: Element) {
    setTimeout(() => {
      this.callback(
        [{ target, contentRect: { width: 800, height: 600 } } as unknown as ResizeObserverEntry],
        this,
      )
    }, 0)
  }
  unobserve() {
    // Nothing to stop: the stub reports once.
  }
  disconnect() {
    // Nothing to stop: the stub reports once.
  }
}

/** React Flow reads the zoom of the viewport from its CSS transform. */
class DOMMatrixReadOnlyStub {
  readonly m22: number
  constructor(transform?: string) {
    const scale = transform?.match(/scale\(([\d.]+)\)/)?.[1]
    this.m22 = scale === undefined ? 1 : Number(scale)
  }
}

let elementFromPoint: PropertyDescriptor | undefined

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  vi.stubGlobal('DOMMatrixReadOnly', DOMMatrixReadOnlyStub)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(150)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(70)
  // Click-to-connect asks for the handle under the pointer; jsdom has no layout, so there is none
  // and React Flow takes the clicked handle itself.
  elementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint')
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => null })
})

afterAll(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  if (elementFromPoint === undefined) Reflect.deleteProperty(document, 'elementFromPoint')
  else Object.defineProperty(document, 'elementFromPoint', elementFromPoint)
})

/** „Laufen“ walks until a rock, turns into „Drehen“, whose only rule does nothing yet and stops. */
const walker: Automaton = {
  startStateId: 's1',
  states: [
    { id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] },
    { id: 's2', name: 'Drehen', selectedSensors: [] },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's2', conditions: { rockFront: true }, actions: ['turnLeft'] },
    { id: 't3', from: 's2', to: 'STOP', conditions: {}, actions: [] },
  ],
}

const NO_MARKS: ActiveMarks = { stateId: undefined, transitionId: undefined }

function storeOf(automaton: Automaton, extra: Partial<ProgramEditorState> = {}): ProgramEditorStoreApi {
  return createProgramEditorStore({
    ...initialProgramEditorState(extra.acceptor),
    history: createDocumentHistory({ automaton, layout: {} }),
    ...extra,
  })
}

/** A start program with locks (ADR-096): the program begins as the start program. */
const lockedStore = (automaton: Automaton, locks: EditLocks) =>
  storeOf(automaton, { start: { automaton, locks } })

/** The graph as the program pane wires it: everything read from the store. */
function Graph({
  store,
  active = NO_MARKS,
}: {
  readonly store: ProgramEditorStoreApi
  readonly active?: ActiveMarks
}) {
  const automaton = useProgramEditor(store, currentAutomaton)
  const doc = useProgramEditor(store, currentProgram)
  const report = useProgramEditor(store, programReport)
  const selection = useProgramEditor(store, (s) => s.selection)
  const context = useProgramEditor(store, (s) => s.acceptor)
  const layout = useMemo(() => layoutOf(doc), [doc])
  const diagnostics = useMemo(() => [...report.errors, ...report.warnings], [report])
  const acceptor = useMemo(
    () => (context === undefined ? undefined : { context, view: acceptorView(context, 'sensors') }),
    [context],
  )
  return (
    <ProgramGraph
      store={store}
      automaton={automaton}
      layout={layout}
      diagnostics={diagnostics}
      active={active}
      selection={selection}
      {...(acceptor === undefined ? {} : { acceptor })}
    />
  )
}

/** Rule lines and labels appear once React Flow has measured the states. */
const diagramReady = () => screen.findAllByRole('group', { name: /^(Regel|Pfeil) / })

/**
 * The label button of a rule, found by its sentence for screen readers. After a change React Flow
 * measures the states again before it draws the rules, so every lookup waits.
 */
async function label(summary: string): Promise<HTMLElement> {
  const button = (await screen.findByText(summary)).closest('button')
  if (button === null) throw new Error(`no label „${summary}“`)
  return button
}

const node = (name: string) => screen.findByRole('group', { name })
const edge = (name: string) => screen.findByRole('group', { name })

function handle(container: HTMLElement, stateId: string, type: 'source' | 'target'): HTMLElement {
  const element = container.querySelector<HTMLElement>(
    `.react-flow__handle.${type}[data-nodeid="${stateId}"]`,
  )
  if (element === null) throw new Error(`no ${type} handle on ${stateId}`)
  return element
}

/** Draws a rule by clicking the point of one state and then the point of another (React Flow). */
function connect(container: HTMLElement, from: string, to: string) {
  fireEvent.click(handle(container, from, 'source'))
  fireEvent.click(handle(container, to, 'target'))
}

/**
 * A mouse drag of a state (d3-drag listens on the window of the event). d3-drag swallows the click
 * that ends a drag until the next task, so the helper waits for it like a person would.
 */
async function drag(element: HTMLElement, dx: number, dy: number) {
  const mouse = (target: EventTarget, type: string, x: number, y: number) => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 })
    Object.defineProperty(event, 'view', { value: document.defaultView })
    target.dispatchEvent(event)
  }
  act(() => {
    mouse(element, 'mousedown', 10, 10)
    mouse(document, 'mousemove', 10 + dx / 2, 10 + dy / 2)
    mouse(document, 'mousemove', 10 + dx, 10 + dy)
    mouse(document, 'mouseup', 10 + dx, 10 + dy)
  })
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

const rule = (store: ProgramEditorStoreApi, id: string) =>
  currentAutomaton(store.getState()).transitions.find((x) => x.id === id)

describe('state diagram: what it shows (ADR-009, PD-061)', () => {
  it('shows every state with its sensors, the stop state and one labelled arrow per rule', async () => {
    render(<Graph store={storeOf(walker)} />)
    await diagramReady()
    expect(within(await node('Laufen')).getByText('Start')).toBeInTheDocument()
    expect(within(await node('Laufen')).getByText('Felsen vorne')).toBeInTheDocument()
    expect(within(await node('Drehen')).queryByText('Start')).toBeNull()
    expect(within(await node('Stopp-Zustand')).getByText('Stopp')).toBeInTheDocument()
    expect(await edge('Regel 1: Felsen vorne: nein – Vorwärts')).toBeInTheDocument()
    expect(await edge('Regel 2: Felsen vorne: ja – Links drehen')).toBeInTheDocument()
    expect(await edge('Regel 1: immer – keine Aktion')).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: /^Regel / })).toHaveLength(3)
  })

  it('PD-061 a label shows condition chips and action tiles; screen readers hear the sentence', async () => {
    render(<Graph store={storeOf(walker)} />)
    await diagramReady()
    const walk = await label('Felsen vorne: nein → Vorwärts')
    expect(within(walk).getByText('Regel 1')).toBeInTheDocument()
    const chips = within(walk).getByText('Felsen vorne').closest('[aria-hidden="true"]')
    expect(chips).not.toBeNull()
    expect(chips).toHaveTextContent('Felsen vornenein')
    expect(chips).toHaveTextContent('Vorwärts')
    // A rule without sensors says „immer“; an empty rule has no action chip at all.
    const stop = await label('immer → keine Aktion')
    expect(within(stop).getByText('immer')).toBeInTheDocument()
    expect(within(stop).queryByText('keine Aktion')).toBeNull()
  })

  it('marks overlapping rules, warnings, the active state and the last rule with words', async () => {
    // An older file: two rules of „Suchen“ apply always, and „Insel“ is never reached.
    const broken: Automaton = {
      startStateId: 's1',
      states: [
        { id: 's1', name: 'Suchen', selectedSensors: [] },
        { id: 's2', name: 'Insel', selectedSensors: [] },
      ],
      transitions: [
        { id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['move'] },
        { id: 't2', from: 's1', to: 'STOP', conditions: {}, actions: ['turnLeft'] },
        { id: 't3', from: 's2', to: 'STOP', conditions: {}, actions: [] },
      ],
    }
    const store = storeOf(broken)
    const { rerender } = render(<Graph store={store} active={{ stateId: 's1', transitionId: 't1' }} />)
    await diagramReady()
    expect(within(await node('Suchen')).getByText('1 Fehler')).toBeInTheDocument()
    expect(within(await node('Suchen')).getByText('aktiv')).toBeInTheDocument()
    expect(within(await node('Insel')).getByText('1 Warnung')).toBeInTheDocument()
    expect(within(await label('immer → Vorwärts')).getByText('Fehler')).toBeInTheDocument()
    expect(within(await label('immer → Links drehen')).getByText('Fehler')).toBeInTheDocument()
    expect(within(await label('immer → keine Aktion')).queryByText('Fehler')).toBeNull()
    expect(within(await label('immer → Vorwärts')).getByText('zuletzt ausgeführt')).toBeInTheDocument()
    expect(within(await label('immer → Links drehen')).queryByText('zuletzt ausgeführt')).toBeNull()
    // After the stopping rule the run stands in the stop state.
    rerender(<Graph store={store} active={{ stateId: 'STOP', transitionId: 't2' }} />)
    expect(within(await node('Stopp-Zustand')).getByText('aktiv')).toBeInTheDocument()
    expect(within(await node('Suchen')).queryByText('aktiv')).toBeNull()
    expect(within(await label('immer → Links drehen')).getByText('zuletzt ausgeführt')).toBeInTheDocument()
  })
})

describe('state diagram: editing (ADR-009, ADR-039, PD-046)', () => {
  it('selects a rule by its label or its line, a state by a click, nothing on the empty canvas', async () => {
    const store = storeOf(walker)
    const { container } = render(<Graph store={store} />)
    await diagramReady()
    fireEvent.click(await label('Felsen vorne: ja → Links drehen'))
    expect(store.getState().selection).toEqual({ kind: 'transition', id: 't2' })
    fireEvent.click(await edge('Regel 1: immer – keine Aktion'))
    expect(store.getState().selection).toEqual({ kind: 'transition', id: 't3' })
    fireEvent.click(await node('Drehen'))
    expect(store.getState().selection).toEqual({ kind: 'state', id: 's2' })
    // The stop state has nothing to edit and cannot be selected.
    fireEvent.click(await node('Stopp-Zustand'))
    expect(store.getState().selection).toEqual({ kind: 'state', id: 's2' })
    const pane = container.querySelector<HTMLElement>('.react-flow__pane')
    if (pane === null) throw new Error('no pane')
    fireEvent.click(pane)
    expect(store.getState().selection).toBeUndefined()
  })

  it('ADR-009 one model: an arrow drawn in the graph is the next state in the table and back', async () => {
    const store = storeOf(walker)
    function Both() {
      const automaton = useProgramEditor(store, currentAutomaton)
      return (
        <>
          <TransitionTable store={store} automaton={automaton} diagnostics={[]} active={NO_MARKS} />
          <Graph store={store} />
        </>
      )
    }
    const { container } = render(<Both />)
    await diagramReady()
    // „Drehen“ has a rule that does nothing yet: the new arrow leads it to „Laufen“ (PD-046).
    connect(container, 's2', 's1')
    expect(rule(store, 't3')?.to).toBe('s1')
    expect(screen.getByLabelText('Folgezustand für Regel 1 in „Drehen“')).toHaveValue('s1')
    // An action added in the table appears on the arrow at once.
    fireEvent.click(screen.getByRole('button', { name: 'Aktion für Regel 1 in „Drehen“' }))
    fireEvent.click(screen.getByRole('button', { name: 'Rechts drehen' }))
    expect(await edge('Regel 1: immer – Rechts drehen')).toBeInTheDocument()
    expect(await label('immer → Rechts drehen')).toHaveTextContent('Rechts')
  })

  it('PD-046 an arrow from a state whose rules all act is refused with a message', async () => {
    const store = storeOf(walker)
    const { container } = render(<Graph store={store} />)
    await diagramReady()
    const before = currentAutomaton(store.getState())
    connect(container, 's1', 's2')
    expect(currentAutomaton(store.getState())).toBe(before)
    expect(store.getState().rejection?.code).toBe('ALL_CASES_HAVE_RULES')
  })

  it('ADR-096 a locked state and its rules say „gesperrt“, a changed rule says „geändert“', async () => {
    const store = lockedStore(walker, { lockedStates: ['s1'] })
    const { container } = render(<Graph store={store} />)
    await diagramReady()
    expect(within(await node('Laufen')).getByText('gesperrt')).toBeInTheDocument()
    expect(within(await node('Drehen')).queryByText('gesperrt')).toBeNull()
    expect(within(await label('Felsen vorne: nein → Vorwärts')).getByText('gesperrt')).toBeInTheDocument()
    expect(within(await label('immer → keine Aktion')).queryByText('gesperrt')).toBeNull()
    expect(screen.queryByText('geändert')).toBeNull()
    act(() => {
      store.getState().setActionAt('t3', 0, 'move')
    })
    expect(within(await label('immer → Vorwärts')).getByText('geändert')).toBeInTheDocument()
    expect(within(await node('Drehen')).queryByText('geändert')).toBeNull()
    act(() => {
      store.getState().toggleSensor('s2', 'rockLeft')
    })
    expect(within(await node('Drehen')).getByText('geändert')).toBeInTheDocument()
    // No arrow starts at a locked state: the click is not even passed to the store.
    connect(container, 's1', 's2')
    expect(rule(store, 't1')?.to).toBe('s1')
    expect(rule(store, 't2')?.to).toBe('s2')
    expect(store.getState().rejection).toBeUndefined()
  })

  it('ADR-096 without „Regeln hinzufügen“ no arrow can be drawn', async () => {
    const store = lockedStore(walker, { editable: ['actions'] })
    const { container } = render(<Graph store={store} />)
    await diagramReady()
    connect(container, 's2', 's1')
    expect(rule(store, 't3')?.to).toBe('STOP')
    expect(store.getState().rejection).toBeUndefined()
  })

  it('PD-034 a read-only program can be selected, but not connected or moved, and has no lock marks', async () => {
    const store = storeOf(walker, {
      readOnly: true,
      start: { automaton: walker, locks: { lockedStates: ['s1'] } },
    })
    const { container } = render(<Graph store={store} />)
    await diagramReady()
    expect(screen.queryByText('gesperrt')).toBeNull()
    connect(container, 's2', 's1')
    expect(rule(store, 't3')?.to).toBe('STOP')
    await drag(await node('Drehen'), 120, 60)
    expect(isAutoLayout(currentProgram(store.getState()))).toBe(true)
    fireEvent.click(await label('Felsen vorne: ja → Links drehen'))
    expect(store.getState().selection).toEqual({ kind: 'transition', id: 't2' })
  })
})

describe('state diagram on touch screens (ADR-045)', () => {
  it('one finger on the empty canvas scrolls the page; two fingers reach the diagram', async () => {
    const { container } = render(<Graph store={storeOf(walker)} />)
    await diagramReady()
    const pane = container.querySelector<HTMLElement>('.react-flow__pane')
    if (pane === null) throw new Error('no pane')
    const reached: number[] = []
    pane.addEventListener('touchstart', (e) => {
      reached.push(e.touches.length)
    })
    const finger = (identifier: number) =>
      ({ identifier, target: pane, clientX: 5, clientY: 5 }) as unknown as Touch
    pane.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [finger(1)] }))
    expect(reached).toEqual([])
    pane.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [finger(1), finger(2)] }))
    expect(reached).toEqual([2])
  })
})

describe('program pane in the graph view (ADR-039)', () => {
  function renderPane(store: ProgramEditorStoreApi) {
    const world = createWorld(4, 3)
    const simulation = createSimulationStore({
      world: () => world,
      automaton: () => currentAutomaton(store.getState()),
    })
    return render(<ProgramPane store={store} simulation={simulation} view="graph" showHelp={false} />)
  }

  it('an arrow key that moves a state is announced in German', async () => {
    render(<Graph store={storeOf(walker)} />)
    await diagramReady()
    const state = await node('Drehen')
    act(() => {
      state.focus()
    })
    fireEvent.keyDown(state, { key: 'Enter' })
    fireEvent.keyDown(state, { key: 'ArrowRight' })
    expect(await screen.findByText('Zustand nach rechts verschoben')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/verschoben nach (right|left|up|down)/)
  })

  it('moving a state keeps the layout until „Automatisch anordnen“; each is one undo step', async () => {
    const store = storeOf(walker)
    renderPane(store)
    await diagramReady()
    const arrange = screen.getByRole('button', { name: 'Automatisch anordnen' })
    expect(arrange).toBeDisabled()
    await drag(await node('Drehen'), 120, 60)
    const moved = layoutOf(currentProgram(store.getState()))
    expect(isAutoLayout(currentProgram(store.getState()))).toBe(false)
    // The first move keeps every position as shown, so no other state jumps.
    expect(Object.keys(moved).sort()).toEqual(['STOP', 's1', 's2'])
    expect(arrange).toBeEnabled()
    fireEvent.click(arrange)
    expect(isAutoLayout(currentProgram(store.getState()))).toBe(true)
    expect(arrange).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(layoutOf(currentProgram(store.getState()))).toEqual(moved)
  })

  it('PD-012 for an acceptor the panel edits the state chosen in the diagram, and a new arrow appears', async () => {
    const store = storeOf(acceptor, { acceptor: withTrap })
    renderPane(store)
    await diagramReady()
    expect(
      screen.getByText('Wähle einen Zustand oder einen Pfeil, um seine Regeln zu bearbeiten.'),
    ).toBeVisible()
    expect(screen.getAllByRole('group', { name: /^Pfeil / })).toHaveLength(3)
    fireEvent.click(await node('B'))
    expect(screen.getByRole('region', { name: 'Zustand bearbeiten' })).toBeVisible()
    fireEvent.change(screen.getByLabelText('Bei „Bambus“ in „B“'), { target: { value: 's1' } })
    await waitFor(() => {
      expect(screen.getAllByRole('group', { name: 'Pfeil bei Bambus' })).toHaveLength(2)
    })
  })

  it('the details panel edits the rule chosen in the graph, and its arrow follows', async () => {
    const store = storeOf(walker)
    renderPane(store)
    await diagramReady()
    expect(screen.getByText(/^Wähle einen Zustand oder eine Regel aus/)).toBeInTheDocument()
    fireEvent.click(await label('Felsen vorne: ja → Links drehen'))
    expect(screen.getByRole('heading', { name: 'Regel 2, von „Laufen“' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Aktion für Regel 2 in „Laufen“' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorwärts' }))
    expect(rule(store, 't2')?.actions).toEqual(['turnLeft', 'move'])
    expect(await edge('Regel 2: Felsen vorne: ja – Links drehen, Vorwärts')).toBeVisible()
    // „Zustand hinzufügen“ in the graph adds a state and opens it for editing.
    fireEvent.click(screen.getByRole('button', { name: 'Zustand hinzufügen' }))
    expect(await screen.findByRole('group', { name: 'Zustand 3' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Zustand bearbeiten' })).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Name von „Zustand 3“' })).toHaveValue('Zustand 3')
  })
})

/** „A“ waits for a blossom, „B“ says Ja; „B“ has no rule for a blossom yet. */
const acceptor: Automaton = {
  kind: 'acceptor',
  startStateId: 's1',
  states: [
    { id: 's1', name: 'A', selectedSensors: ['blossomKind'], accepting: false },
    { id: 's2', name: 'B', selectedSensors: ['blossomKind'], accepting: true },
  ],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { blossomKind: 'none' }, actions: ['move'] },
    { id: 't2', from: 's1', to: 's2', conditions: { blossomKind: 'pink' }, actions: ['move'] },
    { id: 't3', from: 's2', to: 's2', conditions: { blossomKind: 'none' }, actions: ['move'] },
  ],
}

const withTrap: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'required' }
const withoutTrap: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional' }
const labels = () => [...document.querySelectorAll<HTMLButtonElement>('.edge-label')]

describe('acceptor diagram (PD-012)', () => {
  it('draws one arrow per pair of states, named by its symbols, without a stop state', async () => {
    // With two colours „A“ stays on „Lücke“ and „golden“: two rules, one arrow. A rule for every
    // symbol („egal“) names the whole alphabet.
    const colours: Automaton = {
      ...acceptor,
      states: [
        ...acceptor.states,
        { id: 's3', name: 'Falle', selectedSensors: ['blossomKind'], accepting: false },
      ],
      transitions: [
        ...acceptor.transitions,
        { id: 't4', from: 's1', to: 's1', conditions: { blossomKind: 'white' }, actions: ['move'] },
        { id: 't5', from: 's3', to: 's3', conditions: { blossomKind: 'any' }, actions: ['move'] },
      ],
    }
    const store = storeOf(colours, { acceptor: { alphabet: ['none', 'pink', 'white'], trap: 'required' } })
    render(<Graph store={store} />)
    await diagramReady()
    expect(await edge('Pfeil bei Lücke, golden')).toBeInTheDocument()
    expect(await edge('Pfeil bei grün')).toBeInTheDocument()
    expect(await edge('Pfeil bei Lücke, grün, golden')).toBeInTheDocument()
    expect(screen.getAllByRole('group', { name: /^Pfeil / })).toHaveLength(4)
    expect(screen.queryByRole('group', { name: 'Stopp-Zustand' })).toBeNull()
    // An arrow names its symbols only; a state shows no sensor line.
    expect(screen.queryByText('vorwärts')).toBeNull()
    expect(within(await node('A')).queryByText('Bambus?')).toBeNull()
    // Selecting the arrow selects its first rule.
    fireEvent.click(labels()[0] ?? document.body)
    expect(store.getState().selection).toEqual({ kind: 'transition', id: 't1' })
  })

  it('„Mit Falle“: the end of the word is a switch on each state; read-only it is text', async () => {
    // „C“ has not decided yet: „?“ is allowed „Mit Falle“.
    const open: Automaton = {
      ...acceptor,
      states: [...acceptor.states, { id: 's3', name: 'C', selectedSensors: ['blossomKind'] }],
    }
    const store = storeOf(open, { acceptor: withTrap })
    const { unmount } = render(<Graph store={store} />)
    await diagramReady()
    fireEvent.click(screen.getByRole('button', { name: 'Wortende in „C“: ? noch offen. Umschalten' }))
    expect(currentAutomaton(store.getState()).states[2]?.accepting).toBe(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Wortende in „A“: Ende: Nein. Umschalten' }))
    expect(currentAutomaton(store.getState()).states[0]?.accepting).toBe(true)
    expect(
      await screen.findByRole('button', { name: 'Wortende in „A“: Ende: Ja. Umschalten' }),
    ).toBeInTheDocument()
    // The switch does not select the state.
    expect(store.getState().selection).toBeUndefined()
    fireEvent.click(await screen.findByRole('button', { name: 'Wortende in „B“: Ende: Ja. Umschalten' }))
    expect(currentAutomaton(store.getState()).states[1]?.accepting).toBe(false)
    unmount()
    render(<Graph store={storeOf(acceptor, { acceptor: withTrap, readOnly: true })} />)
    await diagramReady()
    expect(screen.queryByRole('button', { name: /^Wortende/ })).toBeNull()
    expect(within(await node('A')).getByText('Ende: Nein')).toBeInTheDocument()
    expect(within(await node('B')).getByText('Ende: Ja')).toBeInTheDocument()
  })

  it('a Ja-state has a double border; „Mit Falle“ there is no „Nein“', async () => {
    render(<Graph store={storeOf(acceptor, { acceptor: withTrap })} />)
    await diagramReady()
    expect((await node('B')).querySelector('.graph-node.is-accepting')).not.toBeNull()
    expect((await node('A')).querySelector('.graph-node.is-accepting')).toBeNull()
    expect(document.querySelector('.graph-no-node')).toBeNull()
  })

  it('„Ohne Falle“ the rules that say „Nein“ point to a red dot „Nein“, not a state (PD-076)', async () => {
    const store = storeOf(acceptor, { acceptor: withoutTrap })
    render(<Graph store={store} active={{ stateId: 's2', transitionId: undefined, noRule: true }} />)
    await diagramReady()
    expect(await edge('Pfeil bei Bambus zu Nein')).toBeInTheDocument()
    const no = document.querySelector('.graph-no-node')
    expect(no).toHaveTextContent('Nein')
    expect(no).toHaveClass('is-active')
    // „A“ has a rule for every symbol: one arrow to „Nein“ only, from „B“.
    expect(screen.getAllByRole('group', { name: /zu Nein$/ })).toHaveLength(1)
    expect(document.querySelector('.react-flow__edge.is-no-edge')).not.toBeNull()
    // The arrow is no rule of its own: it selects its state.
    // The run just ended there with „Nein“: the arrow is marked as the rule last used.
    const label = labels().find((l) => l.classList.contains('is-last'))
    expect(label).toHaveTextContent('Bambuszuletzt ausgeführt')
    fireEvent.click(label ?? document.body)
    expect(store.getState().selection).toEqual({ kind: 'state', id: 's2' })
    // An undecided end of the word already says Nein.
    expect(
      await screen.findByRole('button', { name: 'Wortende in „B“: Ende: Ja. Umschalten' }),
    ).toBeInTheDocument()
  })

  it('marks the arrow just used and a locked state with its arrows (ADR-096)', async () => {
    const store = storeOf(acceptor, {
      acceptor: withTrap,
      start: { automaton: acceptor, locks: { lockedStates: ['s1'] } },
    })
    render(<Graph store={store} active={{ stateId: 's2', transitionId: 't2', symbol: 'pink' }} />)
    await diagramReady()
    const [stay, forward, loop] = labels()
    expect(within(forward ?? document.body).getByText('zuletzt ausgeführt')).toBeInTheDocument()
    expect(within(stay ?? document.body).queryByText('zuletzt ausgeführt')).toBeNull()
    expect(within(await node('B')).getByText('aktiv')).toBeInTheDocument()
    expect(within(await node('A')).getByText('gesperrt')).toBeInTheDocument()
    expect(within(stay ?? document.body).getByText('gesperrt')).toBeInTheDocument()
    expect(within(loop ?? document.body).queryByText('gesperrt')).toBeNull()
    // The locked state's end of word is text; the free one keeps its switch.
    expect(screen.queryByRole('button', { name: /^Wortende in „A“/ })).toBeNull()
    expect(
      await screen.findByRole('button', { name: 'Wortende in „B“: Ende: Ja. Umschalten' }),
    ).toBeInTheDocument()
  })
})

describe('acceptor diagram with several runs (PD-079)', () => {
  const several: AcceptorContext = { alphabet: ['none', 'pink'], trap: 'optional', nondeterminism: 'jumps' }
  /** A guesses with Bambus: stays in A or goes to B; B jumps to A without reading. */
  const nfa: Automaton = {
    ...acceptor,
    transitions: [
      ...acceptor.transitions,
      { id: 't4', from: 's1', to: 's1', conditions: { blossomKind: 'pink' }, actions: ['move'] },
      { id: 'j1', from: 's2', to: 's1', conditions: { blossomKind: 'any' }, actions: [] },
    ],
  }

  it('a jump is an arrow of its own, dashed and labelled „—“; no arrow to „Nein“', async () => {
    render(<Graph store={storeOf(nfa, { acceptor: several })} />)
    await diagramReady()
    expect(await edge('Pfeil: Sprung ohne Lesen')).toBeInTheDocument()
    const jump = labels().find((l) => l.classList.contains('is-jump'))
    expect(jump).toHaveTextContent('—')
    expect(document.querySelector('.react-flow__edge-path.is-jump')).not.toBeNull()
    // B has no rule for Bambus: with several runs that run just ends.
    expect(document.querySelector('.graph-no-node')).toBeNull()
    expect(screen.queryByRole('group', { name: /zu Nein$/ })).toBeNull()
  })

  it('marks every current state, the arrows taken, the lit path and the choices', async () => {
    const active: ActiveMarks = {
      stateId: 's1',
      transitionId: undefined,
      runs: { stateIds: ['s1', 's2'], transitionIds: ['t2'], litTransitionIds: ['t1'], choiceIds: ['j1'] },
    }
    render(<Graph store={storeOf(nfa, { acceptor: several })} active={active} />)
    await diagramReady()
    expect((await node('A')).querySelector('.graph-node.is-active')).not.toBeNull()
    expect((await node('B')).querySelector('.graph-node.is-active')).not.toBeNull()
    const byText = (text: string) => labels().find((l) => l.textContent.startsWith(text))
    expect(byText('Bambus')).toHaveClass('is-last')
    expect(byText('Lücke')).toHaveClass('is-lit')
    expect(byText('—')).toHaveClass('is-choice')
    expect(document.querySelector('.react-flow__edge-path.is-choice')).not.toBeNull()
  })

  it('at a choice a click on the arrow takes it; elsewhere it selects the rule', async () => {
    const chosen: string[] = []
    const store = storeOf(nfa, { acceptor: several })
    const active: ActiveMarks = {
      stateId: 's2',
      transitionId: undefined,
      runs: { stateIds: ['s2'], transitionIds: [], litTransitionIds: [], choiceIds: ['j1'] },
      choose: (id) => {
        chosen.push(id)
      },
    }
    render(<Graph store={store} active={active} />)
    await diagramReady()
    const jump = labels().find((l) => l.classList.contains('is-jump'))
    expect(jump).toHaveTextContent('—wählen')
    fireEvent.click(jump ?? document.body)
    expect(chosen).toEqual(['j1'])
    expect(store.getState().selection).toBeUndefined()
    fireEvent.click(labels().find((l) => l.textContent.startsWith('Bambus')) ?? document.body)
    expect(store.getState().selection).toEqual({ kind: 'transition', id: 't2' })
  })

  it('„Mitlaufen“ (PD-085): hint arrows glow; a click on a state picks it for the open column', async () => {
    const picked: string[] = []
    const store = storeOf(nfa, { acceptor: several })
    const active: ActiveMarks = {
      stateId: undefined,
      transitionId: undefined,
      hintIds: ['t2', 't4'],
      pick: (id) => {
        picked.push(id)
      },
    }
    render(<Graph store={store} active={active} />)
    await diagramReady()
    const hinted = labels().filter((l) => l.classList.contains('is-hint'))
    // One arrow per pair of states: A to A (also with Lücke) and A to B; the jump stays plain.
    expect(hinted.map((l) => l.textContent)).toEqual(['Lücke, Bambus', 'Bambus'])
    expect(document.querySelector('.react-flow__edge-path.is-hint')).not.toBeNull()
    fireEvent.click(await node('B'))
    expect(picked).toEqual(['s2'])
    expect(store.getState().selection).toBeUndefined()
  })
})
