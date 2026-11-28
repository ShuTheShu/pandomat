import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { levelLibrary, progress } from '../state/hooks'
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
    expect(screen.getByText('Kapitel 1: Den Panda kennenlernen')).toBeInTheDocument()
  })

  it('brings the learner back to the panda on the path map', () => {
    const first = level('L10-erste-schritte')
    act(() => {
      progress().getState().markCompleted(first.id, first.revision)
    })
    render(<PathMap />)
    fireEvent.click(screen.getByRole('button', { name: 'Zu meinem Panda' }))
    expect(document.activeElement?.textContent).toContain('als Nächstes empfohlen')
  })
})
