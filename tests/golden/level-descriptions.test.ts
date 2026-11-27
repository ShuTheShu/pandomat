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
    expect(description('L01-vor-dem-felsen')).toContain('ist in jedem Testgarten anders')
    const distances = worlds('L01-vor-dem-felsen').map((w) => {
      expect(objectsAhead(w)[0]).toBe('rock')
      return lineAhead(w).indexOf('rock')
    })
    expect(new Set(distances).size).toBe(distances.length)
  })

  it('L06: a rock in a straight line ahead', () => {
    expect(description('L06-bluete-vor-felsen')).toContain('In gerader Linie vor dir steht ein Felsen')
    expect(description('L06-bluete-vor-felsen')).not.toContain('in jedem Testgarten anders')
    for (const w of worlds('L06-bluete-vor-felsen')) expect(objectsAhead(w)[0]).toBe('rock')
  })

  it('L02: a blossom in a straight line ahead, at different distances', () => {
    expect(description('L02-eine-bluete')).toContain('In gerader Linie vor dir wächst ein Bambus')
    const distances = worlds('L02-eine-bluete').map((w) => {
      expect(objectsAhead(w)).toEqual(['blossom'])
      return lineAhead(w).indexOf('blossom')
    })
    expect(new Set(distances).size).toBe(distances.length)
  })

  it('L03: two blossoms ahead, then a rock; halting directly before the rock is checked', () => {
    expect(description('L03-zwei-blueten')).toContain('zwei Bambusse, dahinter steht ein Felsen')
    expect(description('L03-zwei-blueten')).toContain('direkt vor dem Felsen anhalten')
    // The task names the world with the blossom right before the rock; that world exists.
    expect(description('L03-zwei-blueten')).toContain(
      'In „Bambus am Felsen“ wächst ein Bambus direkt vor dem Felsen',
    )
    const named = level('L03-zwei-blueten').testCases.find((tc) => tc.name === 'Bambus am Felsen')
    if (named === undefined) throw new Error('no world „Bambus am Felsen“')
    const { rocks, blossoms } = named.world
    expect(rocks.some((r) => containsCell(blossoms, { x: r.x - 1, y: r.y }))).toBe(true)
    for (const tc of level('L03-zwei-blueten').testCases) {
      expect(objectsAhead(tc.world)).toEqual(['blossom', 'blossom', 'rock'])
      const rock = tc.world.rocks[0]
      expect(tc.successCriteria.all).toContainEqual({ type: 'pandaAt', x: (rock?.x ?? 0) - 1, y: rock?.y })
    }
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
      expect(description(id)).toContain('In jedem Testgarten liegt die Lücke an einer anderen Stelle')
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

// Levels added in M6.5 (ADR-035).
const opposite = (d: Direction): Direction => turnLeft(turnLeft(d))
const distinct = (values: readonly unknown[]) => new Set(values.map((v) => JSON.stringify(v))).size

describe('task texts of the M6.5 levels match every test world', () => {
  it('L10: a blossom three fields ahead', () => {
    expect(description('L10-erste-schritte')).toContain('In gerader Linie vor dir wächst ein Bambus')
    for (const w of worlds('L10-erste-schritte'))
      expect(lineAhead(w).slice(0, 3)).toEqual(['empty', 'empty', 'blossom'])
    expect(level('L10-erste-schritte').hints?.[0]).toContain('drei Felder vor dir')
  })

  it('L11: a rock behind and two fields ahead, three empty fields from the start', () => {
    expect(description('L11-blueten-pflanzen')).toContain('Hinter dir steht ein Felsen')
    expect(description('L11-blueten-pflanzen')).toContain('Vor dir liegen zwei freie Felder')
    for (const w of worlds('L11-blueten-pflanzen')) {
      expect(thingAt(w, w.panda)).toBe('empty')
      expect(lineAhead(w).slice(0, 3)).toEqual(['empty', 'empty', 'rock'])
      expect(lineAhead(w, opposite(w.panda.direction))[0]).toBe('rock')
    }
  })

  it('L12: the blossom is not in line ahead and a rock blocks the straight way', () => {
    expect(description('L12-um-die-ecke')).toContain('nicht in gerader Linie vor dir')
    for (const w of worlds('L12-um-die-ecke')) {
      expect(objectsAhead(w)[0]).toBe('rock')
      expect(objectsAhead(w)).not.toContain('blossom')
    }
  })

  it('L13: a bonsai ahead, then a rock', () => {
    expect(description('L13-bonsai-schubsen')).toContain(
      'vor dir steht ein Bonsai im Kübel, dahinter ein Felsen',
    )
    for (const w of worlds('L13-bonsai-schubsen')) expect(objectsAhead(w)).toEqual(['bonsai', 'rock'])
  })

  it('L14: the blossom lies behind; four actions suffice only across the edge', () => {
    expect(description('L14-ueber-den-rand')).toContain('Hinter dir wächst ein Bambus')
    expect(description('L14-ueber-den-rand')).toContain('nur vier Aktionen')
    for (const tc of level('L14-ueber-den-rand').testCases) {
      const w = tc.world
      expect(tc.maxSteps).toBe(4)
      expect(objectsAhead(w, opposite(w.panda.direction))[0]).toBe('blossom')
      // Forward across the edge: three moves and one pick; turning around needs more than four.
      expect(lineAhead(w).indexOf('blossom')).toBe(2)
      expect(lineAhead(w, opposite(w.panda.direction)).indexOf('blossom')).toBeGreaterThan(0)
    }
  })

  it('L15: three free fields ahead; the directions differ', () => {
    const ws = worlds('L15-drei-schritte')
    expect(description('L15-drei-schritte')).toContain('Die drei Felder vor dir sind frei')
    for (const w of ws) expect(lineAhead(w).slice(0, 3)).toEqual(['empty', 'empty', 'empty'])
    expect(distinct(ws.map((w) => w.panda.direction))).toBe(ws.length)
  })

  it('L16: a rock directly ahead and a blossom two fields behind', () => {
    expect(description('L16-kehrtwende')).toContain('Zwei Felder hinter dir wächst ein Bambus')
    for (const w of worlds('L16-kehrtwende')) {
      expect(lineAhead(w)[0]).toBe('rock')
      expect(lineAhead(w, opposite(w.panda.direction)).slice(0, 2)).toEqual(['empty', 'blossom'])
    }
  })

  it('L17: a rock in line ahead at different distances, the way is empty', () => {
    const ds = worlds('L17-bluetenreihe').map((w) => {
      expect(objectsAhead(w)).toEqual(['rock'])
      expect(thingAt(w, w.panda)).toBe('empty')
      return lineAhead(w).indexOf('rock')
    })
    expect(distinct(ds)).toBe(ds.length)
  })

  it('L18: a row of blossoms with gaps, ending at a rock', () => {
    for (const w of worlds('L18-luecken-fuellen')) {
      const ahead = lineAhead(w)
      const before = ahead.slice(0, ahead.indexOf('rock'))
      expect(ahead.indexOf('rock')).toBeGreaterThan(0)
      expect(before).toContain('blossom')
      expect(before).toContain('empty')
    }
  })

  it('L19: a bonsai directly ahead, a blossom further on, a rock behind; distances differ', () => {
    expect(description('L19-bis-zur-bluete-schieben')).toContain('hinter dir steht ein Felsen')
    const ds = worlds('L19-bis-zur-bluete-schieben').map((w) => {
      expect(lineAhead(w)[0]).toBe('bonsai')
      // Around the torus the line ahead ends at the rock behind the panda.
      expect(objectsAhead(w)).toEqual(['bonsai', 'blossom', 'rock'])
      expect(objectsAhead(w, opposite(w.panda.direction))[0]).toBe('rock')
      return [lineAhead(w).indexOf('blossom'), lineAhead(w, opposite(w.panda.direction)).indexOf('rock')]
    })
    expect(distinct(ds.map(([blossom]) => blossom))).toBe(ds.length)
    expect(distinct(ds.map(([, rock]) => rock))).toBe(ds.length)
  })

  it('L20: the task says that „Auf Bambus“ is not offered, and the level withholds it', () => {
    expect(description('L20-versteckte-bluete')).toContain('Den Sensor „Auf Bambus“ hat der Panda hier nicht')
    expect(level('L20-versteckte-bluete').allowedSensors).not.toContain('onBlossom')
    expect(level('L20-versteckte-bluete').allowedSensors).toContain('bonsaiFront')
  })

  it('L20: a bonsai in line ahead with a blossom underneath, at different places', () => {
    const ds = worlds('L20-versteckte-bluete').map((w) => {
      expect(objectsAhead(w)).toEqual(['bonsai'])
      const [bonsai] = w.bonsais
      if (bonsai === undefined) throw new Error('no bonsai')
      expect(containsCell(w.blossoms, bonsai)).toBe(true)
      return lineAhead(w).indexOf('bonsai')
    })
    expect(distinct(ds)).toBe(ds.length)
  })

  it('L21/L22: rocks in line, then a blossom; free lanes on both sides', () => {
    expect(description('L21-um-den-felsen')).toContain('auf beiden Seiten Platz')
    const counts: number[] = []
    for (const id of ['L21-um-den-felsen', 'L22-felsen-slalom']) {
      for (const w of worlds(id)) {
        const things = objectsAhead(w)
        expect(things.at(-1)).toBe('blossom')
        expect(things.slice(0, -1).every((t) => t === 'rock')).toBe(true)
        if (id === 'L22-felsen-slalom') counts.push(things.length - 1)
        for (const side of ['left', 'right'] as const)
          expect(
            besideRow(w, side).every((t) => t === 'empty'),
            `${id}: free lane ${side}`,
          ).toBe(true)
      }
    }
    expect(distinct(counts)).toBeGreaterThan(1)
  })

  it('L23: in a corridor walled above and below, between two rocks, looking at one of them', () => {
    expect(description('L23-hin-und-her')).toContain('Oben und unten ist er von Felsen begrenzt')
    for (const w of worlds('L23-hin-und-her')) {
      expect(objectsAhead(w)[0]).toBe('rock')
      expect(objectsAhead(w, opposite(w.panda.direction))[0]).toBe('rock')
      for (const side of ['left', 'right'] as const)
        expect(besideRow(w, side).every((t) => t === 'rock')).toBe(true)
    }
  })

  it('L24: a corridor between two rock rows with one blossom; the worlds have different widths', () => {
    expect(description('L24-einmal-rundherum')).toContain('Gang zwischen zwei Felsenreihen')
    const ws = worlds('L24-einmal-rundherum')
    for (const w of ws) {
      // Only the row is walkable: the round is unambiguous (owner feedback).
      for (const side of ['left', 'right'] as const)
        expect(besideRow(w, side).every((t) => t === 'rock')).toBe(true)
      expect(objectsAhead(w)).toEqual(['blossom'])
      expect(thingAt(w, w.panda)).toBe('empty')
    }
    expect(distinct(ws.map((w) => w.width))).toBe(ws.length)
    // Halting at once must not pass: every world has a blossom to collect.
    for (const tc of level('L24-einmal-rundherum').testCases)
      expect(tc.successCriteria.all.map((c) => c.type)).toContain('noBlossomsRemaining')
  })

  it('L25: at least three blossoms ahead, sometimes side by side, placed differently', () => {
    const ws = worlds('L25-die-dritte-bluete')
    let adjacent = 0
    for (const w of ws) {
      const ahead = lineAhead(w)
      expect(ahead.filter((t) => t === 'blossom').length).toBeGreaterThanOrEqual(3)
      if (ahead.some((t, i) => t === 'blossom' && ahead[i + 1] === 'blossom')) adjacent++
    }
    expect(adjacent).toBeGreaterThan(0)
    expect(distinct(ws.map((w) => w.blossoms))).toBe(ws.length)
  })

  it('L26: a rock row on the left with two gaps that are not adjacent, elsewhere in each world', () => {
    const gaps = worlds('L26-zweite-luecke').map((w) => {
      const empty = besideRow(w, 'left').flatMap((t, i) => (t === 'empty' ? [i] : []))
      expect(empty).toHaveLength(2)
      expect((empty[1] ?? 0) - (empty[0] ?? 0)).toBeGreaterThan(1)
      return empty
    })
    expect(distinct(gaps)).toBe(gaps.length)
  })

  it('L27: a rock in line ahead at different distances', () => {
    const ds = worlds('L27-hin-und-zurueck').map((w) => {
      expect(objectsAhead(w)).toEqual(['rock'])
      return lineAhead(w).indexOf('rock')
    })
    expect(distinct(ds)).toBe(ds.length)
  })

  it('L28: blossoms ahead, then a rock; even and odd counts both occur', () => {
    const parities = worlds('L28-gerade-oder-ungerade').map((w) => {
      const things = objectsAhead(w)
      expect(things.at(-1)).toBe('rock')
      expect(things.slice(0, -1).every((t) => t === 'blossom')).toBe(true)
      return (things.length - 1) % 2
    })
    expect(new Set(parities)).toEqual(new Set([0, 1]))
  })

  it('L29/L30/L32: exactly one blossom; every world is different', () => {
    for (const id of ['L29-an-der-wand-entlang', 'L30-labyrinth', 'L32-grosses-labyrinth']) {
      for (const w of worlds(id)) expect(w.blossoms, id).toHaveLength(1)
      expect(distinct(worlds(id))).toBe(worlds(id).length)
    }
  })

  it('L31: the panda stands in the top left corner of a rock-framed bed, looking right', () => {
    const sizes = worlds('L31-garten-bepflanzen').map((w) => {
      expect(w.panda.direction).toBe('east')
      expect(thingAt(w, { x: w.panda.x - 1, y: w.panda.y })).toBe('rock')
      expect(thingAt(w, { x: w.panda.x, y: w.panda.y - 1 })).toBe('rock')
      expect(w.blossoms).toEqual([])
      return [w.width, w.height]
    })
    expect(distinct(sizes)).toBe(sizes.length)
  })
})
