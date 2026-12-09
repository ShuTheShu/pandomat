// One „Hilfe“ per level (PD-017, ADR-047, ADR-048): the questions it offers, their answers, the
// onboarding (ADR-043), the counting of strong help, and the slim guide bar of guide levels (PD-060).
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LevelGuide } from '../../core/guide'
import type { Automaton, Level, TestCase, World } from '../../core/types'
import { t } from '../../i18n'
import { createDocumentHistory } from '../../state/document-history'
import { guideBarIntroSeen } from '../../state/guide-bar'
import {
  demo,
  levelLibrary,
  levelSession,
  navigationStore,
  onboarding,
  progress,
  projectLibrary,
  workspace,
} from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import type { LevelSession } from '../../state/level-session'
import { HelpPanel } from './HelpPanel'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

const world: World = {
  width: 6,
  height: 3,
  topology: 'torus',
  panda: { x: 0, y: 1, direction: 'east' },
  rocks: [{ x: 4, y: 1 }],
  bonsais: [],
  blossoms: [],
}
/** „Gerade viele Bambusse“ with one next state per symbol: one run, one state per column. */
const EVEN: Automaton = {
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

const main = (goalX: number): TestCase => ({
  id: 'main',
  name: 'Hauptgarten',
  role: 'main',
  required: true,
  visibility: 'visible',
  world,
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: goalX, y: 1 }] },
  maxSteps: 20,
})

const walker: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 's1', to: 's1', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 's1', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
/** A rule reads a sensor its state does not select: a program error. */
const broken: Automaton = { ...walker, states: [{ id: 's1', name: 'Laufen', selectedSensors: [] }] }
const crasher: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Laufen', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['move'] }],
}
const spinner: Automaton = {
  startStateId: 's1',
  states: [{ id: 's1', name: 'Drehen', selectedSensors: [] }],
  transitions: [{ id: 't1', from: 's1', to: 's1', conditions: {}, actions: ['turnLeft'] }],
}

const guide = (mode: LevelGuide['mode']): LevelGuide => ({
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
    id: `help-test-${String(counter)}`,
    revision: 1,
    metadata: { title: 'Hilfe-Level', description: 'Lauf bis vor den Felsen.', difficulty: 1 },
    testCases: [main(3)],
    hints: ['Der Panda soll laufen.', 'Nimm den Sensor „Felsen vorne?“.'],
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
  readonly introduce?: boolean
  readonly prominent?: boolean
  readonly offerDemo?: boolean
  readonly demo?: boolean
}

function renderHelp(s: LevelSession, level: Level, options: Options = {}) {
  const { view = 'task', wide = true, ...rest } = options
  return render(
    <HelpPanel
      level={level}
      session={s.session}
      program={s.program}
      simulation={s.simulation}
      view={view}
      wide={wide}
      {...rest}
    />,
  )
}

const openHelp = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Hilfe' }))
}
const questions = () =>
  within(screen.getByRole('group', { name: 'Wobei brauchst du Hilfe?' }))
    .getAllByRole('button')
    .map((b) => b.textContent)
const answer = () => document.querySelector<HTMLElement>('.help-answer')!

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  workspace().dropAllLevelSessions()
  demo().getState().stop()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
  onboarding().getState().reset()
  localStorage.clear()
})

