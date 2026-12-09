// The puzzles of PD-100: optional Knobel levels that need a creative idea rather than a big
// automaton, and that introduce no new concept. Each check replays with the real engine the program a
// learner would try first, and shows that it is not enough, so the puzzle really asks for the idea.
import { describe, expect, it } from 'vitest'
import { pathEntries } from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { applyAction } from '../../src/core/actions'
import {
  levelMode,
  type ActionId,
  type Automaton,
  type Cell,
  type Level,
  type Transition,
  type World,
} from '../../src/core/types'
import { containsCell, neighbor, turnLeft } from '../../src/core/world'
import { checkLevel, type LevelCheck } from '../../src/simulation/level-checker'
import { referenceSolutions } from './fixtures'

const PUZZLES = [
  'L116-bonsais-einparken',
  'L117-unter-welchem-bonsai',
  'L118-die-falsche-luecke',
  'L119-bonsai-weltreise',
  'L120-hin-und-her-mit-zwei-zustaenden',
  'L121-keine-einsame-luecke',
  'L122-goldene-punkte',
  'L123-vorn-und-hinten-abschneiden',
  'L124-es-darf-etwas-fehlen',
  'L125-die-goldene-spur',
  'L126-immer-im-kreis',
  'L127-gold-zwischen-gruen',
  'L128-der-farbrahmen',
]

function level(id: string): Level {
  const found = BUILTIN_LEVELS.find((l) => l.id === id)
  if (found === undefined) throw new Error(`missing ${id}`)
  return found
}

function reference(id: string): Automaton {
  const found = referenceSolutions().find((s) => s.levelId === id && s.revision === level(id).revision)
  if (found === undefined) throw new Error(`no reference for ${id}`)
  return found.automaton
}

const completed = (check: LevelCheck) => check.ok && check.check.completed
const solves = (id: string, automaton: Automaton) => completed(checkLevel(level(id), automaton))
const worlds = (id: string): World[] => level(id).testCases.map((tc) => tc.world)
const rule = (from: string, to: string, conditions: Transition['conditions'], actions: ActionId[]) => ({
  id: `${from}-${to}-${JSON.stringify(conditions)}-${actions.join('')}`,
  from,
  to,
  conditions,
  actions,
})

describe('the puzzles of PD-100 are optional Knobel levels without a new concept', () => {
  it('each is optional, tagged as a puzzle and introduces nothing', () => {
    for (const id of PUZZLES) {
      const entry = pathEntries().find((e) => e.levelId === id)
      expect(entry?.optional, id).toBe(true)
      expect(entry?.concepts, id).toBeUndefined()
      expect(
        (level(id).metadata.tags ?? []).some((t) => t === 'knobel' || t === 'knobeln'),
        id,
      ).toBe(true)
    }
  })

  it('needs a small automaton: at most five states in each reference', () => {
    for (const id of PUZZLES.filter((p) => levelMode(level(p)) !== 'direct'))
      expect(reference(id).states.length, id).toBeLessThanOrEqual(5)
  })
})

