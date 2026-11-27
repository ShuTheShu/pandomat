import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createLevel, type LevelEdit } from '../../core/level-commands'
import type { Level } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { AllowedSensorsField } from './AllowedSensorsField'

const base = createLevel('own', 'Eigenes Level', 'Hauptgarten', createWorld(5, 3))

function renderField(level: Level) {
  let current = level
  const edit = (fn: (l: Level) => LevelEdit) => {
    const r = fn(current)
    if (r.ok) current = r.level
  }
  const view = render(<AllowedSensorsField level={level} edit={edit} />)
  return { view, current: () => current }
}

describe('AllowedSensorsField (ADR-105)', () => {
  it('offers every sensor of a new level; unchecking one withholds it', () => {
    const { current } = renderField(base)
    const onBlossom = screen.getByRole('checkbox', { name: 'Auf Bambus' })
    expect(onBlossom).toBeChecked()
    expect(screen.getAllByRole('checkbox')).toHaveLength(6)
    fireEvent.click(onBlossom)
    expect(current().allowedSensors).toEqual([
      'rockFront',
      'rockLeft',
      'rockRight',
      'bonsaiFront',
      'blossomKind',
    ])
  })

  it('checking the last withheld sensor removes the field again', () => {
    const { current } = renderField({
      ...base,
      allowedSensors: ['rockFront', 'rockLeft', 'rockRight', 'bonsaiFront', 'blossomKind'],
    })
    expect(screen.getByRole('checkbox', { name: 'Auf Bambus' })).not.toBeChecked()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Auf Bambus' }))
    expect(current().allowedSensors).toBeUndefined()
  })
})
