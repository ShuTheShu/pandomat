import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createLevel, setTaskChoice, type LevelEdit } from '../../core/level-commands'
import type { Automaton, Level } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { TaskEditor } from './TaskEditor'

const walker: Automaton = {
  startStateId: 'S0',
  states: [{ id: 'S0', name: 'Laufen', selectedSensors: ['rockFront'] }],
  transitions: [
    { id: 't1', from: 'S0', to: 'S0', conditions: { rockFront: false }, actions: ['move'] },
    { id: 't2', from: 'S0', to: 'STOP', conditions: { rockFront: true }, actions: [] },
  ],
}
const world = {
  ...createWorld(5, 3),
  panda: { x: 0, y: 0, direction: 'east' as const },
  rocks: [{ x: 4, y: 0 }],
}
const base = createLevel('own', 'Eigenes Level', 'Hauptgarten', world)

function renderEditor(level: Level) {
  let current = level
  const edit = (fn: (l: Level) => LevelEdit) => {
    const r = fn(current)
    if (r.ok) current = r.level
  }
  const view = render(<TaskEditor level={level} edit={edit} tryOutProgram={walker} />)
  return { view, current: () => current }
}

describe('TaskEditor', () => {
  it('switches a build level to „Finde den Fehler“ with the program of „Ausprobieren“', () => {
    const { current } = renderEditor(base)
    fireEvent.change(screen.getByRole('combobox', { name: 'Was tun die Lernenden?' }), {
      target: { value: 'fix' },
    })
    expect(current().start).toEqual({ purpose: 'fix', automaton: walker })
  })

  it('shows the computed answer of a question live', () => {
    renderEditor(setTaskChoice(base, 'predict', walker))
    expect(screen.getByText('Antwort: Feld 4 von links in Reihe 1 von oben')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Frage hinzufügen' })).toBeEnabled()
  })

  it('offers locks by kind and by state for a start program', () => {
    const { current } = renderEditor(setTaskChoice(base, 'complete', walker))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Aktionen' }))
    expect(current().locks).toEqual({ editable: ['actions'] })
    expect(screen.getByRole('checkbox', { name: 'Zustand „Laufen“ sperren' })).toBeInTheDocument()
  })
})
