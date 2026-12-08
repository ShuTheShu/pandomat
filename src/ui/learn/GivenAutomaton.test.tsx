// The automaton to convert beside the task (PD-079): read-only, its own switch between state table
// (PD-083), table and graph, and nothing for levels without one.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { levelLibrary } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { GivenAutomaton } from './GivenAutomaton'

vi.mock('../../render/world-renderer', () => ({
  TILE: 64,
  WorldRenderer: { create: () => new Promise(() => undefined) },
}))

const builtIn = (id: string) => findLevel(levelLibrary().getState(), id)!.level

afterEach(() => {
  cleanup()
})

describe('GivenAutomaton', () => {
  it('shows the automaton to convert read-only, as its state table first (PD-083)', () => {
    render(<GivenAutomaton level={builtIn('L74-aus-mengen-werden-zustaende')} />)
    const section = screen.getByRole('region', { name: 'Gegebener Automat' })
    expect(section).toHaveTextContent('Nur zum Lesen.')
    const views = within(section).getByRole('group', { name: 'Darstellung des gegebenen Automaten' })
    expect(within(views).getByRole('button', { name: 'Zustandstabelle' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(section).toHaveTextContent('Jede Zeile wird ein Zustand mit genau diesem Namen.')
    expect(within(section).getByRole('table', { name: 'Zustandstabelle' })).toBeInTheDocument()
    expect(within(section).getByRole('rowheader', { name: 'A+B+C' })).toBeInTheDocument()
    fireEvent.click(within(views).getByRole('button', { name: 'Tabelle' }))
    expect(within(views).getByRole('button', { name: 'Tabelle' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(section).queryByRole('table', { name: 'Zustandstabelle' })).toBeNull()
    // Read-only: no select to change a rule, no button to add a state.
    expect(within(section).queryByRole('combobox')).toBeNull()
    expect(within(section).queryByRole('button', { name: /Zustand hinzufügen/ })).toBeNull()
    for (const name of ['A', 'B', 'C']) expect(within(section).getAllByText(name).length).toBeGreaterThan(0)
    fireEvent.click(within(views).getByRole('button', { name: 'Graph' }))
    expect(within(views).getByRole('button', { name: 'Graph' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows a given automaton with jumps as its jump table first (PD-098)', () => {
    render(<GivenAutomaton level={builtIn('L83-ohne-spruenge')} />)
    const section = screen.getByRole('region', { name: 'Gegebener Automat' })
    const views = within(section).getByRole('group', { name: 'Darstellung des gegebenen Automaten' })
    expect(within(views).getByRole('button', { name: 'Sprungtabelle' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(section).toHaveTextContent('Jede Zeile ist ein Zustand ohne Sprung.')
    const table = within(section).getByRole('table', { name: 'Sprungtabelle' })
    expect(
      within(table)
        .getAllByRole('row')
        .map((r) => r.textContent),
    ).toEqual(['ZustandOhne Lesen erreichbarMit BambusMit LückeAm Ende', 'AA, BBAJa', 'BBBKein ZustandJa'])
    fireEvent.click(within(views).getByRole('button', { name: 'Graph' }))
    expect(within(section).queryByRole('table', { name: 'Sprungtabelle' })).toBeNull()
  })

  it('renders nothing for a level without one', () => {
    const { container } = render(<GivenAutomaton level={builtIn('L69-das-vorletzte-zeichen')} />)
    expect(container).toBeEmptyDOMElement()
  })
})
