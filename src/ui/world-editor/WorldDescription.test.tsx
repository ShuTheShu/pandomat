import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { World } from '../../core/types'
import { describeCell } from './describe'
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
    expect(describeCell(world, { x: 2, y: 1 })).toBe('Feld (2 | 1): Panda mit Blick nach Westen, Blüte')
    expect(describeCell(world, { x: 3, y: 2 })).toBe('Feld (3 | 2): Bonsai, Blüte')
    expect(describeCell(world, { x: 1, y: 3 })).toBe('Feld (1 | 3): leer')
  })

  it('lists all objects with sorted coordinates and German plural forms', () => {
    render(<WorldDescription world={world} />)
    const region = screen.getByRole('region', { name: 'Objekte in der Welt' })
    expect(region).toHaveTextContent('Größe: 6 × 4')
    expect(region).toHaveTextContent('Panda auf Feld (2 | 1), Blick nach Westen')
    expect(region).toHaveTextContent('2 FelsenFelder: (0 | 0), (5 | 3)')
    expect(region).toHaveTextContent('1 BonsaiFelder: (3 | 2)')
    expect(region).toHaveTextContent('2 BlütenFelder: (2 | 1), (3 | 2)')
  })
})
