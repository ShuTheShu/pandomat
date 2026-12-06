// "Einführung" before a level (PD-016, ADR-046, ADR-047, ADR-102, ADR-113): theory, examples to
// watch and try, the ways into the level, and the levels it leads to. Built-in lessons are the
// content under test. The PixiJS renderer is the WebGL boundary and is replaced here.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  demo,
  levelLibrary,
  levelSession,
  motion,
  navigationStore,
  progress,
  projectLibrary,
  workspace,
} from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { lessonSeen } from '../../state/lessons'
import { FEATURES } from '../features'
import { LessonPage } from './LessonPage'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

const revision = (id: string) => findLevel(levelLibrary().getState(), id)!.level.revision

beforeEach(() => {
  // The examples play on timers: nothing runs unless a test advances them.
  vi.useFakeTimers()
})

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  FEATURES.guideDemo = false
  workspace().dropAllLevelSessions()
  demo().getState().stop()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  progress().getState().reset()
  motion().getState().setReduceMotion(false)
  localStorage.clear()
})

describe('pages without an introduction', () => {
  it('an unknown level leads back to the list', () => {
    render(<LessonPage levelId="no-such-level" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Einführung' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Zu diesem Level gibt es keine Einführung.')
    expect(screen.getByRole('link', { name: 'Zur Levelübersicht' })).toHaveAttribute('href', '#/learn')
  })

  it('a level that brings nothing new leads to the level itself', () => {
    render(<LessonPage levelId="L05-bonsai-schieben" />)
    expect(screen.getByRole('link', { name: 'Zum Level' })).toHaveAttribute(
      'href',
      '#/learn/L05-bonsai-schieben/task',
    )
  })
})

describe('introductions in path 2 (PD-078)', () => {
  it('name path 2 and count chapters and levels within it', () => {
    render(<LessonPage levelId="L50-kehrtwende-einzeln" />)
    expect(screen.getByText('Einführung vor Level 1 in Pfad 2 · Eine Aktion pro Regel')).toBeInTheDocument()
  })
})

