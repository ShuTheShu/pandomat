import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { World } from '../../core/types'
import { cellPosition, describeCell, describePickCell } from './describe'
import { WorldDescription } from './WorldDescription'

const world: World = {
  width: 6,
  height: 4,
  topology: 'torus',
  panda: { x: 2, y: 1, direction: 'west' },
  rocks: [
    { x: 5, y: 3 },
    { x: 0, y: 0 },
  ],
  bonsais: [{ x: 3, y: 2 }],
  blossoms: [
    { x: 2, y: 1 },
    { x: 3, y: 2 },
  ],
}

describe('text alternative of the world (PD-010)', () => {
  it('describes cells with all objects, the panda direction and empty cells', () => {
    expect(describeCell(world, { x: 2, y: 1 })).toBe('Feld (2 | 1): Panda mit Blick nach links, Bambus')
    expect(describeCell(world, { x: 3, y: 2 })).toBe('Feld (3 | 2): Bonsai, Bambus')
    expect(describeCell(world, { x: 1, y: 3 })).toBe('Feld (1 | 3): leer')
  })

  it('PD-036 names a picked cell from 1, with its starting edges, and says when it is chosen', () => {
    expect(cellPosition({ x: 0, y: 0 })).toBe('Feld 1 von links in Reihe 1 von oben')
    expect(describePickCell(world, { x: 3, y: 2 }, undefined)).toBe(
      'Feld 4 von links in Reihe 3 von oben: Bonsai, Bambus',
    )
    expect(describePickCell(world, { x: 1, y: 3 }, { x: 1, y: 3 })).toBe(
      'Feld 2 von links in Reihe 4 von oben: leer. Gewählt. Das Feld ist im Garten markiert.',
    )
  })

  it('PD-036 names facing directions as seen on the screen', () => {
    for (const [direction, text] of [
      ['north', 'oben'],
      ['east', 'rechts'],
      ['south', 'unten'],
      ['west', 'links'],
    ] as const)
      expect(describeCell({ ...world, panda: { ...world.panda, direction } }, { x: 2, y: 1 })).toContain(
        `Blick nach ${text}`,
      )
  })

  it('lists all objects with sorted coordinates and German plural forms', () => {
    render(<WorldDescription world={world} />)
    const region = screen.getByRole('region', { name: 'Objekte im Garten' })
    expect(region).toHaveTextContent('Größe: 6 × 4')
    expect(region).toHaveTextContent('Panda auf Feld (2 | 1), Blick nach links')
    expect(region).toHaveTextContent('2 FelsenFelder: (0 | 0), (5 | 3)')
    expect(region).toHaveTextContent('1 BonsaiFelder: (3 | 2)')
    expect(region).toHaveTextContent('2 BambusseFelder: (2 | 1), (3 | 2)')
  })
})
