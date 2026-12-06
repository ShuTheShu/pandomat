// „Lernen“ with two learning paths (PD-078): two pressed-state path cards choose which path the map
// shows; path 2 is open from the start with „Am besten nach Pfad 1“; a finished path is golden.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { levelLibrary, progress } from '../../state/hooks'
import { LEARN_PATHS, levelsOfPath, type LearnPath } from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { LevelListPage, resetChosenPath } from './LevelListPage'

const [PATH_1] = LEARN_PATHS as [LearnPath]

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
    expect(first).toHaveTextContent('7 Kapitel · 36 Level · 5 Knobel-Level')
    expect(first).toHaveTextContent('0 von 41 geschafft')
    expect(second).toHaveAttribute('aria-pressed', 'false')
    expect(second).toHaveTextContent('Am besten nach Pfad 1')
    expect(second).toHaveTextContent('3 Kapitel · 17 Level · 5 Knobel-Level')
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
    expect(first).toHaveTextContent('36 von 41 geschafft')
  })
})