describe('„Bonsais einparken“: both bonsais reach their bamboo only across the edge', () => {
  const id = 'L116-bonsais-einparken'
  const testCase = level(id).testCases[0]
  if (testCase === undefined) throw new Error('no world')
  const start = testCase.world
  const targets = testCase.successCriteria.all.flatMap((c) => (c.type === 'bonsaiAt' ? [c] : []))
  const crosses = (a: Cell, b: Cell) => Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1

  /** Fewest actions that put a bonsai on every target; without `edge` no step may cross the edge. */
  function fewestActions(edge: boolean): number | undefined {
    const key = (w: World) =>
      `${String(w.panda.x)},${String(w.panda.y)},${w.panda.direction}|` +
      w.bonsais
        .map((b) => `${String(b.x)},${String(b.y)}`)
        .sort()
        .join(';')
    let frontier = [start]
    const seen = new Set(frontier.map(key))
    for (let depth = 0; frontier.length > 0; depth++) {
      if (frontier.some((w) => targets.every((t) => containsCell(w.bonsais, t)))) return depth
      const next: World[] = []
      for (const world of frontier)
        for (const action of ['move', 'turnLeft', 'turnRight'] as const) {
          const result = applyAction(world, action)
          if (!result.ok) continue
          // A push leaves the panda where the bonsai stood and the bonsai one cell further on.
          const pushed = result.world.bonsais.find((b) => !containsCell(world.bonsais, b))
          const wraps =
            crosses(world.panda, result.world.panda) ||
            (pushed !== undefined && crosses(result.world.panda, pushed))
          if (!edge && wraps) continue
          if (seen.has(key(result.world))) continue
          seen.add(key(result.world))
          next.push(result.world)
        }
      frontier = next
    }
    return undefined
  }

  it('the shortest way needs 26 actions and fits the budget; the reference takes it', () => {
    expect(fewestActions(true)).toBe(26)
    expect(testCase.maxSteps).toBeGreaterThanOrEqual(26)
    expect(reference(id).transitions).toHaveLength(26)
  })

  it('without crossing the edge there is no way at all', () => {
    expect(fewestActions(false)).toBeUndefined()
  })
})

describe('„Unter welchem Bonsai?“: look under each bonsai, then walk round it', () => {
  const id = 'L117-unter-welchem-bonsai'

  it('every world: bonsais in line ahead, one bamboo hidden under one of them, free rows beside', () => {
    const counts = new Set<number>()
    const hiding = new Set<number>()
    for (const w of worlds(id)) {
      expect(w.rocks).toEqual([])
      expect(w.blossoms).toHaveLength(1)
      expect(w.bonsais.every((b) => b.y === w.panda.y && b.x > w.panda.x)).toBe(true)
      const blossom = w.blossoms[0]!
      const sorted = [...w.bonsais].sort((a, b) => a.x - b.x)
      const index = sorted.findIndex((b) => b.x === blossom.x && b.y === blossom.y)
      expect(index).toBeGreaterThanOrEqual(0)
      counts.add(w.bonsais.length)
      hiding.add(index === sorted.length - 1 ? -1 : index)
    }
    expect(counts.size).toBe(worlds(id).length)
    expect(hiding.size).toBeGreaterThan(1)
  })

  it('pushing straight on does not work: the bonsais pile up', () => {
    const pushOn: Automaton = {
      startStateId: 'S',
      states: [{ id: 'S', name: 'Schieben', selectedSensors: ['onBlossom'] }],
      transitions: [
        rule('S', 'STOP', { onBlossom: true }, ['pickBlossom']),
        rule('S', 'S', { onBlossom: false }, ['move']),
      ],
    }
    const check = checkLevel(level(id), pushOn)
    expect(completed(check)).toBe(false)
    const main = check.ok ? check.check.results.find((r) => r.testCaseId === 'main') : undefined
    expect(main?.diagnostic?.code).toBe('CANNOT_PUSH_BONSAI')
  })
})

describe('„Die falsche Lücke“: a bonsai in the rock row is no gap', () => {
  const id = 'L118-die-falsche-luecke'

  it('every world: one real gap on the left, and a rock behind every bonsai in the row', () => {
    for (const w of worlds(id)) {
      const row = w.panda.y - 1
      const free = Array.from({ length: w.width }, (_, x) => ({ x, y: row })).filter(
        (c) => !containsCell(w.rocks, c) && !containsCell(w.bonsais, c),
      )
      expect(free).toHaveLength(1)
      expect(w.bonsais.length).toBeGreaterThan(0)
      for (const b of w.bonsais) {
        expect(b.y).toBe(row)
        expect(containsCell(w.rocks, neighbor(w, b, 'north'))).toBe(true)
      }
    }
  })

  it('the program from „Durch die Lücke“ walks into a bonsai and cannot push it', () => {
    const check = checkLevel(level(id), reference('L07-durch-die-luecke'))
    expect(completed(check)).toBe(false)
    const main = check.ok ? check.check.results.find((r) => r.testCaseId === 'main') : undefined
    expect(main?.diagnostic?.code).toBe('CANNOT_PUSH_BONSAI')
  })
})

