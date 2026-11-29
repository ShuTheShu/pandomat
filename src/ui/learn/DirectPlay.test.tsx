// Direct control (ADR-035, ADR-049, PD-055): the learner steers the panda on a practice copy of
// the world, takes actions back, starts over, and ends with „Fertig“; the step limit caps actions.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ActionId, Level, TestCase } from '../../core/types'
import { levelLibrary, levelSession, progress, projectLibrary, workspace } from '../../state/hooks'
import { DirectPlay } from './DirectPlay'

const garden = (maxSteps: number): TestCase => ({
  id: 'main',
  name: 'Hauptgarten',
  role: 'main',
  required: true,
  visibility: 'visible',
  world: {
    width: 5,
    height: 3,
    topology: 'torus',
    panda: { x: 0, y: 1, direction: 'east' },
    rocks: [{ x: 1, y: 1 }],
    bonsais: [],
    blossoms: [],
  },
  successCriteria: { all: [{ type: 'haltedNormally' }, { type: 'pandaAt', x: 0, y: 0 }] },
  maxSteps,
})

let counter = 0
function renderPlay(maxSteps: number, actions?: readonly ActionId[]) {
  counter += 1
  const level: Level = {
    format: 'pandomat-level',
    schemaVersion: 1,
    id: `direct-test-${String(counter)}`,
    revision: 1,
    mode: 'direct',
    metadata: { title: 'Steuern', description: 'Geh nach oben.', difficulty: 0 },
    testCases: [garden(maxSteps)],
  }
  levelLibrary().getState().putCustom(level)
  const s = levelSession(level.id)
  render(
    <DirectPlay
      testCase={level.testCases[0]!}
      session={s.session}
      simulation={s.simulation}
      {...(actions === undefined ? {} : { actions })}
    />,
  )
  return s
}

const controls = () => screen.getByRole('group', { name: 'Panda steuern' })
const button = (name: string) => within(controls()).getByRole('button', { name })

afterEach(() => {
  // Unmount first, so that no mounted component reacts to the resets below.
  cleanup()
  workspace().dropAllLevelSessions()
  for (const project of Object.values(projectLibrary().getState().projects))
    projectLibrary().getState().remove(project.id)
  for (const level of levelLibrary().getState().custom) levelLibrary().getState().deleteCustom(level.id)
  progress().getState().reset()
})

describe('DirectPlay (ADR-035)', () => {
  it('offers every action by default, and only the level’s actions where it names them (ADR-049)', () => {
    renderPlay(5)
    expect(
      within(controls())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      'Vorwärts',
      'Links drehen',
      'Rechts drehen',
      'Bambus ernten',
      'Bambus pflanzen',
      ' Fertig – Panda hält an',
      'Schritt zurück',
      'Neu beginnen',
    ])
  })

  it('counts the actions, takes the last one back and starts over', () => {
    const s = renderPlay(5, ['turnLeft', 'move'])
    expect(within(controls()).queryByRole('button', { name: 'Bambus ernten' })).toBeNull()
    expect(button('Schritt zurück')).toBeDisabled()
    expect(button('Neu beginnen')).toBeDisabled()
    expect(controls()).toHaveTextContent('Aktionen: 0 von höchstens 5')
    fireEvent.click(button('Links drehen'))
    fireEvent.click(button('Vorwärts'))
    expect(controls()).toHaveTextContent('Aktionen: 2 von höchstens 5')
    expect(s.simulation.getState().practice?.panda).toEqual({ x: 0, y: 0, direction: 'north' })
    fireEvent.click(button('Schritt zurück'))
    expect(controls()).toHaveTextContent('Aktionen: 1 von höchstens 5')
    fireEvent.click(button('Neu beginnen'))
    expect(controls()).toHaveTextContent('Aktionen: 0 von höchstens 5')
    expect(s.simulation.getState().practice).toBeUndefined()
  })

  it('„Fertig“ checks the world as it is now', () => {
    const s = renderPlay(5, ['turnLeft', 'move'])
    fireEvent.click(button('Links drehen'))
    fireEvent.click(button('Vorwärts'))
    fireEvent.click(button('Fertig – Panda hält an'))
    expect(s.session.getState().worldResults.main?.result.outcome).toBe('pass')
  })

  it('stops offering actions at the step limit and says what to do', () => {
    renderPlay(2, ['turnLeft', 'turnRight'])
    fireEvent.click(button('Links drehen'))
    fireEvent.click(button('Rechts drehen'))
    expect(button('Links drehen')).toBeDisabled()
    expect(button('Rechts drehen')).toBeDisabled()
    expect(within(controls()).getByRole('status')).toHaveTextContent(
      'Du hast alle Aktionen verbraucht. Drücke „Fertig“ oder nimm mit „Schritt zurück“ Aktionen zurück.',
    )
    expect(button('Fertig – Panda hält an')).toBeEnabled()
  })

  it('PD-055 names a failed action relative to the panda, the cell only for screen readers', () => {
    renderPlay(5, ['move'])
    fireEvent.click(button('Vorwärts'))
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(
      /^Felsen im Weg: Vor dem Panda liegt ein Felsen\. Er kann nicht vorwärts gehen\./,
    )
    expect(alert.querySelector('.visually-hidden')).toHaveTextContent('(Feld 1 | 1)')
    // The failed action is not counted.
    expect(controls()).toHaveTextContent('Aktionen: 0 von höchstens 5')
  })
})
