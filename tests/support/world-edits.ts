// Random world edits for property tests.
import type { World } from '../../src/core/types'
import { DIRECTIONS } from '../../src/core/types'
import {
  clearCell,
  movePanda,
  placeObject,
  resizeWorld,
  rotatePanda,
  setPandaDirection,
} from '../../src/core/world-commands'
import type { Prng } from './prng'

export const CELL_TOOLS_FOR_TEST = [
  'rock',
  'bonsai',
  'blossom',
  'clear',
  'panda',
  'rotate',
  'direction',
  'resize',
] as const

export function applyRandomEdit(r: Prng, world: World): World {
  const cell = { x: r.int(world.width + 1), y: r.int(world.height + 1) }
  const tool = r.pick(CELL_TOOLS_FOR_TEST)
  const take = (result: { ok: true; world: World } | { ok: false }) => (result.ok ? result.world : world)
  switch (tool) {
    case 'rock':
    case 'bonsai':
    case 'blossom':
      return take(placeObject(world, tool, cell))
    case 'clear':
      return take(clearCell(world, cell))
    case 'panda':
      return take(movePanda(world, cell))
    case 'rotate':
      return rotatePanda(world, r.bool() ? 'left' : 'right')
    case 'direction':
      return setPandaDirection(world, r.pick(DIRECTIONS))
    case 'resize':
      return take(resizeWorld(world, 2 + r.int(20), 2 + r.int(20)))
  }
}