describe('„Bonsai-Weltreise“: a marker, because the bamboo under the bonsai cannot be felt at the end', () => {
  const id = 'L119-bonsai-weltreise'

  it('every world: a corridor round the world, the bonsai directly ahead on its bamboo, widths differ', () => {
    for (const w of worlds(id)) {
      for (let x = 0; x < w.width; x++) {
        expect(containsCell(w.rocks, { x, y: w.panda.y - 1 })).toBe(true)
        expect(containsCell(w.rocks, { x, y: w.panda.y + 1 })).toBe(true)
      }
      const ahead = neighbor(w, w.panda, w.panda.direction)
      expect(w.bonsais).toEqual([ahead])
      expect(w.blossoms).toEqual([ahead])
    }
    expect(new Set(worlds(id).map((w) => w.width)).size).toBe(worlds(id).length)
  })

  it('stopping on the first bamboo, or on the next one after it, does not bring the bonsai home', () => {
    const untilBamboo = (first: ActionId[]): Automaton => ({
      startStateId: 'A',
      states: [
        { id: 'A', name: 'Los', selectedSensors: [] },
        { id: 'B', name: 'Schieben', selectedSensors: ['onBlossom'] },
      ],
      transitions: [
        rule('A', 'B', {}, first),
        rule('B', 'B', { onBlossom: false }, ['move']),
        rule('B', 'STOP', { onBlossom: true }, []),
      ],
    })
    expect(solves(id, untilBamboo(['move']))).toBe(false)
    expect(solves(id, untilBamboo(['move', 'move']))).toBe(false)
    expect(solves(id, untilBamboo(['placeBlossom', 'move']))).toBe(false)
    expect(solves(id, reference(id))).toBe(true)
  })
})

describe('„Hin und her mit zwei Zuständen“: the rocks around tell where the panda is', () => {
  const id = 'L120-hin-und-her-mit-zwei-zustaenden'

  it('the three states of „Hin und her in Einzelschritten“ pass every world but are too many', () => {
    const check = checkLevel(level(id), reference('L52-hin-und-her-einzeln'))
    expect(check.ok && check.check.results.every((r) => r.outcome === 'pass')).toBe(true)
    expect(completed(check)).toBe(false)
    expect(check.ok ? check.check.openItems?.map((d) => d.code) : []).toEqual(['TOO_MANY_STATES'])
  })

  it('the same worlds as there; the reference reads „Felsen links“ to know it has turned twice', () => {
    expect(level(id).testCases).toEqual(level('L52-hin-und-her-einzeln').testCases)
    const ref = reference(id)
    expect(ref.states).toHaveLength(2)
    expect(ref.transitions.every((t) => t.actions.length <= 1)).toBe(true)
    expect(ref.states.flatMap((s) => s.selectedSensors)).toContain('rockLeft')
    const w = worlds(id)[0]!
    expect(containsCell(w.rocks, neighbor(w, w.panda, turnLeft(w.panda.direction)))).toBe(true)
  })
})

describe('„Goldene Punkte“: a golden bamboo goes two states on, not one', () => {
  it('counting every bamboo as one point fails', () => {
    const id = 'L122-goldene-punkte'
    const step = (from: number, by: number) => `z${String((from + by) % 3)}`
    const onePointEach: Automaton = {
      kind: 'acceptor',
      startStateId: 'z0',
      states: [0, 1, 2].map((i) => ({
        id: `z${String(i)}`,
        name: String(i),
        selectedSensors: ['blossomKind'],
        accepting: i === 0,
      })),
      transitions: [0, 1, 2].flatMap((i) => [
        rule(`z${String(i)}`, step(i, 1), { blossomKind: 'pink' }, ['move']),
        rule(`z${String(i)}`, step(i, 1), { blossomKind: 'white' }, ['move']),
        rule(`z${String(i)}`, step(i, 0), { blossomKind: 'none' }, ['move']),
      ]),
    }
    expect(solves(id, onePointEach)).toBe(false)
    expect(solves(id, reference(id))).toBe(true)
  })
})

