// Fixture worlds for visual regression (docs/testing/visual-regression.md cases 1, 2, 4, 5, 6).
import { wordWorld } from '../core/acceptor'
import type { Cell, Direction, Word, World } from '../core/types'
import { DEFAULT_GARDEN_STYLE, type GardenStyle } from '../core/garden-style'

/** The garden style of the `shapes` case: every rock and bonsai shape (PD-068). */
export const SHAPES_STYLE: GardenStyle = { ...DEFAULT_GARDEN_STYLE, rocks: 4, bonsais: 4 }

const base = (width: number, height: number, panda: Cell & { direction: Direction }): World => ({
  width,
  height,
  topology: 'torus',
  panda,
  rocks: [],
  bonsais: [],
  blossoms: [],
})

function pattern(size: number): World {
  const cells = (pred: (x: number, y: number) => boolean): Cell[] => {
    const out: Cell[] = []
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (pred(x, y)) out.push({ x, y })
    return out
  }
  const pandaCell = { x: Math.floor(size / 2), y: Math.floor(size / 2) }
  const isPanda = (x: number, y: number) => x === pandaCell.x && y === pandaCell.y
  const rocks = cells((x, y) => !isPanda(x, y) && (x * 7 + y * 3) % 11 === 0)
  const isRock = (x: number, y: number) => rocks.some((r) => r.x === x && r.y === y)
  const bonsais = cells((x, y) => !isPanda(x, y) && !isRock(x, y) && (x * 5 + y * 2) % 13 === 4)
  const blossoms = cells((x, y) => (x + y * 3) % 5 === 1 && !isRock(x, y))
  return { ...base(size, size, { ...pandaCell, direction: 'south' }), rocks, bonsais, blossoms }
}

export const RENDER_LAB_CASES: Readonly<Record<string, World>> = {
  'panda-north': base(3, 3, { x: 1, y: 1, direction: 'north' }),
  'panda-east': base(3, 3, { x: 1, y: 1, direction: 'east' }),
  'panda-south': base(3, 3, { x: 1, y: 1, direction: 'south' }),
  'panda-west': base(3, 3, { x: 1, y: 1, direction: 'west' }),
  objects: {
    ...base(5, 3, { x: 0, y: 1, direction: 'east' }),
    rocks: [{ x: 1, y: 1 }],
    bonsais: [{ x: 2, y: 1 }],
    blossoms: [{ x: 3, y: 1 }],
  },
  'blossom-contexts': {
    ...base(5, 3, { x: 2, y: 1, direction: 'south' }),
    bonsais: [{ x: 3, y: 1 }],
    blossoms: [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
    ],
  },
  'torus-edges': {
    ...base(5, 4, { x: 0, y: 1, direction: 'west' }),
    rocks: [{ x: 4, y: 3 }],
    bonsais: [{ x: 2, y: 0 }],
    blossoms: [
      { x: 4, y: 1 },
      { x: 0, y: 1 },
    ],
  },
  // Every rock and bonsai shape side by side on its ground line, in the most varied garden style
  // (PD-067, PD-068: render-lab.html?case=shapes&garden=…).
  shapes: {
    ...base(10, 3, { x: 9, y: 1, direction: 'south' }),
    rocks: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => ({ x, y: 0 })),
    bonsais: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => ({ x, y: 2 })),
  },
  'world-8': pattern(8),
  'world-12': pattern(12),
  'world-20': pattern(20),
  ...Object.fromEntries(Object.entries(bedWords()).map(([name, word]) => [name, wordWorld(word)])),
}

/** Acceptor beds (PD-072): the empty word and a word of bamboo and a gap, drawn as beds. */
function bedWords(): Record<string, Word> {
  return { 'bed-empty': [], 'bed-bamboo-gap': ['pink', 'none'] }
}

/** The number of symbols of the bed cases; the render lab draws them as beds. */
export const RENDER_LAB_BEDS: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(bedWords()).map(([name, word]) => [name, word.length]),
)

/** Frozen animation frames (visual regression case 3): the action between `prev` and `next`. */
export const RENDER_LAB_ANIMATIONS: Readonly<Record<string, { prev: World; next: World }>> = {
  'anim-pick': {
    prev: { ...base(4, 3, { x: 1, y: 1, direction: 'east' }), blossoms: [{ x: 1, y: 1 }] },
    next: base(4, 3, { x: 1, y: 1, direction: 'east' }),
  },
  'anim-place': {
    prev: base(4, 3, { x: 1, y: 1, direction: 'east' }),
    next: { ...base(4, 3, { x: 1, y: 1, direction: 'east' }), blossoms: [{ x: 1, y: 1 }] },
  },
  'anim-move-wrap': {
    prev: base(4, 3, { x: 3, y: 1, direction: 'east' }),
    next: base(4, 3, { x: 0, y: 1, direction: 'east' }),
  },
  'anim-push': {
    prev: {
      ...base(5, 3, { x: 1, y: 1, direction: 'east' }),
      bonsais: [{ x: 2, y: 1 }],
      blossoms: [{ x: 2, y: 1 }],
    },
    next: {
      ...base(5, 3, { x: 2, y: 1, direction: 'east' }),
      bonsais: [{ x: 3, y: 1 }],
      blossoms: [{ x: 2, y: 1 }],
    },
  },
}
