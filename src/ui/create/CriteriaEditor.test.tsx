// Success criteria of a test world in „Level erstellen“ (PD-005): „Programm endet normal“ is always
// required; the other goals are added, changed and removed in the custom level of the library.
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { SuccessCriterion } from '../../core/types'
import { levelLibrary, useLevelLibrary } from '../../state/hooks'
import { findLevel } from '../../state/level-library'
import { CriteriaEditor } from './CriteriaEditor'

let levelId = ''

beforeEach(() => {
  levelId = levelLibrary().getState().createCustom()
})

afterEach(() => {
  act(() => {
    levelLibrary().getState().deleteCustom(levelId)
  })
})

/** The editor of the main world, re-rendered from the library like the level editor page. */
function Criteria() {
  const testCase = useLevelLibrary((s) => findLevel(s, levelId)?.level.testCases[0])
  return testCase === undefined ? null : <CriteriaEditor levelId={levelId} testCase={testCase} />
}

const criteria = (): readonly SuccessCriterion[] =>
  findLevel(levelLibrary().getState(), levelId)?.level.testCases[0]?.successCriteria.all ?? []

const kindOfGoal = () => screen.getByRole('combobox', { name: 'Art des Ziels 1' })

describe('CriteriaEditor (PD-005)', () => {
  it('always requires „Programm endet normal“, which cannot be changed or removed', () => {
    render(<Criteria />)
    expect(screen.getByRole('heading', { name: 'Ziele für „Hauptgarten“' })).toBeVisible()
    expect(screen.getByText('Programm endet normal (Stopp erreicht)')).toBeVisible()
    expect(screen.getByText('(immer verlangt)')).toBeVisible()
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Ziel „/ })).toBeNull()
  })

  it('adds „Panda auf Feld (0 | 0)“; coordinates stay whole numbers inside the garden', () => {
    render(<Criteria />)
    fireEvent.click(screen.getByRole('button', { name: 'Ziel hinzufügen' }))
    expect(criteria()).toEqual([{ type: 'haltedNormally' }, { type: 'pandaAt', x: 0, y: 0 }])
    expect(kindOfGoal()).toHaveValue('pandaAt')
    const x = screen.getByRole('spinbutton', { name: 'x (Spalte)' })
    expect(x).toHaveAttribute('max', '7')
    fireEvent.change(x, { target: { value: '3' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'y (Zeile)' }), { target: { value: '1.5' } })
    expect(criteria()[1]).toEqual({ type: 'pandaAt', x: 3, y: 0 })
  })

  it('a new kind of goal keeps the cell; blossoms get a kind, the panda a direction', () => {
    render(<Criteria />)
    fireEvent.click(screen.getByRole('button', { name: 'Ziel hinzufügen' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'x (Spalte)' }), { target: { value: '2' } })
    fireEvent.change(kindOfGoal(), { target: { value: 'blossomAt' } })
    expect(criteria()[1]).toEqual({ type: 'blossomAt', x: 2, y: 0 })
    const sort = screen.getByRole('combobox', { name: 'Sorte' })
    expect(sort).toHaveValue('any')
    fireEvent.change(sort, { target: { value: 'white' } })
    expect(criteria()[1]).toEqual({ type: 'blossomAt', x: 2, y: 0, kind: 'white' })
    fireEvent.change(screen.getByRole('combobox', { name: 'Sorte' }), { target: { value: 'any' } })
    expect(criteria()[1]).toEqual({ type: 'blossomAt', x: 2, y: 0 })

    fireEvent.change(kindOfGoal(), { target: { value: 'pandaFacing' } })
    expect(criteria()[1]).toEqual({ type: 'pandaFacing', direction: 'north' })
    expect(screen.queryByRole('spinbutton')).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: 'Richtung' }), { target: { value: 'west' } })
    expect(criteria()[1]).toEqual({ type: 'pandaFacing', direction: 'west' })

    fireEvent.change(kindOfGoal(), { target: { value: 'noBlossomsRemaining' } })
    expect(criteria()[1]).toEqual({ type: 'noBlossomsRemaining' })
    fireEvent.change(screen.getByRole('combobox', { name: 'Sorte' }), { target: { value: 'pink' } })
    expect(criteria()[1]).toEqual({ type: 'noBlossomsRemaining', kind: 'pink' })

    // A goal without a cell starts again at (0 | 0).
    fireEvent.change(kindOfGoal(), { target: { value: 'bonsaiAt' } })
    expect(criteria()[1]).toEqual({ type: 'bonsaiAt', x: 0, y: 0 })

    // „Kein Bambus auf Feld“ keeps the cell and has no kind (ADR-149).
    fireEvent.change(screen.getByRole('spinbutton', { name: 'y (Zeile)' }), { target: { value: '1' } })
    fireEvent.change(kindOfGoal(), { target: { value: 'noBlossomAt' } })
    expect(criteria()[1]).toEqual({ type: 'noBlossomAt', x: 0, y: 1 })
    expect(screen.queryByRole('combobox', { name: 'Sorte' })).toBeNull()
  })

  it('removes a goal by its text', () => {
    render(<Criteria />)
    fireEvent.click(screen.getByRole('button', { name: 'Ziel hinzufügen' }))
    fireEvent.change(screen.getByRole('spinbutton', { name: 'y (Zeile)' }), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ziel „Panda steht auf Feld (0 | 4)“ entfernen' }))
    expect(criteria()).toEqual([{ type: 'haltedNormally' }])
  })
})
