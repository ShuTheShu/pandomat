// The world of a level with its tabs, „… testen“ and the result box (owner feedback on M5, PD-051,
// PD-055, PD-064, ADR-103). The PixiJS renderer is the WebGL boundary and is replaced here.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Automaton, Level, TestCase, World } from '../../core/types'
import { createDocumentHistory } from '../../state/document-history'
import {
  levelLibrary,
  levelSession,
  progress,
  projectLibrary,
  workspace,
  type LevelSessionStoreApi,
} from '../../state/hooks'
import type { LevelSession, TestCaseResult } from '../../state/level-session'
import { LevelStage, verdictDetail } from './LevelStage'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  // The canvas never becomes ready: the stage around it is what these tests look at.
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

const world = (rockX: number, pandaX = 0): World => ({
  width: 6,
  height: 3,
  topology: 'torus',
  panda: { x: pandaX, y: 1, direction: 'east' },
  rocks: [{ x: rockX, y: 1 }],
  bonsais: [],
  blossoms: [],
})

const garden = (
  id: string,
  name: string,
  w: World,
  goalX: number,
  extra: Partial<TestCase> = {},
): TestCase => ({
  id,
  name,
  role: id === 'main' ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world: w,
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: goalX, y: 1 }] },
  maxSteps: 20,
  ...extra,
})

/** Walks until a rock is in front, then stops. */
const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
/** Walks forward forever and so runs into the rock. */
const crasher: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['move'] }],
}
/** Turns forever: never stops. */
const spinner: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Drehen', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['turnLeft'] }],
}