describe('the first introduction: „Willkommen im Garten“ (ADR-049)', () => {
  it('names the page, its place on the path, and is remembered as read', () => {
    expect(lessonSeen('L10-erste-schritte')).toBe(false)
    render(<LessonPage levelId="L10-erste-schritte" />)
    expect(screen.getByText('Einführung', { selector: '.page-kind-chip' })).toBeInTheDocument()
    expect(screen.getByText('Lesen und ausprobieren – hier wird nichts geprüft.')).toBeInTheDocument()
    expect(screen.getByText('Einführung vor Level 1 · Den Panda kennenlernen')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Willkommen im Garten' })).toBeInTheDocument()
    expect(lessonSeen('L10-erste-schritte')).toBe(true)
  })

  it('shows the garden things and pictures (not buttons) of the controls', () => {
    render(<LessonPage levelId="L10-erste-schritte" />)
    const garden = screen.getByRole('region', { name: /Der Garten/ })
    expect(within(garden).getByText('Bonsai im Kübel')).toBeInTheDocument()
    expect(screen.getAllByText('So sehen die Knöpfe aus. Hier sind es nur Bilder.')).toHaveLength(2)
    expect(screen.getByText('„Fertig – Panda hält an“')).toBeInTheDocument()
    // The section explains more behind „Mehr lesen“.
    expect(screen.getAllByText('Mehr lesen').length).toBeGreaterThan(0)
  })

  it('offers only „Ich probiere es gleich selbst“ for a level without a guide, and lists its levels', () => {
    render(<LessonPage levelId="L10-erste-schritte" />)
    const ways = screen.getByRole('contentinfo', { name: 'Wie möchtest du anfangen?' })
    expect(
      within(ways)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Ich probiere es gleich selbst'])
    expect(within(ways).queryByRole('button')).toBeNull()
    const missions = screen.getByRole('region', { name: 'Aufgaben zu dieser Einführung' })
    expect(within(missions).getByRole('link', { name: 'Erste Schritte' })).toHaveAttribute(
      'href',
      '#/learn/L10-erste-schritte/task',
    )
    expect(missions).toHaveTextContent('Noch nicht begonnen')
    act(() => {
      progress().getState().markCompleted('L10-erste-schritte', revision('L10-erste-schritte'))
    })
    expect(missions).toHaveTextContent('Abgeschlossen ✓')
    expect(missions).toHaveTextContent(
      'Alle Aufgaben geschafft – diese Einführung ist im Lernbuch jetzt golden.',
    )
  })
})

describe('the ways into a guide level (ADR-047, ADR-102)', () => {
  it('a tutorial level opens with the guide, or with it hidden to try alone', () => {
    render(<LessonPage levelId="L47-anleitung-zwei-schritte" />)
    const session = levelSession('L47-anleitung-zwei-schritte').session
    fireEvent.click(screen.getByRole('link', { name: 'Ich probiere es gleich selbst' }))
    expect(session.getState().guideHidden).toBe(true)
    fireEvent.click(screen.getByRole('link', { name: "Los geht's mit der Anleitung" }))
    expect(session.getState().guideHidden).toBe(false)
    expect(
      screen.getByText(/Du kannst sie im Level jederzeit ausblenden und wieder zeigen/),
    ).toBeInTheDocument()
  })

  it('a level with a guide on request opens with „Ich komme gar nicht weiter“ (counted as strong help)', () => {
    render(<LessonPage levelId="L04-bluete-ablegen" />)
    fireEvent.click(screen.getByRole('button', { name: 'Schritt für Schritt mit Anleitung' }))
    const session = levelSession('L04-bluete-ablegen').session.getState()
    expect(session.helpOpen).toBe(true)
    expect(session.helpTopic).toBe('stuck')
    expect(session.strongHelp).toBe(1)
    expect(navigationStore().getState().route).toEqual({
      area: 'level',
      levelId: 'L04-bluete-ablegen',
      view: 'task',
    })
    expect(screen.getByText(/Die Anleitung ist freiwillig/)).toBeInTheDocument()
  })

  it('with the demo switched on (PD-045) „Erst zuschauen“ starts it and opens the level', () => {
    FEATURES.guideDemo = true
    render(<LessonPage levelId="L04-bluete-ablegen" />)
    expect(screen.getByText(/Die Vorführung zeigt dir einmal/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Erst zuschauen: Vorführung' }))
    expect(demo().getState().levelId).toBe('L04-bluete-ablegen')
    expect(levelSession('L04-bluete-ablegen').session.getState().strongHelp).toBe(1)
    expect(navigationStore().getState().route).toEqual({
      area: 'level',
      levelId: 'L04-bluete-ablegen',
      view: 'task',
    })
  })
})

describe('examples to watch and try (ADR-113)', () => {
  const example = () => screen.getByRole('region', { name: 'Beispielprogramm: Zustände und Regeln' })

  it('plays by itself, can be paused, and becomes editable with „Selbst ausprobieren“', () => {
    render(<LessonPage levelId="L04-bluete-ablegen" />)
    const pause = screen.getByRole('button', { name: 'Anhalten' })
    expect(pause).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(pause)
    expect(screen.getByRole('button', { name: 'Abspielen' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByText('Probier es aus:')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Selbst ausprobieren' }))
    expect(screen.getByText(/Tippe auf die Aktion und dann auf „ändern“/)).toBeInTheDocument()
    // The task: turn right instead of left.
    fireEvent.click(
      within(example()).getByRole('button', { name: /^Aktion 1 von Regel 1 .*: Links drehen$/ }),
    )
    fireEvent.click(within(example()).getByRole('button', { name: 'ändern' }))
    fireEvent.click(within(example()).getByRole('button', { name: 'Rechts drehen' }))
    expect(screen.getAllByRole('status').some((el) => el.textContent.includes('Geschafft!'))).toBe(true)
    // „Beispiel zurücksetzen“ brings the program of the introduction back.
    fireEvent.click(screen.getByRole('button', { name: 'Beispiel zurücksetzen' }))
    expect(
      within(example()).getByRole('button', { name: /^Aktion 1 von Regel 1 .*: Links drehen$/ }),
    ).toBeInTheDocument()
  })

  it('waits for „Abspielen“ with „Bewegung reduzieren“', () => {
    act(() => {
      motion().getState().setReduceMotion(true)
    })
    render(<LessonPage levelId="L04-bluete-ablegen" />)
    expect(screen.getByRole('button', { name: 'Abspielen' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('an example with table and graph starts in the table and shows the view the learner picks', async () => {
    // The graph is loaded on demand: real timers let the import settle.
    vi.useRealTimers()
    // React Flow needs these browser APIs to draw the graph in jsdom.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {
          // No sizes in jsdom.
        }
        unobserve() {
          // Nothing observed.
        }
        disconnect() {
          // Nothing observed.
        }
      },
    )
    vi.stubGlobal(
      'DOMMatrixReadOnly',
      class {
        readonly m22 = 1
      },
    )
    render(<LessonPage levelId="L49-anleitung-erst-bluete-dann-felsen" />)
    const views = screen.getByRole('group', { name: 'Ansicht des Beispiels' })
    expect(within(views).getByRole('button', { name: 'Tabelle' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(views).getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(within(views).getByRole('button', { name: 'Graph' }))
    expect(within(views).getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByRole('region', { name: /^Zustandsdiagramm des Programms/ })).toBeInTheDocument()
  })
})

describe('introductions of acceptor news and bonus levels (PD-076, concept §3.4)', () => {
  it('shows what is new in the table', () => {
    render(<LessonPage levelId="L36-das-letzte-zeichen" />)
    expect(screen.getByRole('heading', { name: 'Neu in der Tabelle' })).toBeInTheDocument()
  })

  it('names a bonus level as such', () => {
    render(<LessonPage levelId="L40-genau-zwei-blueten" />)
    expect(screen.getByText(/^Einführung vor einem Knobel-Level/)).toBeInTheDocument()
    const missions = screen.getByRole('region', { name: 'Aufgaben zu dieser Einführung' })
    expect(within(missions).getAllByText('Knobel').length).toBeGreaterThan(0)
  })
})
