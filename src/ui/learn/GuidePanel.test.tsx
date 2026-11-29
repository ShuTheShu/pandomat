// Step-by-step guides (PD-013, ADR-041, ADR-043, ADR-045, ADR-102, ADR-123): the guide follows the
// learner's program and runs, points to the view that holds the next control on phones, and plays
// the demo. The PixiJS renderer is the WebGL boundary and is replaced here.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LevelGuide } from '../../core/guide'
import type { Automaton, Level, TestCase, World } from '../../core/types'
import { t } from '../../i18n'
import { createDocumentHistory } from '../../state/document-history'
import {
  demo,
  levelLibrary,
  levelSession,
  navigationStore,
  progress,
  projectLibrary,
  workspace,
} from '../../state/hooks'
import type { LevelSession } from '../../state/level-session'
import { GuideHighlight, GuidePanel, type GuideBarOptions } from './GuidePanel'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

const world = (rockX: number): World => ({
  width: 6,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: rockX, y: 1 }],
  bonsais: [],
  blossoms: [],
})
const garden = (id: string, name: string, goalX: number): TestCase => ({
  id,
  name,
  role: id === 'main' ? 'main' : 'additional',
  required: true,
  visibility: 'visible',
  world: world(4),
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: goalX, y: 1 }] },
  maxSteps: 20,
})

/** Step 1: „Vorwärts“ in the first rule (the program then passes the main garden); step 2: test. */
const twoSteps = (mode: LevelGuide['mode']): LevelGuide => ({
  mode,
  steps: [
    {
      text: 'Wähle bei {state0} die Aktion „Vorwärts“.',
      target: { kind: 'action', state: 0, rule: 0 },
      done: { type: 'action', state: 0, rule: 0, action: 'move' },
    },
    { text: 'Teste den Garten.', target: { kind: 'testWorld' }, done: { type: 'passed' } },
  ],
})