describe('closed help (ADR-047)', () => {
  it('is one button; the first levels explain it next to the button (ADR-045)', () => {
    const level = customLevel({})
    const s = open(level)
    const { unmount } = renderHelp(s, level, { prominent: true })
    expect(screen.getByRole('button', { name: 'Hilfe' })).toHaveAccessibleDescription(
      t('levelHelp.requestHint'),
    )
    unmount()
    renderHelp(s, level)
    expect(screen.getByRole('button', { name: 'Hilfe' })).not.toHaveAccessibleDescription()
    expect(screen.queryByText(t('levelHelp.requestHint'))).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Hilfe' })).toBeNull()
  })

  it('opens with the questions of the level and asks to choose one', () => {
    const level = customLevel({})
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    expect(s.session.getState().helpOpen).toBe(true)
    expect(screen.getByRole('heading', { name: 'Hilfe' })).toBeInTheDocument()
    expect(questions()).toEqual([
      'Was muss ich nochmal tun?',
      'Gib mir einen Tipp',
      'Ich komme gar nicht weiter',
      'Wie baue ich ein Programm?',
    ])
    expect(answer()).toHaveTextContent('Wähle eine Frage. Die Antwort erscheint hier.')
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe schließen' }))
    expect(s.session.getState().helpOpen).toBe(false)
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument()
  })

  it('a level without hints offers neither tips nor „Ich komme gar nicht weiter“', () => {
    const level = customLevel({ hints: [] })
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    expect(questions()).toEqual(['Was muss ich nochmal tun?', 'Wie baue ich ein Programm?'])
  })
})

