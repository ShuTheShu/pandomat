import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { LEARN_PATHS, levelsOfPath, type LearnPath } from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { levelLibrary, levelSession, motion, progress, projectLibrary, workspace } from '../../state/hooks'
import { actionAnimationMs } from '../../state/simulation'
import { CELEBRATION_PAUSE_MS, celebrationDelayMs, LevelCompleteDialog } from './LevelCompleteDialog'

const run = (step: number) => ({ snapshot: { step } })
const animation = (step: number, actions: number) => ({ step, frames: Array.from({ length: actions + 1 }) })

describe('delay of „Super, geschafft!“ (PD-063)', () => {
  it('waits for the last step animation, then a short pause', () => {
    expect(celebrationDelayMs({ run: run(3), animation: animation(3, 2), speed: 'normal' }, false)).toBe(
      2 * actionAnimationMs('normal') + CELEBRATION_PAUSE_MS,
    )
  })

  it('only pauses when the final step has no animation of its own', () => {
    expect(celebrationDelayMs({ run: run(4), animation: animation(3, 1), speed: 'slow' }, false)).toBe(
      CELEBRATION_PAUSE_MS,
    )
    expect(celebrationDelayMs({ run: undefined, animation: undefined, speed: 'normal' }, false)).toBe(
      CELEBRATION_PAUSE_MS,
    )
  })

  it('opens at once with reduced motion', () => {
    expect(celebrationDelayMs({ run: run(3), animation: animation(3, 2), speed: 'slow' }, true)).toBe(0)
  })
})

// Built-in levels of the path: „Der Bambus am Felsen“ leads to „Bis zum Bambus schieben“ and has
// the bonus level „Lücken füllen“ branching off; „Labyrinth“ has two; the last main level has none
// after it.
const BRANCHING = 'L03-zwei-blueten'
const SEVERAL_BRANCHES = 'L30-labyrinth'
const LAST_MAIN = 'L45-keine-gleichen-nachbarn'

function builtIn(id: string) {
  const level = findLevel(levelLibrary().getState(), id)?.level
  if (level === undefined) throw new Error(`missing built-in level ${id}`)
  return level
}

function renderDialog(id: string, options: { builtIn?: boolean; onRetry?: () => void } = {}) {
  const level = builtIn(id)
  const s = levelSession(id)
  const onRetry = options.onRetry ?? vi.fn()
  render(
    <>
      <button type="button">Garten testen</button>
      <LevelCompleteDialog
        level={level}
        builtIn={options.builtIn ?? true}
        session={s.session}
        simulation={s.simulation}
        onRetry={onRetry}
      />
    </>,
  )
  return { level, s, onRetry }
}

const complete = (id: string) => {
  act(() => {
    progress().getState().markCompleted(id, builtIn(id).revision)
  })
}