describe('the jump puzzles: where the jumps lead decides what may be missing', () => {
  /** A chain reading `word` from A, with jumps from state to state as listed. */
  const chainWith = (word: string, jumps: [string, string][]): Automaton => {
    const ids = Array.from({ length: word.length + 1 }, (_, i) => String.fromCharCode(65 + i))
    return {
      kind: 'acceptor',
      startStateId: 'A',
      states: ids.map((id, i) => ({
        id,
        name: id,
        selectedSensors: ['blossomKind'],
        accepting: i === word.length,
      })),
      transitions: [
        ...ids
          .slice(0, -1)
          .map((from, i) =>
            rule(from, ids[i + 1]!, { blossomKind: word.charAt(i) === 'B' ? 'pink' : 'none' }, ['move']),
          ),
        ...jumps.map(([from, to]) => rule(from, to, { blossomKind: 'any' }, [])),
      ],
    }
  }
  const skipEach = (n: number): [string, string][] =>
    Array.from({ length: n }, (_, i) => [String.fromCharCode(65 + i), String.fromCharCode(66 + i)])
  const cutEnds = (n: number): [string, string][] => [
    ...Array.from({ length: n - 1 }, (_, i): [string, string] => ['A', String.fromCharCode(66 + i)]),
    ...Array.from({ length: n - 1 }, (_, i): [string, string] => [
      String.fromCharCode(66 + i),
      String.fromCharCode(65 + n),
    ]),
  ]

  it('„Vorn und hinten abschneiden“: three jumps suffice; skipping any symbol is too much', () => {
    const id = 'L123-vorn-und-hinten-abschneiden'
    // Only jumps may change, so both tries keep the given chain and its rules.
    const given = level(id).start?.automaton
    if (given === undefined) throw new Error('no start program')
    const withJumps = (jumps: [string, string][]): Automaton => ({
      ...given,
      transitions: [
        ...given.transitions,
        ...jumps.map(([from, to]) => rule(from, to, { blossomKind: 'any' }, [])),
      ],
    })
    expect(solves(id, withJumps(cutEnds(3)))).toBe(true)
    expect(solves(id, withJumps(skipEach(3)))).toBe(false)
    const ref = reference(id)
    expect(ref.transitions.filter((t) => t.conditions.blossomKind === 'any')).toHaveLength(3)
    expect(solves(id, ref)).toBe(true)
  })

  it('„Es darf etwas fehlen“: one jump beside each reading rule; cutting only the ends is too little', () => {
    const id = 'L124-es-darf-etwas-fehlen'
    expect(solves(id, chainWith('BLBL', skipEach(4)))).toBe(true)
    expect(solves(id, chainWith('BLBL', cutEnds(4)))).toBe(false)
  })
})