let counter = 0
function customLevel(fields: Partial<Level>): Level {
  counter += 1
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `stage-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Bühne', description: 'Lauf bis zum Felsen.', difficulty: 1 },
    testCases: [garden('main', 'Hauptgarten', world(4), 3)],
    ...fields,
  }
}

function open(level: Level, automaton?: Automaton): LevelSession {
  levelLibrary().getState().putCustom(level)
  const session = levelSession(level.id)
  if (automaton !== undefined)
    session.program.setState({ history: createDocumentHistory({ automaton, layout: {} }) })
  return session
}

function renderStage(s: LevelSession, level: Level, extra: { questionsBeside?: boolean } = {}) {
  const onDebug = vi.fn()
  render(
    <LevelStage
      level={level}
      session={s.session}
      program={s.program}
      simulation={s.simulation}
      onDebug={onDebug}
      {...extra}
    />,
  )
  return onDebug
}

const testAll = (session: LevelSessionStoreApi) => {
  act(() => {
    session.getState().testAll()
  })
}

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  workspace().dropAllLevelSessions()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
})

describe('world tabs (tester feedback #8, WAI-ARIA tabs)', () => {
  const twoGardens = () =>
    customLevel({
      testCases: [garden('main', 'Hauptgarten', world(4), 3), garden('second', 'Felsen nah', world(3), 2)],
    })

  it('numbers several gardens, marks them untested and selects one by click', () => {
    const level = twoGardens()
    const s = open(level)
    renderStage(s, level)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      '○1Hauptgarten – noch nicht getestet',
      '○2Felsen nah – noch nicht getestet',
    ])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('tab', { name: /Felsen nah/ }))
    expect(s.session.getState().selectedTestCaseId).toBe('second')
    expect(screen.getByRole('tab', { name: /Felsen nah/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'world-tab-second')
  })

  it('moves between tabs with the arrow keys, wrapping at both ends, and keeps the focus on the tab', () => {
    const level = twoGardens()
    const s = open(level)
    renderStage(s, level)
    const first = screen.getByRole('tab', { name: /Hauptgarten/ })
    fireEvent.keyDown(first, { key: 'ArrowLeft' })
    expect(s.session.getState().selectedTestCaseId).toBe('second')
    expect(screen.getByRole('tab', { name: /Felsen nah/ })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('tab', { name: /Felsen nah/ }), { key: 'ArrowRight' })
    expect(s.session.getState().selectedTestCaseId).toBe('main')
    expect(first).toHaveFocus()
    fireEvent.keyDown(first, { key: 'Enter' })
    expect(s.session.getState().selectedTestCaseId).toBe('main')
  })

  it('names an optional garden for screen readers and shows no number for a single garden', () => {
    const level = customLevel({
      testCases: [garden('main', 'Hauptgarten', world(4), 3)],
    })
    const s = open(level)
    renderStage(s, level)
    expect(screen.getByRole('tab').textContent).toBe('○Hauptgarten – noch nicht getestet')
    const optional = customLevel({
      testCases: [
        garden('main', 'Hauptgarten', world(4), 3),
        garden('extra', 'Zusatz', world(3), 2, { required: false }),
      ],
    })
    const t2 = open(optional)
    renderStage(t2, optional)
    expect(screen.getByRole('tab', { name: /Zusatz/ })).toHaveTextContent(
      'Zusatz – noch nicht getestet, freiwilliger Zusatzgarten',
    )
  })
})

describe('test bar: „… testen“, pause, resume, stop and reset (ADR-103)', () => {
  it('starts an animated run of the shown world and offers pause, stop and the step counter', () => {
    const level = customLevel({})
    const s = open(level, walker)
    renderStage(s, level)
    fireEvent.click(screen.getByRole('button', { name: '„Hauptgarten“ testen' }))
    expect(s.simulation.getState().run?.snapshot.status).toBe('running')
    const bar = screen.getByRole('group', { name: 'Testgarten prüfen' })
    expect(within(bar).getByRole('button', { name: /Pause/ })).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Stopp' })).toBeInTheDocument()
    expect(within(bar).getByText('Schritt 0')).toBeInTheDocument()
    expect(within(bar).queryByRole('button', { name: /testen/ })).toBeNull()

    fireEvent.click(within(bar).getByRole('button', { name: /Pause/ }))
    expect(s.simulation.getState().run?.snapshot.status).toBe('paused')
    fireEvent.click(within(bar).getByRole('button', { name: /Fortsetzen/ }))
    expect(s.simulation.getState().run?.snapshot.status).toBe('running')
    fireEvent.click(within(bar).getByRole('button', { name: 'Stopp' }))
    expect(s.simulation.getState().run?.snapshot.status).toBe('stoppedByUser')
    // A manual stop is no result: no box, but the world can be reset.
    expect(screen.queryByRole('status')).toBeNull()
    fireEvent.click(within(bar).getByRole('button', { name: 'Zurücksetzen' }))
    expect(s.simulation.getState().run).toBeUndefined()
    expect(within(bar).getByRole('button', { name: '„Hauptgarten“ testen' })).toBeInTheDocument()
  })

  it('a run that ends shows its result only once it has ended, and brings it into view (PD-052)', async () => {
    // jsdom has no scrollIntoView.
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const level = customLevel({})
    const s = open(level, walker)
    renderStage(s, level)
    fireEvent.click(screen.getByRole('button', { name: '„Hauptgarten“ testen' }))
    expect(screen.queryByRole('status')).toBeNull()
    act(() => {
      s.simulation.getState().setSpeed('max')
      s.simulation.getState().tick()
    })
    expect(s.simulation.getState().run?.snapshot.status).toBe('haltedNormally')
    const box = screen.getByRole('status')
    expect(box).toHaveTextContent('Bestanden!')
    expect(screen.getByRole('tab', { name: /bestanden/ })).toHaveTextContent('✓')
    await waitFor(() => {
      expect(scrollIntoView.mock.contexts).toContain(box)
    })
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' })
  })

  it('refuses to start a program with errors and says why (role alert)', () => {
    const level = customLevel({})
    // A rule reads a sensor its state does not select: an error, not a warning.
    const broken: Automaton = {
      ...walker,
      states: [{ id: 's1', name: 'Laufen', selectedSensors: [] }],
    }
    const s = open(level, broken)
    renderStage(s, level)
    fireEvent.click(screen.getByRole('button', { name: '„Hauptgarten“ testen' }))
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Die Simulation kann nicht starten:')
    expect(alert).toHaveTextContent(
      'Die Regel prüft einen Sensor, der in diesem Zustand nicht ausgewählt ist.',
    )
    expect(s.simulation.getState().run).toBeUndefined()
  })
})

describe('result box (PD-051, PD-055, PD-064)', () => {
  it('a passed world with all other worlds passing says so and offers no debugging', () => {
    const level = customLevel({
      testCases: [garden('main', 'Hauptgarten', world(4), 3), garden('second', 'Zweiter', world(3), 2)],
    })
    const s = open(level, walker)
    renderStage(s, level)
    testAll(s.session)
    const box = screen.getByRole('status')
    expect(box).toHaveTextContent('Bestanden!')
    expect(box).toHaveTextContent(
      'Der Panda hat „Hauptgarten“ nach 4 Schritten geschafft und ist normal stehen geblieben.',
    )
    expect(box).toHaveTextContent('Auch alle anderen Gärten klappen.')
    expect(within(box).queryByRole('button')).toBeNull()
  })

  it('PD-064 a passed world while another fails is „Noch nicht ganz!“ and leads to the failing one', () => {
    const level = customLevel({
      testCases: [garden('main', 'Hauptgarten', world(4), 3), garden('far', 'Weiter Weg', world(3), 4)],
    })
    const s = open(level, walker)
    const onDebug = renderStage(s, level)
    testAll(s.session)
    const box = screen.getByRole('status')
    expect(box).toHaveTextContent('Noch nicht ganz!')
    expect(box).toHaveTextContent('Aber „Weiter Weg“ klappt noch nicht.')
    expect(screen.queryByText('Bestanden!')).toBeNull()
    fireEvent.click(within(box).getByRole('button', { name: '„Weiter Weg“ ansehen' }))
    expect(s.session.getState().selectedTestCaseId).toBe('far')

    const failed = screen.getByRole('status')
    expect(failed).toHaveTextContent('Fast!')
    expect(failed).toHaveTextContent(
      'Der Panda hat nach 3 Schritten angehalten, aber noch nicht alle Ziele erreicht.',
    )
    expect(failed).toHaveTextContent('Noch nicht geschafft: Der Panda soll auf Feld (4 | 1) stehen.')
    // A run of this world that ended keeps the box; „… debuggen“ starts at step 0 of the world.
    fireEvent.click(screen.getByRole('button', { name: '„Weiter Weg“ testen' }))
    act(() => {
      s.simulation.getState().setSpeed('max')
      s.simulation.getState().tick()
    })
    expect(s.simulation.getState().run?.snapshot.status).toBe('haltedNormally')
    fireEvent.click(within(screen.getByRole('status')).getByRole('button', { name: '„Weiter Weg“ debuggen' }))
    expect(s.simulation.getState().run).toBeUndefined()
    expect(onDebug).toHaveBeenCalledTimes(1)
  })

  it('names a failed action relative to the panda, with the cell only for screen readers (PD-055)', () => {
    const level = customLevel({})
    const s = open(level, crasher)
    renderStage(s, level)
    testAll(s.session)
    const box = screen.getByRole('status')
    expect(box).toHaveTextContent('Autsch!')
    expect(box).toHaveTextContent('Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.')
    expect(box).toHaveTextContent('Mit „debuggen“ siehst du Schritt für Schritt, wie es dazu kam.')
    expect(box.querySelector('.visually-hidden')).toHaveTextContent('(Feld 4 | 1)')
    expect(within(box).getByRole('button', { name: '„Hauptgarten“ debuggen' })).toBeInTheDocument()
  })

  it('a run stopped by the step limit says the panda is still on its way', () => {
    const level = customLevel({})
    const s = open(level, spinner)
    renderStage(s, level)
    testAll(s.session)
    const box = screen.getByRole('status')
    expect(box).toHaveTextContent('Puh, das dauert zu lange!')
    expect(box).toHaveTextContent('Nach 20 Schritten ist der Panda immer noch unterwegs')
  })
})

describe('kinds of levels on the stage', () => {
  it('an acceptor level lists its words in place of tabs and tests the chosen word', () => {
    const level = customLevel({
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'explicit',
        words: [
          { id: 'w1', word: ['pink'], expected: 'accept' },
          { id: 'w2', word: [], expected: 'reject' },
        ],
      },
    })
    const s = open(level)
    renderStage(s, level)
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(screen.getByRole('list', { name: 'Beispielwörter' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Beet des gewählten Worts' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dieses Wort testen' }))
    expect(s.simulation.getState().run?.snapshot.status).toBe('running')
  })

  it('a direct-control level has the steering buttons instead of a test bar', () => {
    const level = customLevel({ mode: 'direct' })
    const s = open(level)
    renderStage(s, level)
    expect(screen.queryByRole('group', { name: 'Testgarten prüfen' })).toBeNull()
    expect(screen.getByRole('group', { name: 'Panda steuern' })).toBeInTheDocument()
  })

  it('a „Was passiert?“ level shows its questions above the world unless they stand beside it (PD-057)', () => {
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })
    const s = open(level)
    renderStage(s, level)
    expect(screen.getByRole('heading', { name: 'Deine Vorhersage' })).toBeInTheDocument()
    // Before the answers are checked, the run stays hidden: no test button.
    expect(screen.queryByRole('button', { name: 'Lauf ansehen' })).toBeNull()
    expect(screen.queryByRole('button', { name: /testen/ })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: 'Er hält an.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
    act(() => {
      s.simulation.getState().stop()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Lauf ansehen' }))
    expect(s.simulation.getState().run?.snapshot.status).toBe('running')
    // The predict level shows no result box: the run of a given program is no test (ADR-104).
    expect(screen.queryByText('Bestanden!')).toBeNull()

    const beside = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })
    const t2 = open(beside)
    renderStage(t2, beside, { questionsBeside: true })
    expect(screen.getAllByRole('heading', { name: 'Deine Vorhersage' })).toHaveLength(1)
  })

  it('a cell question marks the world as the place to answer it (ADR-104)', () => {
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'endCell', testCaseId: 'main' }],
      },
    })
    const s = open(level)
    renderStage(s, level)
    expect(screen.getByText('Tippe auf ein Feld. Das ist deine Antwort auf Frage 1.')).toBeInTheDocument()
    // The keyboard way: „Feld im Garten wählen“ focuses the world; arrow keys and Enter pick the cell.
    fireEvent.click(screen.getByRole('button', { name: 'Feld im Garten wählen' }))
    const garden = screen.getByRole('application', { name: /^Garten für Frage 1\./ })
    expect(garden).toHaveFocus()
    fireEvent.keyDown(garden, { key: 'ArrowRight' })
    fireEvent.keyDown(garden, { key: 'ArrowRight' })
    fireEvent.keyDown(garden, { key: 'ArrowDown' })
    fireEvent.keyDown(garden, { key: 'Enter' })
    expect(s.session.getState().answers.q1).toBe('2,1')
    expect(screen.getByText('Gewählt. Das Feld ist im Garten markiert.')).toBeInTheDocument()
  })

  it('a wrong answer leads to the debugger from the start of the run', () => {
    const level = customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })
    const s = open(level)
    const onDebug = renderStage(s, level)
    fireEvent.click(screen.getByRole('radio', { name: 'Er hört nie auf.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Prüfen' }))
    // „Prüfen“ plays the run of the shown world.
    expect(s.simulation.getState().run).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Im Debugger ansehen' }))
    expect(s.simulation.getState().run).toBeUndefined()
    expect(onDebug).toHaveBeenCalledTimes(1)
  })
})

describe('verdictDetail: an example word in words (concept §4.1)', () => {
  const result = (fields: Partial<TestCaseResult>): TestCaseResult =>
    ({ testCaseId: 'w1', outcome: 'fail', steps: 1, failedCriteria: [], ...fields }) as TestCaseResult

  it('is undefined for a garden without an expected verdict', () => {
    expect(verdictDetail(result({}))).toBeUndefined()
  })

  it('names the expected verdict, what the acceptor said and a rule that says „Nein“', () => {
    expect(verdictDetail(result({ expectedVerdict: 'accept' }))).toBe('Dieses Wort gehört zur Sprache.')
    expect(verdictDetail(result({ expectedVerdict: 'reject', verdict: 'accept' }))).toMatch(
      /^Dieses Wort gehört nicht zur Sprache\. Dein Automat sagt: .+\.$/,
    )
    expect(
      verdictDetail(result({ expectedVerdict: 'accept', verdict: 'reject', haltReason: 'noRule' })),
    ).toMatch(/Eine Regel sagte Nein, darum stand die Antwort sofort fest\.$/)
  })
})
