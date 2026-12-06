import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { levelLibrary, progress } from '../state/hooks'
import { LEARN_PATHS, levelsOfPath, type LearnPath } from '../state/learn-path'
import { ContinueButton } from './ContinueButton'
import { PathMap } from './learn/PathMap'

const level = (id: string) => {
  const found = levelLibrary()
    .getState()
    .builtIn.find((l) => l.id === id)
  if (found === undefined) throw new Error(id)
  return found
}

describe('„Weiterspielen“ (PD-058)', () => {
  afterEach(() => {
    act(() => {
      progress().getState().reset()
    })
  })

  it('starts a new child at the first station and a returning child at the next one', () => {
    render(<ContinueButton />)
    const first = level('L10-erste-schritte')
    expect(
      screen.getByRole('link', { name: `Los geht's: Level 1 „${first.metadata.title}“` }),
    ).toBeInTheDocument()
    act(() => {
      progress().getState().markCompleted(first.id, first.revision)
    })
    const second = level('L11-blueten-pflanzen')
    const link = screen.getByRole('link', { name: `Weiterspielen: Level 2 „${second.metadata.title}“` })
    expect(link.getAttribute('href')).toContain(second.id)
    expect(screen.getByText('Pfad 1 · Kapitel 1: Den Panda kennenlernen')).toBeInTheDocument()
  })

  const [PATH_1] = LEARN_PATHS as [LearnPath]
  const completeAll = (ids: readonly string[]) => {
    act(() => {
      for (const id of ids) progress().getState().markCompleted(id, level(id).revision)
    })
  }

  it('PD-078: leads back to path 1 while it is open, even after a level of path 2', () => {
    completeAll(['L50-kehrtwende-einzeln'])
    render(<ContinueButton />)
    expect(screen.getByRole('link', { name: /^Weiterspielen: Level 1 / })).toBeInTheDocument()
    expect(screen.getByText('Pfad 1 · Kapitel 1: Den Panda kennenlernen')).toBeInTheDocument()
  })

  it('PD-078: after path 1 invites to path 2, then continues in it', () => {
    completeAll(levelsOfPath(PATH_1, true))
    render(<ContinueButton />)
    const begin = screen.getByRole('link', { name: 'Pfad 2 beginnen: „Kehrtwende in Einzelschritten“' })
    expect(begin.getAttribute('href')).toContain('L50-kehrtwende-einzeln')
    expect(screen.getByText('Pfad 1 geschafft ✓ – Pfad 2 wartet auf dich.')).toBeInTheDocument()
    completeAll(['L50-kehrtwende-einzeln'])
    expect(screen.getByRole('link', { name: /^Weiterspielen: Level 2 / })).toBeInTheDocument()
    expect(screen.getByText('Pfad 2 · Kapitel 1: Eine Aktion pro Regel')).toBeInTheDocument()
  })

  it('brings the learner back to the panda on the path map', () => {
    const first = level('L10-erste-schritte')
    act(() => {
      progress().getState().markCompleted(first.id, first.revision)
    })
    render(<PathMap path={PATH_1} />)
    fireEvent.click(screen.getByRole('button', { name: 'Zu meinem Panda' }))
    expect(document.activeElement?.textContent).toContain('als Nächstes empfohlen')
  })
})