describe('„Die Bambusspur“ (PD-101): feel your way along a trail that the harvest wipes out behind you', () => {
  const id = 'L125-die-goldene-spur'
  const DIRECTIONS = ['north', 'east', 'south', 'west'] as const
  const harvest: ActionId[] = ['pickBlossom', 'move']
  const back: ActionId[] = ['turnLeft', 'turnLeft', 'move']
  // The probes, each from the empty square of the failed probe before it.
  const toLeft: ActionId[] = [...back, 'turnRight', 'move']
  const toRight: ActionId[] = [...back, 'turnLeft', 'move']
  const across: ActionId[] = [...back, 'move']
  const probes = (steps: { first: ActionId[]; second?: ActionId[] }): Automaton => {
    const states = ['F', 'A', ...(steps.second === undefined ? [] : ['B'])]
    return {
      startStateId: 'F',
      states: states.map((s) => ({ id: s, name: s, selectedSensors: ['onBlossom'] })),
      transitions: [
        ...states.map((s) => rule(s, 'F', { onBlossom: true }, harvest)),
        rule('F', 'A', { onBlossom: false }, steps.first),
        steps.second === undefined
          ? rule('A', 'STOP', { onBlossom: false }, [])
          : rule('A', 'B', { onBlossom: false }, steps.second),
        ...(steps.second === undefined ? [] : [rule('B', 'STOP', { onBlossom: false }, [])]),
      ],
    }
  }

  it('every world is one green trail that never touches itself; the panda stands on its start, facing along it', () => {
    for (const w of worlds(id)) {
      const trail = w.blossoms
      expect(trail.every((b) => b.kind === undefined || b.kind === 'pink')).toBe(true)
      const around = (c: Cell) =>
        DIRECTIONS.map((d) => neighbor(w, c, d)).filter((n) => containsCell(trail, n))
      // A path: two ends, every other square with exactly two neighbours on the trail, all connected.
      expect(trail.filter((c) => around(c).length === 1)).toHaveLength(2)
      expect(trail.every((c) => around(c).length <= 2)).toBe(true)
      const reached: Cell[] = [w.panda]
      // The iterator also visits the squares pushed while it runs: a breadth-first search.
      for (const c of reached) for (const n of around(c)) if (!containsCell(reached, n)) reached.push(n)
      expect(reached).toHaveLength(trail.length)
      expect(around(w.panda)).toEqual([neighbor(w, w.panda, w.panda.direction)])
    }
  })

  it('the trail bends both ways, so probing only straight on, or never to one side, is not enough', () => {
    expect(solves(id, probes({ first: toLeft }))).toBe(false)
    expect(solves(id, probes({ first: toRight }))).toBe(false)
    const straightOnly: Automaton = {
      startStateId: 'F',
      states: [{ id: 'F', name: 'F', selectedSensors: ['onBlossom'] }],
      transitions: [
        rule('F', 'F', { onBlossom: true }, harvest),
        rule('F', 'STOP', { onBlossom: false }, []),
      ],
    }
    expect(solves(id, straightOnly)).toBe(false)
  })

  it('stepping back to feel again finds nothing: the square behind is harvested', () => {
    // A learner's first idea: go back after a miss and decide there. Back on the trail the panda
    // feels the same as on the miss, so a state cannot tell „back on the trail“ from „lost“.
    const w = worlds(id)[0]!
    let world = w
    for (const action of [...harvest, ...back]) {
      const result = applyAction(world, action)
      if (!result.ok) throw new Error(action)
      world = result.world
    }
    expect({ x: world.panda.x, y: world.panda.y }).toEqual({ x: w.panda.x, y: w.panda.y })
    expect(containsCell(world.blossoms, world.panda)).toBe(false)
  })

  it('probing right before left works as well as the reference, since the trail never touches itself', () => {
    expect(solves(id, probes({ first: toRight, second: across }))).toBe(true)
    expect(solves(id, probes({ first: toLeft, second: across }))).toBe(true)
    expect(solves(id, reference(id))).toBe(true)
    expect(reference(id).states.map((s) => s.selectedSensors)).toEqual([
      ['onBlossom'],
      ['onBlossom'],
      ['onBlossom'],
    ])
  })
})

describe('the colored-bed puzzles need their own idea, not an older automaton', () => {
  it('„Immer im Kreis“ is more than „Keine gleichen Nachbarn“', () => {
    expect(solves('L126-immer-im-kreis', reference('L45-keine-gleichen-nachbarn'))).toBe(false)
  })

  it('„Gold zwischen Grün“ also needs green right after the golden bamboo', () => {
    const id = 'L127-gold-zwischen-gruen'
    const ref = reference(id)
    const onlyBefore: Automaton = { ...ref, states: ref.states.map((s) => ({ ...s, accepting: true })) }
    expect(solves(id, onlyBefore)).toBe(false)
    expect(solves(id, ref)).toBe(true)
  })

  it('„Der Farbrahmen“ needs five states: the first color and the last one', () => {
    expect(reference('L128-der-farbrahmen').states).toHaveLength(5)
  })
})
