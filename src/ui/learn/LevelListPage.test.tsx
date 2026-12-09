// „Lernen“ with two learning paths (PD-078): two pressed-state path cards choose which path the map
// shows; path 2 is open from the start with „Am besten nach Pfad 1“; a finished path is golden.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { levelLibrary, progress } from '../../state/hooks'
import { LEARN_PATHS, levelsOfPath, type LearnPath } from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { resetPathNoticesSeen } from '../../state/path-notice'
import { LevelListPage, resetChosenPath } from './LevelListPage'

const [PATH_1, PATH_2] = LEARN_PATHS as [LearnPath, LearnPath]

const complete = (ids: readonly string[]) => {
  act(() => {
    for (const id of ids) {
      const level = findLevel(levelLibrary().getState(), id)?.level
      if (level !== undefined) progress().getState().markCompleted(id, level.revision)
    }
  })
}

const cards = () => within(screen.getByRole('group', { name: 'Lernpfad wählen' })).getAllByRole('button')

afterEach(() => {
  cleanup()
  progress().getState().reset()
  resetChosenPath()
  localStorage.clear()
})

describe('two learning paths on „Lernen“ (PD-078)', () => {
  it('shows both paths as cards; path 1 is chosen and path 2 is open with a hint', () => {
    render(<LevelListPage />)
    const [first, second] = cards()
    expect(first).toHaveAttribute('aria-pressed', 'true')
    expect(first).toHaveTextContent('Pfad 1Panda-Programme')
    expect(first).toHaveTextContent('7 Kapitel · 36 Level · 10 Knobel-Level')
    expect(first).toHaveTextContent('0 von 46 geschafft')
    expect(second).toHaveAttribute('aria-pressed', 'false')
    expect(second).toHaveTextContent('Am besten nach Pfad 1')
    expect(second).toHaveTextContent('3 Kapitel · 17 Level · 11 Knobel-Level')
    expect(screen.getByRole('heading', { level: 2, name: 'Pfad 1: Panda-Programme' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Kapitel 1 Den Panda kennenlernen' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /Eine Aktion pro Regel/ })).toBeNull()
  })

  it('a card shows its path on the map, with chapters and levels numbered from 1', () => {
    render(<LevelListPage />)
    fireEvent.click(cards()[1]!)
    expect(cards()[1]).toHaveAttribute('aria-pressed', 'true')
    expect(cards()[0]).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('heading', { level: 2, name: 'Pfad 2: Panda-Profi' })).toBeInTheDocument()
    const chapter = screen.getByRole('region', { name: 'Kapitel 1 Eine Aktion pro Regel' })
    expect(
      within(chapter).getByRole('link', { name: /^Level 1: Kehrtwende in Einzelschritten/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /Den Panda kennenlernen/ })).toBeNull()
    // The panda waits on path 1, so path 2 has no „Zu meinem Panda“.
    expect(screen.queryByRole('button', { name: 'Zu meinem Panda' })).toBeNull()
  })

  it('remembers the chosen path while the app is open', () => {
    const { unmount } = render(<LevelListPage />)
    fireEvent.click(cards()[1]!)
    unmount()
    render(<LevelListPage />)
    expect(cards()[1]).toHaveAttribute('aria-pressed', 'true')
  })

  it('after path 1 opens on path 2, where the panda waits; path 1 is „Geschafft ✓“', () => {
    complete(levelsOfPath(PATH_1, true))
    render(<LevelListPage />)
    const [first, second] = cards()
    expect(second).toHaveAttribute('aria-pressed', 'true')
    expect(second).not.toHaveTextContent('Am besten nach Pfad 1')
    expect(first).toHaveTextContent('Geschafft ✓')
    expect(first).toHaveTextContent('36 von 46 geschafft')
  })
})

describe('how hard each path is (PD-080)', () => {
  const notice = () => screen.queryByRole('group', { name: 'Pfad 3 gehört zur Meisterklasse' })

  it('shows 1–3 bamboo stalks with „Einstieg“, „Fortgeschritten“ and „Meisterklasse“', () => {
    render(<LevelListPage />)
    const [first, second, third] = cards()
    expect(first).toHaveTextContent('Schwierigkeit: Einstieg')
    expect(second).toHaveTextContent('Schwierigkeit: Fortgeschritten')
    expect(third).toHaveTextContent('Schwierigkeit: Meisterklasse')
    for (const [card, on] of [
      [first, 1],
      [second, 2],
      [third, 3],
    ] as const) {
      const stalks = card!.querySelectorAll('.path-card-stalks img')
      expect(stalks).toHaveLength(3)
      expect(card!.querySelectorAll('.path-card-stalks img.is-on')).toHaveLength(on)
    }
  })

  it('tells honestly on the „Meisterklasse“ card that hard is normal there, and only there', () => {
    render(<LevelListPage />)
    const [first, second, third] = cards()
    expect(third).toHaveTextContent('Das lernen viele erst in der Oberstufe oder im Studium')
    expect(first).not.toHaveTextContent('Oberstufe')
    expect(second).not.toHaveTextContent('Oberstufe')
  })

  it('path 3 before path 2 is done: a notice, no lock – the map is still there', () => {
    render(<LevelListPage />)
    expect(notice()).toBeNull()
    fireEvent.click(cards()[2]!)
    const box = notice()!
    expect(box).toHaveTextContent('Am besten schaffst du vorher Pfad 2.')
    expect(screen.getByRole('heading', { level: 2, name: 'Pfad 3: Panda-Meister' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /^Kapitel 1 / })).toBeInTheDocument()
    // Path 2 never gets such a notice, even before path 1 is done.
    fireEvent.click(cards()[1]!)
    expect(screen.queryByRole('group', { name: /gehört zur Meisterklasse/ })).toBeNull()
  })

  it('path 4 is „Meisterklasse“ too: opened before path 3 is done, it asks for path 3 first (PD-081)', () => {
    render(<LevelListPage />)
    const fourth = cards()[3]!
    expect(fourth).toHaveTextContent('Schwierigkeit: Meisterklasse')
    expect(fourth).toHaveTextContent('Das lernen viele erst in der Oberstufe oder im Studium')
    fireEvent.click(fourth)
    const box = screen.getByRole('group', { name: 'Pfad 4 gehört zur Meisterklasse' })
    expect(box).toHaveTextContent('Am besten schaffst du vorher Pfad 3.')
    expect(within(box).getByRole('button', { name: 'Zu Pfad 3' })).toBeInTheDocument()
  })

  it('„Trotzdem anschauen“ hides the notice for good and moves the focus to the path heading', () => {
    const { unmount } = render(<LevelListPage />)
    fireEvent.click(cards()[2]!)
    fireEvent.click(within(notice()!).getByRole('button', { name: 'Trotzdem anschauen' }))
    expect(notice()).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Pfad 3: Panda-Meister' })).toHaveFocus()
    unmount()
    render(<LevelListPage />)
    expect(cards()[2]).toHaveAttribute('aria-pressed', 'true')
    expect(notice()).toBeNull()
  })

  it('„Zu Pfad 2“ shows path 2; path 3 still has its notice afterwards', () => {
    render(<LevelListPage />)
    fireEvent.click(cards()[2]!)
    fireEvent.click(within(notice()!).getByRole('button', { name: 'Zu Pfad 2' }))
    expect(cards()[1]).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { level: 2, name: 'Pfad 2: Panda-Profi' })).toHaveFocus()
    fireEvent.click(cards()[2]!)
    expect(notice()).not.toBeNull()
  })

  it('no notice once path 2 is done', () => {
    complete(levelsOfPath(PATH_2, true))
    render(<LevelListPage />)
    fireEvent.click(cards()[2]!)
    expect(notice()).toBeNull()
  })

  it('„Lernpfad zurücksetzen“ shows the notice again', () => {
    const { unmount } = render(<LevelListPage />)
    fireEvent.click(cards()[2]!)
    fireEvent.click(within(notice()!).getByRole('button', { name: 'Trotzdem anschauen' }))
    unmount()
    resetPathNoticesSeen()
    render(<LevelListPage />)
    expect(notice()).not.toBeNull()
  })
})