describe('answers to the questions (ADR-047, ADR-048)', () => {
  it('„Was muss ich nochmal tun?“ tells the task again and marks the chosen question', () => {
    const level = customLevel({})
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Was muss ich nochmal tun?' }))
    expect(screen.getByRole('button', { name: 'Was muss ich nochmal tun?' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(answer()).toHaveTextContent('Lauf bis vor den Felsen.')
  })

  it('shows the tips one at a time and says when the last one was given', () => {
    const level = customLevel({})
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Gib mir einen Tipp' }))
    expect(
      within(answer())
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Tipp 1: Der Panda soll laufen.'])
    fireEvent.click(screen.getByRole('button', { name: 'Noch ein Tipp (2 von 2)' }))
    expect(s.session.getState().hintsShown).toBe(2)
    expect(within(answer()).getAllByRole('listitem')).toHaveLength(2)
    expect(answer()).toHaveTextContent('Das war der letzte Tipp.')
    expect(screen.queryByRole('button', { name: /Noch ein Tipp/ })).toBeNull()
  })

  it('after the last tip of a guide level points to „Ich komme gar nicht weiter“', () => {
    const level = customLevel({ guide: guide('onRequest'), hints: ['Nur ein Tipp.'] })
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Gib mir einen Tipp' }))
    expect(answer()).toHaveTextContent(t('levelHelp.lastHintStuck'))
  })

  it('„Ich komme gar nicht weiter“ without a guide gives the most concrete tip and counts once (ADR-048)', () => {
    const level = customLevel({})
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Ich komme gar nicht weiter' }))
    expect(answer()).toHaveTextContent('Der genaueste Tipp: Nimm den Sensor „Felsen vorne?“.')
    expect(s.session.getState().strongHelp).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Ich komme gar nicht weiter' }))
    expect(s.session.getState().strongHelp).toBe(1)
  })

  it('„Wie baue ich ein Programm?“ explains the editor, the locks and a program taken over', () => {
    const level = customLevel({
      start: { purpose: 'continue', automaton: walker },
      locks: { editable: ['actions'] },
    })
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Wie baue ich ein Programm?' }))
    expect(answer()).toHaveTextContent(t('help.intro'))
    expect(answer()).toHaveTextContent(t('levelHelp.locks'))
    expect(answer()).toHaveTextContent(t('levelHelp.takeover'))
  })

  it('an acceptor level asks „Wie baue ich einen Akzeptor?“ instead', () => {
    const level = customLevel({
      mode: 'acceptor',
      testCases: [],
      acceptor: {
        alphabet: ['none', 'pink'],
        stage: 'classic',
        words: [{ id: 'w1', word: ['pink'], expected: 'accept' }],
      },
    })
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Wie baue ich einen Akzeptor?' }))
    expect(answer()).toHaveTextContent(t('acceptorHelp.intro'))
  })
})

describe('help for the situation: a failed test or an error (ADR-047)', () => {
  it('a failed world puts „Warum klappt es nicht?“ first and names the missed goal', () => {
    const level = customLevel({ testCases: [main(2)] })
    const s = open(level)
    renderHelp(s, level)
    act(() => {
      s.session.getState().testAll()
    })
    // The closed help offers the question of the situation next to „Hilfe“.
    fireEvent.click(screen.getByRole('button', { name: 'Warum klappt es nicht?' }))
    expect(questions()[0]).toBe('Warum klappt es nicht?')
    expect(answer()).toHaveTextContent(t('levelHelp.why.fail'))
    expect(within(answer()).getByRole('listitem')).toHaveTextContent(
      'Der Panda soll auf Feld (2 | 1) stehen.',
    )
    expect(answer()).toHaveTextContent(t('guide.run.debug'))
  })

  it('on a phone outside the task view the answer leads to the world with „Zur Aufgabe“', () => {
    const level = customLevel({ testCases: [main(2)] })
    const s = open(level)
    renderHelp(s, level, { wide: false, view: 'table' })
    act(() => {
      s.session.getState().testAll()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Warum klappt es nicht?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Zur Aufgabe' }))
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'task' })
  })

  it('a run stopped by the step limit asks for a rule that leads to „Stopp“', () => {
    const level = customLevel({})
    const s = open(level, spinner)
    renderHelp(s, level)
    act(() => {
      s.session.getState().testAll()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Warum klappt es nicht?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.why.limit', { max: 20 }))
  })

  it('program errors put „Erkläre den Fehler“ first; „Anzeigen“ selects the rule and opens the table on phones', () => {
    const level = customLevel({})
    const s = open(level, broken)
    renderHelp(s, level, { wide: false, view: 'task' })
    fireEvent.click(screen.getByRole('button', { name: 'Erkläre den Fehler' }))
    expect(questions()[0]).toBe('Erkläre den Fehler')
    expect(answer()).toHaveTextContent(t('levelHelp.error.program'))
    expect(answer()).toHaveTextContent('Bedingung auf inaktivem Sensor')
    // Both rules read the sensor: one entry each, the first leads to the first rule.
    const show = within(answer()).getAllByRole('button', { name: 'Anzeigen' })
    expect(show).toHaveLength(2)
    fireEvent.click(show[0]!)
    expect(s.program.getState().selection).toEqual({ kind: 'transition', id: 't1' })
    expect(navigationStore().getState().route).toEqual({ area: 'level', levelId: level.id, view: 'table' })
  })

  it('a question that no longer fits is no longer answered (the error was fixed)', () => {
    const level = customLevel({})
    const s = open(level, broken)
    renderHelp(s, level)
    fireEvent.click(screen.getByRole('button', { name: 'Erkläre den Fehler' }))
    act(() => {
      s.program.setState({ history: createDocumentHistory({ automaton: walker, layout: {} }) })
    })
    expect(screen.queryByRole('button', { name: 'Erkläre den Fehler' })).toBeNull()
    expect(answer()).toHaveTextContent('Wähle eine Frage. Die Antwort erscheint hier.')
  })

  it('a run error explains the failed action relative to the panda (PD-055)', () => {
    const level = customLevel({})
    const s = open(level, crasher)
    renderHelp(s, level)
    act(() => {
      s.session.getState().testAll()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Erkläre den Fehler' }))
    expect(answer()).toHaveTextContent(t('levelHelp.error.run'))
    expect(answer()).toHaveTextContent('Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.')
    expect(answer()).toHaveTextContent(t('learn.result.errorHint'))
  })

  it('a direct-control level has no program: no „Wie baue ich …?“ and no way to the debugger', () => {
    const level = customLevel({ mode: 'direct', testCases: [main(2)] })
    const s = open(level)
    renderHelp(s, level, { wide: false, view: 'debugger' })
    act(() => {
      s.session.getState().finishDirect()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Warum klappt es nicht?' }))
    expect(questions()).not.toContain('Wie baue ich ein Programm?')
    expect(answer()).toHaveTextContent(t('levelHelp.why.direct'))
    expect(screen.queryByRole('button', { name: 'Zur Aufgabe' })).toBeNull()
  })
})

describe('help in „Was passiert?“ and „Gleich oder verschieden?“ levels (concept §6.3, ADR-104)', () => {
  const predict = () =>
    customLevel({
      task: {
        type: 'predict',
        program: walker,
        questions: [{ id: 'q1', kind: 'outcome', testCaseId: 'main' }],
      },
    })

  it('offers „Wie lese ich ein Programm?“ and never „Erkläre den Fehler“ for the given program', () => {
    const level = predict()
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    expect(questions()).toEqual([
      'Was muss ich nochmal tun?',
      'Gib mir einen Tipp',
      'Ich komme gar nicht weiter',
      'Wie lese ich ein Programm?',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'Wie lese ich ein Programm?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.read.intro'))
    expect(answer()).toHaveTextContent(t('levelHelp.read.end'))
  })

  it('after a wrong answer names the answer given, the right one and the way to the debugger', () => {
    const level = predict()
    const s = open(level)
    renderHelp(s, level, { wide: false, view: 'table' })
    act(() => {
      s.session.getState().setAnswer('q1', 'neverStops')
      s.session.getState().checkAnswers()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Warum stimmt meine Antwort nicht?' }))
    const line = within(answer()).getByRole('listitem')
    // The outcome texts end with a full stop of their own; the sentence has one, not two.
    expect(line).toHaveTextContent(
      /^Frage 1: Deine Antwort war: Er hört nie auf\. Richtig ist: Er hält an\.$/,
    )
    expect(answer()).toHaveTextContent(t('levelHelp.whyPredictDebug'))
    expect(within(answer()).getByRole('button', { name: 'Zur Aufgabe' })).toBeInTheDocument()
  })

  const distinguish = () => {
    const state = { id: 'a', name: 'A', selectedSensors: ['blossomKind' as const], accepting: true }
    const program = (symbol: 'none' | 'any'): Automaton => ({
      kind: 'acceptor',
      startStateId: 'a',
      states: [state],
      transitions: [{ id: 'x', from: 'a', to: 'a', conditions: { blossomKind: symbol }, actions: ['move'] }],
    })
    return customLevel({
      mode: 'acceptor',
      testCases: [],
      acceptor: { alphabet: ['none', 'pink'], stage: 'classic', words: [] },
      task: { type: 'distinguish', programs: [program('any'), program('none')], names: ['Mia', 'Ben'] },
    })
  }

  it('„Wie vergleiche ich zwei Automaten?“ explains equivalence', () => {
    const level = distinguish()
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Wie vergleiche ich zwei Automaten?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.compare.intro'))
    expect(answer()).toHaveTextContent(t('levelHelp.compare.same'))
  })

  it('explains a wrong „Sie sagen immer dasselbe“ with the length of a counterexample', () => {
    const level = distinguish()
    const s = open(level)
    renderHelp(s, level)
    act(() => {
      s.session.getState().answerDistinguish('same')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Warum stimmt meine Antwort nicht?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.whyDistinguishSame', { n: 1 }))
  })

  it('explains a word on which both say the same', () => {
    const level = distinguish()
    const s = open(level)
    renderHelp(s, level)
    act(() => {
      // The empty word: both accept.
      s.session.getState().answerDistinguish('word')
    })
    fireEvent.click(screen.getByRole('button', { name: 'Warum stimmt meine Antwort nicht?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.whyDistinguishWord'))
  })
})

describe('introduction in the first program level (PD-009, ADR-043)', () => {
  it('opens by itself with the next step, without counting it as help the learner asked for', () => {
    const level = customLevel({})
    const s = open(level)
    renderHelp(s, level, { introduce: true })
    expect(screen.getByText(t('levelHelp.introShort'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ich komme gar nicht weiter' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(s.session.getState().strongHelp).toBe(0)
    expect(onboarding().getState().active).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe schließen' }))
    expect(onboarding().getState().active).toBe(false)
  })

  it('ends with the level', () => {
    const level = customLevel({})
    const s = open(level)
    renderHelp(s, level, { introduce: true })
    act(() => {
      progress().getState().markCompleted(level.id, level.revision)
    })
    expect(onboarding().getState().active).toBe(false)
  })
})

describe('„Anleitung“ levels: the slim guide bar (PD-013, PD-060, ADR-102)', () => {
  it('shows the current step in the bar with its number, and the bar explains itself once', () => {
    const level = customLevel({ guide: guide('tutorial') })
    const s = open(level)
    const { unmount } = renderHelp(s, level)
    const bar = screen.getByRole('region', { name: 'Hilfe' })
    expect(within(bar).getByRole('button', { name: /Hilfe/ })).toHaveAttribute('aria-expanded', 'false')
    expect(within(bar).getByText(t('guide.barIntro'))).toBeInTheDocument()
    expect(within(bar).getByText('Schritt 1 von 2')).toBeInTheDocument()
    expect(within(bar).getByRole('status')).toHaveTextContent('Wähle bei Zustand 1 die Aktion „Vorwärts“.')
    expect(guideBarIntroSeen()).toBe(true)
    unmount()
    renderHelp(s, level)
    expect(screen.queryByText(t('guide.barIntro'))).toBeNull()
  })

  it('opens the full card from the bar and folds it back, keeping the focus on the control (wide)', async () => {
    const level = customLevel({ guide: guide('tutorial') })
    const s = open(level)
    renderHelp(s, level, { wide: true })
    fireEvent.click(screen.getByRole('button', { name: /^Hilfe/ }))
    expect(screen.getByRole('heading', { name: 'Anleitung: Schritt für Schritt' })).toBeInTheDocument()
    const collapse = screen.getByRole('button', { name: /Kleiner/ })
    await waitFor(() => {
      expect(collapse).toHaveFocus()
    })
    fireEvent.click(collapse)
    expect(screen.queryByRole('heading', { name: 'Anleitung: Schritt für Schritt' })).toBeNull()
    const chip = screen.getByRole('button', { name: /^Hilfe/ })
    await waitFor(() => {
      expect(chip).toHaveFocus()
    })
  })

  it('on phones the open card is a sheet below the bar; Escape folds it', () => {
    const level = customLevel({ guide: guide('tutorial') })
    const s = open(level)
    renderHelp(s, level, { wide: false })
    fireEvent.click(screen.getByRole('button', { name: /^Hilfe/ }))
    // The bar stays as the handle of the sheet.
    expect(screen.getByRole('region', { name: 'Hilfe' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Hilfe/ })).toHaveAttribute('aria-expanded', 'true')
    const heading = screen.getByRole('heading', { name: 'Anleitung: Schritt für Schritt' })
    fireEvent.keyDown(heading, { key: 'Enter' })
    expect(screen.getByRole('heading', { name: 'Anleitung: Schritt für Schritt' })).toBeInTheDocument()
    fireEvent.keyDown(heading, { key: 'Escape' })
    expect(screen.queryByRole('heading', { name: 'Anleitung: Schritt für Schritt' })).toBeNull()
  })

  it('can be hidden to try alone and comes back with one click (ADR-102)', () => {
    const level = customLevel({ guide: guide('tutorial') })
    const s = open(level)
    renderHelp(s, level)
    fireEvent.click(screen.getByRole('button', { name: 'Anleitung ausblenden' }))
    expect(s.session.getState().guideHidden).toBe(true)
    expect(screen.queryByRole('region', { name: 'Hilfe' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Anleitung zeigen' }))
    expect(s.session.getState().guideHidden).toBe(false)
    expect(screen.getByRole('region', { name: 'Hilfe' })).toBeInTheDocument()
  })

  it('the demo plays with its own card instead of the help (ADR-045)', () => {
    const level = customLevel({ guide: guide('tutorial') })
    const s = open(level)
    renderHelp(s, level, { demo: true })
    expect(screen.getByRole('heading', { name: 'Vorführung: So geht es' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Hilfe' })).toBeNull()
  })
})

describe('levels with a guide on request: „Ich komme gar nicht weiter“ (PD-060)', () => {
  it('folds the help into the slim bar with the next step, counted as strong help', () => {
    const level = customLevel({ guide: guide('onRequest') })
    const s = open(level)
    renderHelp(s, level)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Ich komme gar nicht weiter' }))
    expect(s.session.getState().strongHelp).toBe(1)
    expect(screen.queryByRole('heading', { name: 'Hilfe' })).toBeNull()
    const bar = screen.getByRole('region', { name: 'Hilfe' })
    expect(within(bar).getByRole('status')).toHaveTextContent('Wähle bei Zustand 1 die Aktion „Vorwärts“.')
    // From the bar the full help opens again, with the steps inside it.
    fireEvent.click(within(bar).getByRole('button', { name: 'Hilfe' }))
    expect(screen.getByRole('heading', { name: 'Hilfe' })).toBeInTheDocument()
    expect(answer()).toHaveTextContent('Wähle bei Zustand 1 die Aktion „Vorwärts“.')
    fireEvent.click(screen.getByRole('button', { name: /Kleiner/ }))
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Hilfe' })).getByRole('button', { name: 'Hilfe schließen' }),
    )
    expect(s.session.getState().helpOpen).toBe(false)
    expect(screen.getByRole('button', { name: 'Hilfe' })).toBeInTheDocument()
  })

  it('on phones the open help with the guide is a sheet that Escape folds back into the bar', () => {
    const level = customLevel({ guide: guide('onRequest') })
    const s = open(level)
    renderHelp(s, level, { wide: false })
    openHelp()
    // Opening from „Hilfe“ shows the full card as a sheet; Escape closes it.
    fireEvent.keyDown(screen.getByRole('heading', { name: 'Hilfe' }), { key: 'Escape' })
    expect(s.session.getState().helpOpen).toBe(false)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Ich komme gar nicht weiter' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hilfe', expanded: false }))
    // The bar is the handle; Escape in the sheet folds it back instead of closing the help.
    expect(screen.getByRole('button', { name: 'Hilfe', expanded: true })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('heading', { name: 'Hilfe' }), { key: 'Escape' })
    expect(s.session.getState().helpOpen).toBe(true)
    expect(screen.queryByRole('heading', { name: 'Hilfe' })).toBeNull()
  })
})

describe('„Wie …?“ fits the task of paths 3 and 4 (PD-079, PD-081, PD-083)', () => {
  const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level
  const howto = (id: string, label: string) => {
    const level = builtIn(id)
    // A step-by-step guide takes the place of the questions: compare a copy without it.
    const { guide, ...rest } = level
    const plain: Level = guide?.mode === 'tutorial' ? { ...rest, id: `${id}-copy` } : level
    renderHelp(plain === level ? levelSession(id) : open(plain), plain)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: label }))
    return answer()
  }

  it.each([
    ['L65-gibt-es-einen-lauf', 'Wie verfolge ich die Läufe?', 'levelHelp.readRuns.split'],
    ['L67-in-welchen-zustaenden', 'Wie laufe ich mit?', 'levelHelp.follow.union'],
    ['L82-wohin-ohne-lesen', 'Wie laufe ich mit?', 'levelHelp.readRuns.jumps'],
    ['L109-mitlaufen-mit-sprung', 'Wie laufe ich mit?', 'levelHelp.readRuns.jumps'],
    ['L112-spruenge-in-der-tabelle', 'Wie fülle ich die Zustandstabelle aus?', 'levelHelp.readRuns.jumps'],
    ['L102-die-zustandstabelle', 'Wie fülle ich die Zustandstabelle aus?', 'levelHelp.stateTable.union'],
    ['L115-die-sprungtabelle', 'Wie fülle ich die Sprungtabelle aus?', 'levelHelp.jumpTable.reach'],
    ['L87-bambus-dann-luecke', 'Wie lese ich ein Muster?', 'levelHelp.readPattern.end'],
    ['L90-klammern', 'Wie vergleiche ich zwei Muster?', 'levelHelp.comparePatterns.intro'],
    ['L92-nur-bambus-als-muster', 'Wie schreibe ich ein Muster?', 'levelHelp.writePattern.brackets'],
  ] as const)('%s: „%s“', (id, label, key) => {
    const text = howto(id, label)
    expect(text).toHaveTextContent(t(key))
    // Nothing about sensors or „Stopp“ where there is no program.
    expect(text).not.toHaveTextContent(t('levelHelp.read.end'))
  })

  it('„Lauf finden“ says how to choose and go back', () => {
    expect(howto('L64-finde-einen-lauf', 'Wie finde ich einen Lauf?')).toHaveTextContent(
      t('levelHelp.findRun.back'),
    )
  })

  it('in L65 the runs are followed without jumps; in a DFA there is one run', () => {
    expect(howto('L65-gibt-es-einen-lauf', 'Wie verfolge ich die Läufe?')).not.toHaveTextContent(
      t('levelHelp.readRuns.jumps'),
    )
  })

  it('„Mitlaufen“ with several runs ticks all targets; with one run one state per column (PD-085)', () => {
    const sets = howto('L66-alle-laeufe', 'Wie laufe ich mit?')
    expect(sets).toHaveTextContent(t('levelHelp.follow.union'))
    expect(sets).not.toHaveTextContent(t('levelHelp.follow.single'))
    cleanup()
    const base = builtIn('L66-alle-laeufe')
    const one: Level = {
      ...base,
      id: 'follow-one-run',
      // One next state per symbol: the same words, without „mehrere Folgezustände“.
      acceptor: {
        alphabet: base.acceptor?.alphabet ?? [],
        stage: 'explicit',
        words: base.acceptor?.words ?? [],
      },
      task: { type: 'followRun', program: EVEN },
    }
    renderHelp(open(one), one)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Wie laufe ich mit?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.follow.single'))
  })

  it('„Finde alle Läufe“ asks for every run, also those to Nein (PD-088)', () => {
    const base = builtIn('L65-gibt-es-einen-lauf')
    if (base.task?.type !== 'predict' || base.task.program === undefined) throw new Error('L65 has a program')
    const all: Level = {
      ...base,
      id: 'find-all',
      task: { type: 'findRun', program: base.task.program, all: true },
    }
    renderHelp(open(all), all)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Wie finde ich alle Läufe?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.findRun.all'))
    expect(answer()).not.toHaveTextContent(t('levelHelp.findRun.done'))
  })

  it('the state table of an automaton with one next state per symbol is filled in state by state (PD-087)', () => {
    const base = builtIn('L102-die-zustandstabelle')
    const dfa: Level = {
      ...base,
      id: 'dfa-table',
      acceptor: { alphabet: ['none', 'pink'], stage: 'explicit', words: [] },
      task: { type: 'stateTable', program: EVEN },
    }
    renderHelp(open(dfa), dfa)
    openHelp()
    fireEvent.click(screen.getByRole('button', { name: 'Wie fülle ich die Zustandstabelle aus?' }))
    expect(answer()).toHaveTextContent(t('levelHelp.stateTable.pickSingle'))
    expect(answer()).not.toHaveTextContent(t('levelHelp.stateTable.union'))
  })

  it('building with several next states or jumps explains runs, not „✕ Nein (sofort)“', () => {
    expect(howto('L69-das-vorletzte-zeichen', 'Wie baue ich einen Akzeptor?')).toHaveTextContent(
      t('acceptorHelp.trap.nextStates'),
    )
    cleanup()
    const jumps = howto('L80-erst-das-eine-dann-das-andere', 'Wie baue ich einen Akzeptor?')
    expect(jumps).toHaveTextContent(t('acceptorHelp.trap.jumps'))
    expect(jumps).not.toHaveTextContent('Nein (sofort)')
  })
})
