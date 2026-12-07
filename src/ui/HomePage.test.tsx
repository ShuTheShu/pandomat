// The card „Lernen“ on the start page names both learning paths with their progress (PD-078).
import { act, cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { levelLibrary, progress } from '../state/hooks'
import { LEARN_PATHS, levelsOfPath, type LearnPath } from '../state/learn-path'
import { findLevel } from '../state/level-library'
import { HomePage } from './HomePage'

const [PATH_1] = LEARN_PATHS as [LearnPath]

const complete = (ids: readonly string[]) => {
  act(() => {
    for (const id of ids) {
      const level = findLevel(levelLibrary().getState(), id)?.level
      if (level !== undefined) progress().getState().markCompleted(id, level.revision)
    }
  })
}

const lines = () =>
  within(screen.getByRole('list', { name: 'Deine Lernpfade' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent)

afterEach(() => {
  cleanup()
  progress().getState().reset()
  localStorage.clear()
})

describe('„Lernen“ on the start page (PD-078)', () => {
  it('names every path with its progress', () => {
    render(<HomePage unknownRoute={false} />)
    expect(lines()).toEqual([
      'Pfad 1 „Panda-Programme“: 0 von 41 geschafft',
      'Pfad 2 „Panda-Profi“: 0 von 22 geschafft',
      'Pfad 3 „Panda-Meister“: 0 von 24 geschafft',
      'Pfad 4 „Panda-Detektiv“: 0 von 15 geschafft',
    ])
  })

  it('marks path 2 „neu“ after path 1 until it is started', () => {
    complete(levelsOfPath(PATH_1, true))
    render(<HomePage unknownRoute={false} />)
    expect(lines().slice(0, 2)).toEqual([
      'Pfad 1 „Panda-Programme“: Geschafft ✓',
      'Pfad 2 „Panda-Profi“: neu',
    ])
    // Path 3 waits for path 2: it is not „neu“ yet.
    expect(lines()[2]).toBe('Pfad 3 „Panda-Meister“: 0 von 24 geschafft')
    complete(['L50-kehrtwende-einzeln'])
    expect(lines()[1]).toBe('Pfad 2 „Panda-Profi“: 1 von 22 geschafft')
  })
})