describe('„Super, geschafft!“ when a level becomes completed (ADR-045, ADR-102, PD-063)', () => {
  // jsdom has no show()/close() for <dialog>: the browser behaviour the component relies on.
  const proto = HTMLDialogElement.prototype as Partial<Pick<HTMLDialogElement, 'show' | 'close'>>
  beforeAll(() => {
    proto.show = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  })

  afterAll(() => {
    delete proto.show
    delete proto.close
  })

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    // Unmount first, so that no mounted component reacts to the resets below.
    cleanup()
    vi.useRealTimers()
    workspace().dropAllLevelSessions()
    for (const project of Object.values(projectLibrary().getState().projects))
      projectLibrary().getState().remove(project.id)
    progress().getState().reset()
    motion().getState().setReduceMotion(false)
    localStorage.clear()
  })

  it('opens after a short pause, focuses the way on and offers the branching bonus level as optional', () => {
    renderDialog(BRANCHING)
    screen.getByRole('button', { name: 'Garten testen' }).focus()
    complete(BRANCHING)
    expect(screen.queryByRole('heading', { name: 'Super, geschafft!' })).toBeNull()
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Super, geschafft!' })
    expect(dialog).toHaveTextContent('Du hast „Der Bambus am Felsen“ gelöst.')
    expect(dialog).toHaveTextContent('1 von 58 Leveln in Pfad 1 geschafft')
    expect(within(dialog).getByText('Hauptweg')).toBeInTheDocument()
    const next = within(dialog).getByRole('link', { name: 'Weiter mit „Bis zum Bambus schieben“' })
    expect(next).toHaveAttribute('href', '#/learn/L19-bis-zur-bluete-schieben/task')
    expect(next).toHaveFocus()
    const branch = within(dialog).getByRole('region', { name: 'Abzweigung zum Knobeln' })
    expect(branch).toHaveTextContent('Hier zweigt ein Knobel-Level ab.')
    expect(within(branch).getByRole('link', { name: 'Knobel-Level: „Lücken füllen“' })).toHaveAttribute(
      'href',
      '#/learn/L18-luecken-fuellen/task',
    )
    // Little help: no „Nochmal allein versuchen“.
    expect(within(dialog).queryByRole('button', { name: 'Nochmal allein versuchen' })).toBeNull()
  })

  it('„Hier bleiben“ closes it and gives the focus back', () => {
    renderDialog(BRANCHING)
    const before = screen.getByRole('button', { name: 'Garten testen' })
    before.focus()
    complete(BRANCHING)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Hier bleiben' }))
    expect(screen.queryByRole('heading', { name: 'Super, geschafft!' })).toBeNull()
    expect(before).toHaveFocus()
  })

  it('closes on Escape although it is not modal', () => {
    renderDialog(SEVERAL_BRANCHES)
    complete(SEVERAL_BRANCHES)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Super, geschafft!' })
    expect(dialog).toHaveTextContent('Hier zweigen Knobel-Level ab.')
    expect(within(dialog).getAllByRole('link', { name: /^Knobel-Level/ })).toHaveLength(3)
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('heading', { name: 'Super, geschafft!' })).toBeNull()
  })

  it('after the last main level of an unfinished path leads back to the overview; solved bonus levels are not offered again', () => {
    act(() => {
      for (const id of [
        'L46-zwei-mal-gerade',
        'L122-goldene-punkte',
        'L127-gold-zwischen-gruen',
        'L128-der-farbrahmen',
        'L143-die-waage',
        'L144-punkte-auszahlen',
        'L145-goldsuche-im-labyrinth',
        'L146-gold-im-bunten-labyrinth',
      ])
        progress().getState().markCompleted(id, builtIn(id).revision)
    })
    renderDialog(LAST_MAIN)
    complete(LAST_MAIN)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Super, geschafft!' })
    expect(within(dialog).getByRole('link', { name: 'Zur Levelübersicht' })).toHaveAttribute(
      'href',
      '#/learn',
    )
    expect(within(dialog).queryByRole('region', { name: 'Abzweigung zum Knobeln' })).toBeNull()
    expect(dialog).toHaveTextContent('9 von 34 Leveln in Pfad 2 geschafft')
  })

  /** Completes every main level of a path except `except`. */
  const completeMainOf = (path: LearnPath, except: string) => {
    act(() => {
      for (const id of levelsOfPath(path, true))
        if (id !== except) progress().getState().markCompleted(id, builtIn(id).revision)
    })
  }
  const [PATH_1, PATH_2, PATH_3, PATH_4] = LEARN_PATHS as [LearnPath, LearnPath, LearnPath, LearnPath]

  it('PD-078: the level that finishes path 1 ends it clearly – a note on path 2 and „Zur Startseite“', () => {
    completeMainOf(PATH_1, SEVERAL_BRANCHES)
    renderDialog(SEVERAL_BRANCHES)
    complete(SEVERAL_BRANCHES)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Du kannst den Panda programmieren!' })
    expect(dialog).toHaveTextContent('Pfad 1 „Panda-Programme“ geschafft')
    expect(within(dialog).getByText('8 Kapitel')).toBeInTheDocument()
    expect(within(dialog).getByText('38 Level')).toBeInTheDocument()
    expect(within(dialog).getByText('„Labyrinth“ gelöst')).toBeInTheDocument()
    const note = within(dialog).getByRole('region', { name: 'Neu für dich: Pfad 2 „Panda-Profi“' })
    expect(note).toHaveTextContent('Du findest ihn unter „Lernen“, wann immer du Lust hast.')
    // A note, not a way into path 2: no link in it, no „Weiter mit …“, no Knobel offers.
    expect(within(note).queryByRole('link')).toBeNull()
    expect(within(dialog).queryByRole('link', { name: /^Weiter mit/ })).toBeNull()
    expect(within(dialog).queryByRole('link', { name: /^Knobel-Level/ })).toBeNull()
    expect(dialog).toHaveTextContent('Die Knobel-Level von Pfad 1 bleiben auf der Karte.')
    const home = within(dialog).getByRole('link', { name: 'Zur Startseite' })
    expect(home).toHaveAttribute('href', '#/')
    expect(home).toHaveFocus()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hier bleiben' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('PD-078: no note on path 2 once it is started, and no Knobel line once they are solved', () => {
    completeMainOf(PATH_1, SEVERAL_BRANCHES)
    act(() => {
      for (const id of levelsOfPath(PATH_1)) {
        if (id !== SEVERAL_BRANCHES) progress().getState().markCompleted(id, builtIn(id).revision)
      }
      progress().getState().markStarted('L50-kehrtwende-einzeln', builtIn('L50-kehrtwende-einzeln').revision)
    })
    renderDialog(SEVERAL_BRANCHES)
    complete(SEVERAL_BRANCHES)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Du kannst den Panda programmieren!' })
    expect(within(dialog).queryByRole('region')).toBeNull()
    expect(dialog).not.toHaveTextContent('Knobel-Level')
  })

  it('PD-078: the end of path 2 is celebrated the same way, with a note on path 3', () => {
    completeMainOf(PATH_2, LAST_MAIN)
    renderDialog(LAST_MAIN)
    complete(LAST_MAIN)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Du bist ein Panda-Profi!' })
    expect(dialog).toHaveTextContent('Pfad 2 „Panda-Profi“ geschafft')
    expect(within(dialog).getByText('3 Kapitel')).toBeInTheDocument()
    expect(within(dialog).getByText('18 Level')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('region', { name: 'Neu für dich: Pfad 3 „Panda-Meister“' }),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Zur Startseite' })).toHaveFocus()
  })

  it('PD-081: the end of path 4, the last path, has no next path', () => {
    const last = 'L100-alles-zusammen'
    completeMainOf(PATH_4, last)
    renderDialog(last)
    complete(last)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Du bist ein Panda-Detektiv!' })
    expect(dialog).toHaveTextContent('Pfad 4 „Panda-Detektiv“ geschafft')
    expect(within(dialog).getByText('3 Kapitel')).toBeInTheDocument()
    expect(within(dialog).getByText('12 Level')).toBeInTheDocument()
    expect(within(dialog).queryByRole('region')).toBeNull()
    expect(within(dialog).getByRole('link', { name: 'Zur Startseite' })).toHaveFocus()
  })

  it('PD-079: the end of path 3 leads on to path 4', () => {
    const last = 'L112-spruenge-in-der-tabelle'
    completeMainOf(PATH_3, last)
    renderDialog(last)
    complete(last)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Du bist ein Panda-Meister!' })
    expect(dialog).toHaveTextContent('Pfad 3 „Panda-Meister“ geschafft')
    expect(within(dialog).getByText('31 Level')).toBeInTheDocument()
    expect(within(dialog).getByRole('region', { name: /^Neu für dich/ })).toHaveTextContent('Panda-Detektiv')
    // The last chapter's recap stands at the end of the path too (PD-090).
    expect(within(dialog).getByRole('region', { name: 'Das kannst du jetzt' })).toHaveTextContent(
      'die Ziele der Sprünge',
    )
  })

  it('PD-090: the last main level of a chapter says „Das kannst du jetzt“', () => {
    const last = 'L102-die-zustandstabelle'
    renderDialog(last)
    complete(last)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Super, geschafft!' })
    const recap = within(dialog).getByRole('region', { name: 'Das kannst du jetzt' })
    expect(recap).toHaveTextContent('mindestens ein Lauf in einem Ja-Zustand endet')
    expect(recap).toHaveTextContent('Beispiel: Bei „Bambus, Lücke“')
  })

  it('PD-090: other levels, and the end of a path without a recap, have none', () => {
    renderDialog(BRANCHING)
    complete(BRANCHING)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    expect(screen.queryByRole('region', { name: 'Das kannst du jetzt' })).toBeNull()
  })

  it('opens at once with „Bewegung reduzieren“', () => {
    act(() => {
      motion().getState().setReduceMotion(true)
    })
    renderDialog(BRANCHING)
    complete(BRANCHING)
    act(() => {
      vi.advanceTimersByTime(0)
    })
    expect(screen.getByRole('heading', { name: 'Super, geschafft!' })).toBeInTheDocument()
  })

  it('never opens for a level that was already completed, nor for own levels', () => {
    complete(BRANCHING)
    renderDialog(BRANCHING)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.queryByRole('heading', { name: 'Super, geschafft!' })).toBeNull()
  })

  it('never opens for an own level (its author keeps working)', () => {
    renderDialog(SEVERAL_BRANCHES, { builtIn: false })
    complete(SEVERAL_BRANCHES)
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.queryByRole('heading', { name: 'Super, geschafft!' })).toBeNull()
  })

  it('ADR-048 after much help offers „Nochmal allein versuchen“, which empties the program', async () => {
    const { s, onRetry } = renderDialog(BRANCHING)
    act(() => {
      s.session.getState().noteDemo()
      s.session.getState().noteDemo()
    })
    complete(BRANCHING)
    act(() => {
      vi.advanceTimersByTime(CELEBRATION_PAUSE_MS)
    })
    const dialog = screen.getByRole('dialog', { name: 'Super, geschafft!' })
    expect(dialog).toHaveTextContent('Freiwillig')
    vi.useRealTimers()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Nochmal allein versuchen' }))
    await waitFor(() => {
      expect(onRetry).toHaveBeenCalledTimes(1)
    })
    // The level stays completed; a new session starts without the help counted.
    expect(progress().getState().entries[`${BRANCHING}@${String(builtIn(BRANCHING).revision)}`]?.status).toBe(
      'completed',
    )
    expect(levelSession(BRANCHING).session.getState().strongHelp).toBe(0)
  })
})
