// The task texts of the built-in levels describe the worlds (owner feedback on M5: "if the blossom
// is in a straight line in front of the panda in all worlds, the task should say so"). These checks
// keep every such statement true for every test world of the level.
import { describe, expect, it } from 'vitest'
import type { Cell, Direction, Level, World } from '../../src/core/types'
import { containsCell, neighbor, turnLeft, turnRight } from '../../src/core/world'
import { BUILTIN_LEVELS } from '../../src/content/levels'

type Thing = 'rock' | 'bonsai' | 'blossom' | 'empty'

function thingAt(world: World, cell: Cell): Thing {
  if (containsCell(world.rocks, cell)) return 'rock'
  if (containsCell(world.bonsais, cell)) return 'bonsai'
  if (containsCell(world.blossoms, cell)) return 'blossom'
  return 'empty'
}

/** Objects in a straight line from the panda (excluding its own cell), wrapping around the torus. */
function lineAhead(world: World, direction: Direction = world.panda.direction): Thing[] {
  const line: Thing[] = []
  let cell: Cell = world.panda
  const length = direction === 'east' || direction === 'west' ? world.width : world.height
  for (let i = 1; i < length; i++) {
    cell = neighbor(world, cell, direction)
    line.push(thingAt(world, cell))
  }
  return line
}

/** The non-empty objects ahead, in order. */
const objectsAhead = (world: World, direction?: Direction) =>
  lineAhead(world, direction).filter((t) => t !== 'empty')

/** The row of cells beside the panda's path (one cell to the given side), along the walking direction. */
function besideRow(world: World, side: 'left' | 'right'): Thing[] {
  const sideDir = side === 'left' ? turnLeft(world.panda.direction) : turnRight(world.panda.direction)
  const start = neighbor(world, world.panda, sideDir)
  const length =
    world.panda.direction === 'east' || world.panda.direction === 'west' ? world.width : world.height
  const row: Thing[] = []
  let cell = start
  for (let i = 0; i < length; i++) {
    row.push(thingAt(world, cell))
    cell = neighbor(world, cell, world.panda.direction)
  }
  return row
}

const level = (id: string): Level => {
  const found = BUILTIN_LEVELS.find((l) => l.id === id)
  if (found === undefined) throw new Error(`missing ${id}`)
  return found
}
const worlds = (id: string): World[] => level(id).testCases.map((tc) => tc.world)
const description = (id: string) => level(id).metadata.description

describe('task texts match every test world of the built-in levels', () => {
  it('L01: a rock in a straight line ahead, at different distances', () => {
    expect(description('L01-vor-dem-felsen')).toContain('In gerader Linie vor dir steht ein Felsen')
    expect(description('L01-vor-dem-felsen')).toContain('ist in jeder Testwelt anders')
    const distances = worlds('L01-vor-dem-felsen').map((w) => {
      expect(objectsAhead(w)[0]).toBe('rock')
      return lineAhead(w).indexOf('rock')
    })
    expect(new Set(distances).size).toBe(distances.length)
  })

  it('L06: a rock in a straight line ahead', () => {
    expect(description('L06-bluete-vor-felsen')).toContain('In gerader Linie vor dir steht ein Felsen')
    expect(description('L06-bluete-vor-felsen')).not.toContain('in jeder Testwelt anders')
    for (const w of worlds('L06-bluete-vor-felsen')) expect(objectsAhead(w)[0]).toBe('rock')
  })

  it('L02: a blossom in a straight line ahead, at different distances', () => {
    expect(description('L02-eine-bluete')).toContain('In gerader Linie vor dir liegt eine Blüte')
    const distances = worlds('L02-eine-bluete').map((w) => {
      expect(objectsAhead(w)).toEqual(['blossom'])
      return lineAhead(w).indexOf('blossom')
    })
    expect(new Set(distances).size).toBe(distances.length)
  })

  it('L03: two blossoms ahead, then a rock', () => {
    expect(description('L03-zwei-blueten')).toContain('zwei Blüten, dahinter steht ein Felsen')
    for (const w of worlds('L03-zwei-blueten'))
      expect(objectsAhead(w)).toEqual(['blossom', 'blossom', 'rock'])
  })

  it('L04: the panda starts on an empty field; directions differ', () => {
    expect(description('L04-bluete-ablegen')).toContain('leeren Feld')
    const ws = worlds('L04-bluete-ablegen')
    for (const w of ws) expect(thingAt(w, w.panda)).toBe('empty')
    expect(new Set(ws.map((w) => w.panda.direction)).size).toBe(ws.length)
  })

  it('L05: a bonsai directly ahead with a free field behind it', () => {
    expect(description('L05-bonsai-schieben')).toContain('Direkt vor dir steht ein Bonsai')
    for (const w of worlds('L05-bonsai-schieben'))
      expect(lineAhead(w).slice(0, 2)).toEqual(['bonsai', 'empty'])
  })

  it('L07/L09: a rock row on the left/right with exactly one gap', () => {
    for (const [id, side, word] of [
      ['L07-durch-die-luecke', 'left', 'Links neben dir'],
      ['L09-spiegelbild', 'right', 'rechts neben dir'],
    ] as const) {
      expect(description(id)).toContain(word)
      expect(description(id)).toContain('an verschiedenen Stellen im Garten')
      const gaps = worlds(id).map((w) => {
        const row = besideRow(w, side)
        expect(row.filter((t) => t === 'empty')).toHaveLength(1)
        // Absolute column of the gap (the rows run along x in these levels).
        const sideDir = side === 'left' ? turnLeft(w.panda.direction) : turnRight(w.panda.direction)
        let cell: Cell = neighbor(w, w.panda, sideDir)
        for (let i = 0; i < row.indexOf('empty'); i++) cell = neighbor(w, cell, w.panda.direction)
        return cell.x
      })
      expect(new Set(gaps).size, `${id}: the gap lies elsewhere in each world`).toBe(gaps.length)
    }
  })

  it('L08: a blossom ahead, the bonsai further on in the same direction – once across the edge', () => {
    expect(description('L08-bluete-zum-bonsai')).toContain('über die Kante hinaus')
    let wraps = 0
    for (const w of worlds('L08-bluete-zum-bonsai')) {
      expect(objectsAhead(w)).toEqual(['blossom', 'bonsai'])
      const bonsai = w.bonsais[0]
      if (bonsai === undefined) throw new Error('no bonsai')
      // Walking east: the bonsai lies "behind" the panda's column, so the way crosses the edge.
      if (bonsai.x < w.panda.x) wraps++
    }
    expect(wraps).toBe(1)
  })
})