let counter = 0
function customLevel(fields: Partial<Level>): Level {
  counter += 1
  return {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `guide-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Anleitung', description: 'Ein Schritt nach vorn.', difficulty: 1 },
    testCases: [garden('main', 'Hauptgarten', 1)],
    guide: twoSteps('tutorial'),
    ...fields,
  }
}

function open(level: Level, automaton?: Automaton): LevelSession {
  levelLibrary().getState().putCustom(level)
  const s = levelSession(level.id)
  if (automaton !== undefined)
    s.program.setState({ history: createDocumentHistory({ automaton, layout: {} }) })
  return s
}

interface Options {
  readonly view?: 'task' | 'table' | 'graph' | 'debugger'
  readonly wide?: boolean
  readonly embedded?: boolean
  readonly offerDemo?: boolean
  readonly demo?: boolean
  readonly bar?: GuideBarOptions
  readonly onCollapse?: () => void
}

function renderGuide(s: LevelSession, level: Level, options: Options = {}) {
  const { view = 'table', wide = true, ...rest } = options
  if (level.guide === undefined) throw new Error('level without guide')
  return render(
    <GuidePanel
      level={level}
      guide={level.guide}
      session={s.session}
      program={s.program}
      simulation={s.simulation}
      view={view}
      wide={wide}
      {...rest}
    />,
  )
}

/** The step text the guide announces (role status). */
const announced = () => screen.getAllByRole('status').map((el) => el.textContent.trim())

const moveFirst = (s: LevelSession) => {
  act(() => {
    s.program.getState().setAction('t1', 'move')
  })
}

const runToEnd = (s: LevelSession) => {
  act(() => {
    s.session.getState().testSelected()
    s.simulation.getState().setSpeed('max')
    s.simulation.getState().tick()
  })
}

const scrollIntoView = vi.fn()

beforeEach(() => {
  // jsdom has no scrollIntoView; the guide brings its element into view once per step.
  scrollIntoView.mockClear()
  Element.prototype.scrollIntoView = scrollIntoView
})

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  workspace().dropAllLevelSessions()
  demo().getState().stop()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
  localStorage.clear()
  vi.useRealTimers()
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
})

describe('the guide follows the program (PD-013, ADR-041)', () => {
  it('shows the current step with its number and goes on once the program shows it', () => {
    const level = customLevel({})
    const s = open(level)
    renderGuide(s, level)
    expect(screen.getByRole('heading', { name: 'Anleitung: Schritt für Schritt' })).toBeInTheDocument()
    expect(screen.getByText('Schritt 1 von 2')).toBeInTheDocument()
    // `{state0}` is the current name of the first state.
    expect(announced()).toEqual(['Wähle bei Zustand 1 die Aktion „Vorwärts“.'])
    moveFirst(s)
    expect(screen.getByText('Schritt 2 von 2')).toBeInTheDocument()
    expect(announced()).toEqual(['Teste den Garten.'])
    // Undoing the change opens the step again: the guide never stores progress of its own.
    act(() => {
      s.program.getState().undo()
    })
    expect(announced()).toEqual(['Wähle bei Zustand 1 die Aktion „Vorwärts“.'])
  })

  it('an info step waits for „Weiter“', () => {
    const level = customLevel({
      guide: {
        mode: 'tutorial',
        steps: [
          { text: 'Das ist der Garten.', target: { kind: 'none' }, done: { type: 'confirm' } },
          ...twoSteps('tutorial').steps,
        ],
      },
    })
    const s = open(level)
    renderGuide(s, level)
    expect(announced()).toEqual(['Das ist der Garten.'])
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }))
    expect(s.session.getState().guideConfirmed).toEqual([0])
    expect(announced()).toEqual(['Wähle bei Zustand 1 die Aktion „Vorwärts“.'])
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull()
  })

  it('a tutorial can be hidden to try alone (ADR-102); a guide on request cannot', () => {
    const level = customLevel({})
    const s = open(level)
    const { unmount } = renderGuide(s, level)
    fireEvent.click(screen.getByRole('button', { name: 'Anleitung ausblenden' }))
    expect(s.session.getState().guideHidden).toBe(true)
    unmount()
    const onRequest = customLevel({ guide: twoSteps('onRequest') })
    renderGuide(open(onRequest), onRequest)
    expect(screen.queryByRole('button', { name: 'Anleitung ausblenden' })).toBeNull()
  })

  it('says when a tutorial is done, and when a guide on request is done', () => {
    const level = customLevel({})
    const s = open(level)
    const { unmount } = renderGuide(s, level)
    moveFirst(s)
    act(() => {
      s.session.getState().testAll()
    })
    expect(announced()).toEqual([t('guide.tutorialDone')])
    unmount()
    const onRequest = customLevel({ guide: twoSteps('onRequest') })
    const r = open(onRequest)
    renderGuide(r, onRequest)
    moveFirst(r)
    act(() => {
      r.session.getState().testAll()
    })
    expect(announced()).toEqual([t('guide.allDone')])
  })
})

describe('phones show one view at a time: the step leads to its view (ADR-043)', () => {
  it('a rule step outside the table offers „Zur Tabelle“; wide screens show the table beside the task', () => {
    const level = customLevel({})
    const s = open(level)
    const { unmount } = renderGuide(s, level, { wide: false, view: 'task' })
    fireEvent.click(screen.getByRole('button', { name: 'Zur Tabelle' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'table' })
    unmount()
    renderGuide(s, level, { wide: true, view: 'task' })
    expect(screen.queryByRole('button', { name: 'Zur Tabelle' })).toBeNull()
  })

  it('the single step lives in the debugger, a test in the task view, a new state in table or graph', () => {
    const level = customLevel({
      guide: {
        mode: 'tutorial',
        steps: [{ text: 'Mach einen Einzelschritt.', target: { kind: 'step' }, done: { type: 'ran' } }],
      },
    })
    const { unmount } = renderGuide(open(level), level, { wide: false, view: 'table' })
    fireEvent.click(screen.getByRole('button', { name: 'Zum Debugger' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'debugger' })
    unmount()

    const test = customLevel({
      guide: {
        mode: 'tutorial',
        steps: [{ text: 'Teste.', target: { kind: 'testWorld' }, done: { type: 'passed' } }],
      },
    })
    const second = renderGuide(open(test), test, { wide: false, view: 'table' })
    fireEvent.click(screen.getByRole('button', { name: 'Zur Aufgabe' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: test.id, view: 'task' })
    second.unmount()

    const add = customLevel({
      guide: {
        mode: 'tutorial',
        steps: [
          { text: 'Neuer Zustand.', target: { kind: 'addState' }, done: { type: 'stateCount', min: 2 } },
        ],
      },
    })
    const third = renderGuide(open(add), add, { wide: false, view: 'debugger' })
    expect(screen.getByRole('button', { name: 'Zur Tabelle' })).toBeInTheDocument()
    third.unmount()
    renderGuide(open(add), add, { wide: false, view: 'graph' })
    expect(screen.queryByRole('button', { name: 'Zur Tabelle' })).toBeNull()
  })
})

describe('help while testing (ADR-043, PD-051)', () => {
  it('follows the run: watch it, resume it, debug a failed one, then step through it', () => {
    const level = customLevel({ testCases: [garden('main', 'Hauptgarten', 2)] })
    const s = open(level)
    renderGuide(s, level)
    moveFirst(s)
    act(() => {
      s.session.getState().testSelected()
    })
    expect(announced()).toEqual([t('guide.run.watch')])
    act(() => {
      s.simulation.getState().pause()
    })
    expect(announced()).toEqual([t('guide.run.resume')])
    act(() => {
      s.simulation.getState().setSpeed('max')
      s.simulation.getState().play()
      s.simulation.getState().tick()
    })
    // The panda stops after one step, short of its goal.
    expect(announced()).toEqual([t('guide.run.debug')])
    act(() => {
      s.simulation.getState().reset()
    })
    expect(announced()).toEqual([t('guide.run.step')])
  })

  it('on phones the run hints lead to the view of their button', () => {
    const level = customLevel({ testCases: [garden('main', 'Hauptgarten', 2)] })
    const s = open(level)
    const { unmount } = renderGuide(s, level, { wide: false, view: 'table' })
    moveFirst(s)
    act(() => {
      s.session.getState().testSelected()
      s.simulation.getState().pause()
    })
    // „Fortsetzen“ is below the world.
    expect(announced()).toEqual([t('guide.run.resume')])
    fireEvent.click(screen.getByRole('button', { name: 'Zur Aufgabe' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'task' })
    unmount()
    act(() => {
      s.simulation.getState().setSpeed('max')
      s.simulation.getState().play()
      s.simulation.getState().tick()
      s.simulation.getState().reset()
    })
    // „Einzelschritt“ is in the debugger.
    renderGuide(s, level, { wide: false, view: 'task' })
    expect(announced()).toEqual([t('guide.run.step')])
    fireEvent.click(screen.getByRole('button', { name: 'Zum Debugger' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'debugger' })
  })

  it('once the chosen garden passes, points to the garden that does not pass yet', () => {
    const level = customLevel({
      testCases: [garden('main', 'Hauptgarten', 1), garden('far', 'Weiter Weg', 2)],
    })
    const s = open(level)
    renderGuide(s, level, { wide: false, view: 'table' })
    moveFirst(s)
    runToEnd(s)
    expect(announced()).toEqual([t('guide.run.otherWorld')])
    fireEvent.click(screen.getByRole('button', { name: 'Zur Aufgabe' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'task' })
  })

  it('an acceptor level speaks of words instead of gardens', () => {
    const level = customLevel({
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'classic',
        words: [{ id: 'w1', word: ['pink'], expected: 'accept' }],
      },
      guide: {
        mode: 'tutorial',
        steps: [{ text: 'Teste das Wort.', target: { kind: 'testWorld' }, done: { type: 'passed' } }],
      },
    })
    const s = open(level)
    renderGuide(s, level)
    runToEnd(s)
    expect(announced()).toEqual([t('guide.run.debugWord')])
  })
})

describe('„Vorführung“ (ADR-045)', () => {
  it('offers the demo while the program is still empty and counts it as strong help (ADR-048)', () => {
    const level = customLevel({})
    const s = open(level, {
      startStateId: 's1',
      states: [{ id: 's1', name: 'Zustand 1', selectedSensors: [] }],
      transitions: [],
    })
    renderGuide(s, level, { offerDemo: true })
    expect(screen.getByText(t('demo.offer'))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Vorführung ansehen' }))
    expect(demo().getState().levelId).toBe(level.id)
    expect(demo().getState().playing).toBe(true)
    expect(s.session.getState().strongHelp).toBe(1)
  })

  it('with a program the demo moves to a small button in the header, or below the steps when embedded', () => {
    const level = customLevel({})
    const s = open(level)
    const { unmount } = renderGuide(s, level, { offerDemo: true })
    expect(screen.queryByText(t('demo.offer'))).toBeNull()
    expect(screen.getByRole('button', { name: 'Vorführen' })).toBeInTheDocument()
    unmount()
    renderGuide(s, level, { offerDemo: true, embedded: true })
    // Inside „Hilfe“: the steps only, no own heading and no hiding.
    expect(screen.queryByRole('heading')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Anleitung ausblenden' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Vorführen' }))
    expect(demo().getState().levelId).toBe(level.id)
  })

  it('the demo card can pause, resume and end the demo', () => {
    const level = customLevel({})
    open(level)
    act(() => {
      demo().getState().start(level.id)
    })
    const d = demo().getState().session!
    renderGuide(d, level, { demo: true })
    expect(screen.getByRole('heading', { name: 'Vorführung: So geht es' })).toBeInTheDocument()
    expect(screen.getByText(t('demo.note'))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Anhalten' }))
    expect(demo().getState().playing).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }))
    expect(demo().getState().playing).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Beenden' }))
    expect(demo().getState().levelId).toBeUndefined()
  })

  it('plays the steps by itself, one every few seconds, until the demo is finished', () => {
    vi.useFakeTimers()
    const level = customLevel({
      guide: {
        mode: 'tutorial',
        steps: [twoSteps('tutorial').steps[0]!],
      },
    })
    open(level)
    act(() => {
      demo().getState().start(level.id)
    })
    const d = demo().getState().session!
    renderGuide(d, level, { demo: true })
    expect(announced()).toEqual(['Wähle bei Zustand 1 die Aktion „Vorwärts“.'])
    act(() => {
      vi.advanceTimersByTime(2600)
    })
    // The demo did the step in its own session; the learner's program is untouched.
    expect(d.program.getState().history.present.automaton.transitions[0]?.actions).toEqual(['move'])
    expect(
      levelSession(level.id).program.getState().history.present.automaton.transitions[0]?.actions,
    ).toEqual([])
    expect(demo().getState().finished).toBe(true)
    expect(announced()).toEqual([t('demo.doneShort')])
  })

  it('on a phone outside the world the end of the demo hands over with „Jetzt selbst probieren“', () => {
    const level = customLevel({})
    open(level)
    act(() => {
      demo().getState().start(level.id)
    })
    const d = demo().getState().session!
    // The demo goes to the view of its next step by itself on phones.
    renderGuide(d, level, { demo: true, wide: false, view: 'task' })
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'table' })
    act(() => {
      demo().getState().finish()
    })
    expect(screen.getByRole('status')).toHaveTextContent(t('demo.doneShort'))
    act(() => {
      demo().getState().start(level.id)
    })
    const again = demo().getState().session!
    renderGuide(again, level, { demo: true, wide: false, view: 'table' })
    act(() => {
      demo().getState().finish()
    })
    expect(screen.getByText(t('demo.done'))).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt selbst probieren' }))
    expect(demo().getState().levelId).toBeUndefined()
  })
})

describe('slim guide bar (PD-060, ADR-123)', () => {
  const bar = (fields: Partial<GuideBarOptions> = {}): GuideBarOptions => ({
    expanded: false,
    intro: false,
    onToggle: vi.fn(),
    onClose: vi.fn(),
    closeLabel: 'Hilfe schließen',
    ...fields,
  })

  it('puts the step in a bubble beside its control, with its number and buttons', () => {
    const level = customLevel({
      guide: {
        mode: 'tutorial',
        steps: [
          {
            text: 'Das ist die Regel.',
            target: { kind: 'action', state: 0, rule: 0 },
            done: { type: 'confirm' },
          },
        ],
      },
    })
    const s = open(level)
    const options = bar()
    render(
      <>
        <button type="button" data-guide="action-0-0-0">
          Aktion
        </button>
        <GuidePanel
          level={level}
          guide={level.guide!}
          session={s.session}
          program={s.program}
          simulation={s.simulation}
          view="table"
          wide
          offerDemo
          bar={options}
        />
      </>,
    )
    const control = screen.getByRole('button', { name: 'Aktion' })
    control.getBoundingClientRect = () => ({ top: 300, left: 40, width: 120, height: 32 }) as DOMRect
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    const bubble = screen.getByRole('group', { name: 'Schritt 1 von 1' })
    expect(bubble).toHaveTextContent('Das ist die Regel.')
    expect(scrollIntoView.mock.contexts).toContain(control)
    fireEvent.click(within(bubble).getByRole('button', { name: 'Weiter' }))
    expect(s.session.getState().guideConfirmed).toEqual([0])
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe' }))
    expect(options.onToggle).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe schließen' }))
    expect(options.onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Vorführen' }))
    expect(demo().getState().levelId).toBe(level.id)
  })

  it('keeps a step whose control is in another view in the bar, with the way there', () => {
    const level = customLevel({})
    const s = open(level)
    renderGuide(s, level, { wide: false, view: 'task', bar: bar() })
    const step = screen.getByText('Schritt 1 von 2').parentElement!
    expect(step).toHaveTextContent('Wähle bei Zustand 1 die Aktion „Vorwärts“.')
    fireEvent.click(within(step).getByRole('button', { name: 'Zur Tabelle' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'table' })
  })

  it('shows only the bar row while the full help is open, and the end once every step is done', () => {
    const level = customLevel({ guide: twoSteps('onRequest') })
    const s = open(level)
    const { rerender } = renderGuide(s, level, { bar: bar({ expanded: true }) })
    expect(screen.getByRole('button', { name: 'Hilfe' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('status')).toBeNull()
    moveFirst(s)
    act(() => {
      s.session.getState().testAll()
    })
    rerender(
      <GuidePanel
        level={level}
        guide={level.guide!}
        session={s.session}
        program={s.program}
        simulation={s.simulation}
        view="table"
        wide
        bar={bar()}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent(t('guide.allDone'))
  })
})

describe('GuideHighlight (ADR-046)', () => {
  it('shows nothing (or the fallback) while the element is not on the page, then appears beside it', () => {
    const { unmount } = render(
      <GuideHighlight targetKey="missing" label="Hier klicken" fallback={<p>Anderswo</p>} />,
    )
    expect(screen.getByText('Anderswo')).toBeInTheDocument()
    unmount()
    render(
      <>
        <button type="button" data-guide="here">
          Knopf
        </button>
        <GuideHighlight targetKey="here" label="Hier klicken" />
      </>,
    )
    // Without a size the element is not laid out yet.
    expect(screen.queryByText('Hier klicken')).toBeNull()
    screen.getByRole('button', { name: 'Knopf' }).getBoundingClientRect = () =>
      ({ top: 50, left: 10, width: 80, height: 20 }) as DOMRect
    act(() => {
      window.dispatchEvent(new Event('scroll'))
    })
    // A plain label is decoration for screen readers; the guide announces the step elsewhere.
    expect(screen.getByText('Hier klicken').closest('[aria-hidden="true"]')).not.toBeNull()
  })
})
