// The puzzles of PD-100 and PD-102: optional Knobel levels that need a creative idea rather than a
// big automaton, and that introduce no new concept. Each check replays with the real engine the program a
// learner would try first, and shows that it is not enough, so the puzzle really asks for the idea.
import { describe, expect, it } from 'vitest'
import { pathEntries } from '../../src/content/learn-path'
import { BUILTIN_LEVELS } from '../../src/content/levels'
import { applyAction } from '../../src/core/actions'
import { stateTable } from '../../src/core/state-table'
import {
  levelMode,
  taskType,
  type ActionId,
  type Automaton,
  type Cell,
  type Level,
  type Transition,
  type World,
} from '../../src/core/types'
import { containsCell, neighbor, turnLeft } from '../../src/core/world'
import { checkLevel, type LevelCheck } from '../../src/simulation/level-checker'
import { expectedAnswer } from '../../src/simulation/prediction'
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
  // PD-102
  'L129-punktlandung',
  'L130-bonsai-an-den-felsen',
  'L131-bonsai-kolonne',
  'L132-schnitzeljagd',
  'L133-genau-in-der-mitte',
  'L135-alle-eins-weiter',
  'L136-der-bonsai-zaehlt-mit',
  'L138-doppelt-so-viele',
  'L139-halb-so-viele',
  'L140-dreimal-plus-eins',
  'L141-gleich-viele-wechsel',
  'L143-die-waage',
  'L144-punkte-auszahlen',
  'L145-goldsuche-im-labyrinth',
  'L146-gold-im-bunten-labyrinth',
  'L147-laeufe-wie-kaninchen',
  'L148-eine-sorte-fehlt',
  'L149-was-kann-noch-fehlen',
  'L150-ja-und-nein-tauschen',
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

describe('the puzzles of PD-100 and PD-102 are optional Knobel levels without a new concept', () => {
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
    const building = PUZZLES.filter((p) => levelMode(level(p)) !== 'direct' && taskType(level(p)) === 'build')
    for (const id of building) expect(reference(id).states.length, id).toBeLessThanOrEqual(5)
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

/** The diagnostic of the main world, when a program does not pass it. */
function mainDiagnostic(id: string, automaton: Automaton): string | undefined {
  const check = checkLevel(level(id), automaton)
  return check.ok ? check.check.results.find((r) => r.testCaseId === 'main')?.diagnostic?.code : undefined
}

/** One state that walks on and does one thing on bamboo; at a rock it stops. */
function onBamboo(actions: ActionId[]): Automaton {
  return {
    startStateId: 'S',
    states: [{ id: 'S', name: 'S', selectedSensors: ['rockFront', 'onBlossom'] }],
    transitions: [
      rule('S', 'S', { rockFront: false, onBlossom: true }, actions),
      rule('S', 'S', { rockFront: false, onBlossom: false }, ['move']),
      rule('S', 'STOP', { rockFront: true, onBlossom: 'any' }, []),
    ],
  }
}

describe('PD-102, path 1: bonsai puzzles where the panda cannot see far enough', () => {
  it('„Punktlandung“: pushing until the panda stands on the bamboo puts the bonsai one too far', () => {
    const id = 'L129-punktlandung'
    const pushOn: Automaton = {
      startStateId: 'S',
      states: [{ id: 'S', name: 'Schieben', selectedSensors: ['onBlossom'] }],
      transitions: [
        rule('S', 'S', { onBlossom: false }, ['move']),
        rule('S', 'STOP', { onBlossom: true }, []),
      ],
    }
    expect(solves(id, pushOn)).toBe(false)
    // In one world the bonsai already stands on the bamboo; the reference brings it back there.
    expect(worlds(id).some((w) => w.bonsais.some((b) => containsCell(w.blossoms, b)))).toBe(true)
    expect(solves(id, reference(id))).toBe(true)
  })

  it('„Bonsai an den Felsen“: pushing until a rock is ahead pushes the bonsai into the rock', () => {
    const id = 'L130-bonsai-an-den-felsen'
    const pushOn: Automaton = {
      startStateId: 'S',
      states: [{ id: 'S', name: 'Schieben', selectedSensors: ['rockFront'] }],
      transitions: [
        rule('S', 'S', { rockFront: false }, ['move']),
        rule('S', 'STOP', { rockFront: true }, []),
      ],
    }
    expect(mainDiagnostic(id, pushOn)).toBe('CANNOT_PUSH_BONSAI')
  })

  it('„Bonsai-Kolonne“: pushing the first bonsai from behind runs into the next one', () => {
    const id = 'L131-bonsai-kolonne'
    const pushEach: Automaton = {
      startStateId: 'S',
      states: [{ id: 'S', name: 'S', selectedSensors: ['rockFront', 'bonsaiFront'] }],
      transitions: [
        rule('S', 'S', { rockFront: false, bonsaiFront: true }, ['move', 'move', 'move']),
        rule('S', 'S', { rockFront: false, bonsaiFront: false }, ['move']),
        rule('S', 'STOP', { rockFront: true, bonsaiFront: false }, []),
      ],
    }
    expect(mainDiagnostic(id, pushEach)).toBe('CANNOT_PUSH_BONSAI')
    // Two bonsais in one garden, three in another: counting them does not help.
    expect(new Set(worlds(id).map((w) => w.bonsais.length)).size).toBeGreaterThan(1)
  })

  it('„Der Bonsai zählt mit“: the number of bamboos differs, the bonsai counts them', () => {
    const id = 'L136-der-bonsai-zaehlt-mit'
    expect(new Set(worlds(id).map((w) => w.blossoms.length)).size).toBe(worlds(id).length)
    expect(reference(id).states).toHaveLength(2)
  })
})

describe('PD-102, path 1: remembering and meeting in the middle', () => {
  it('„Schnitzeljagd“: always turning the same way at the bamboo gets lost', () => {
    const id = 'L132-schnitzeljagd'
    expect(solves(id, onBamboo(['pickBlossom', 'turnLeft', 'move']))).toBe(false)
    expect(solves(id, onBamboo(['pickBlossom', 'turnRight', 'move']))).toBe(false)
    expect(solves(id, reference(id))).toBe(true)
  })

  it('„Genau in der Mitte“: counting steps fits one garden only; the distances all differ', () => {
    const id = 'L133-genau-in-der-mitte'
    const threeSteps: Automaton = {
      startStateId: 'S',
      states: [{ id: 'S', name: 'S', selectedSensors: [] }],
      transitions: [rule('S', 'STOP', {}, ['move', 'move', 'move'])],
    }
    expect(mainDiagnostic(id, threeSteps)).toBeUndefined()
    expect(solves(id, threeSteps)).toBe(false)
    const distances = worlds(id).map(
      (w) => Math.max(...w.blossoms.map((b) => b.x)) - Math.min(...w.blossoms.map((b) => b.x)),
    )
    expect(new Set(distances).size).toBe(distances.length)
    expect(reference(id).states.every((s) => s.selectedSensors.join() === 'onBlossom')).toBe(true)
  })
})

describe('PD-102, „Rechnen mit Bambus“: the top row is the counter', () => {
  it('„Alle eins weiter“: harvest, forward, plant fails at the first neighbour', () => {
    const id = 'L135-alle-eins-weiter'
    expect(mainDiagnostic(id, onBamboo(['pickBlossom', 'move', 'placeBlossom', 'move']))).toBe(
      'BLOSSOM_ALREADY_PRESENT',
    )
  })

  it('one bamboo below for each bamboo on top is not double, not half, not three times plus one', () => {
    const oneEach = reference('L137-zusammenruecken')
    expect(solves('L137-zusammenruecken', oneEach)).toBe(true)
    expect(solves('L138-doppelt-so-viele', oneEach)).toBe(false)
    expect(solves('L139-halb-so-viele', oneEach)).toBe(false)
    expect(solves('L140-dreimal-plus-eins', reference('L138-doppelt-so-viele'))).toBe(false)
  })

  it('planting everywhere is not copying: „Kein Bambus auf Feld“ checks the gaps (ADR-149)', () => {
    const id = 'L134-bambus-kopieren'
    const everywhere = onBamboo([
      'turnRight',
      'move',
      'move',
      'placeBlossom',
      'turnLeft',
      'turnLeft',
      'move',
      'move',
      'turnRight',
      'move',
    ])
    const all: Automaton = {
      ...everywhere,
      transitions: everywhere.transitions.map((t) =>
        t.conditions.onBlossom === false ? { ...t, actions: everywhere.transitions[0]!.actions } : t,
      ),
    }
    expect(solves(id, all)).toBe(false)
    expect(
      level(id).testCases.every((tc) => tc.successCriteria.all.some((c) => c.type === 'noBlossomAt')),
    ).toBe(true)
  })
})

describe('PD-102, path 2: words, a balance, points and golden mazes', () => {
  it('„Gleich viele Wechsel“: the last symbol alone does not decide', () => {
    expect(solves('L141-gleich-viele-wechsel', reference('L36-das-letzte-zeichen'))).toBe(false)
    expect(solves('L141-gleich-viele-wechsel', reference('L141-gleich-viele-wechsel'))).toBe(true)
  })

  it('„Die Waage“: an even number of each kind is not a balance', () => {
    expect(solves('L143-die-waage', reference('L46-zwei-mal-gerade'))).toBe(false)
    expect(reference('L143-die-waage').states).toHaveLength(3)
  })

  it('„Punkte auszahlen“: one point for every bamboo is too few', () => {
    const id = 'L144-punkte-auszahlen'
    const ref = reference(id)
    const green = ref.transitions.find((t) => t.from === 'o' && t.conditions.blossomKind === 'pink')!
    const onePointEach: Automaton = {
      ...ref,
      transitions: ref.transitions.map((t) =>
        t.from === 'o' && t.conditions.blossomKind === 'white' ? { ...t, actions: green.actions } : t,
      ),
    }
    expect(solves(id, onePointEach)).toBe(false)
    expect(solves(id, ref)).toBe(true)
  })

  it('„Goldsuche im Labyrinth“: without a marker the right hand never stops', () => {
    const id = 'L145-goldsuche-im-labyrinth'
    const ref = reference(id)
    const noMarker: Automaton = {
      ...ref,
      transitions: ref.transitions.map((t) => (t.from === 'm' ? { ...t, actions: ['move'] } : t)),
    }
    expect(solves(id, noMarker)).toBe(false)
    expect(solves(id, ref)).toBe(true)
  })

  it('„Gold im bunten Labyrinth“: a green marker is mistaken for the green bamboo', () => {
    expect(solves('L146-gold-im-bunten-labyrinth', reference('L145-goldsuche-im-labyrinth'))).toBe(false)
    expect(solves('L146-gold-im-bunten-labyrinth', reference('L146-gold-im-bunten-labyrinth'))).toBe(true)
  })
})

describe('PD-102, path 3: counting runs, guessing what is missing, swapping Ja and Nein', () => {
  it('„Läufe wie Kaninchen“: 2, 3, 5, 8 and 21 runs, each the sum of the two before', () => {
    const id = 'L147-laeufe-wie-kaninchen'
    const task = level(id).task
    if (task?.type !== 'predict') throw new Error('not a predict level')
    const answers = task.questions.map((q) => {
      const a = expectedAnswer(level(id), q)
      return a.ok ? Number(a.answer) : undefined
    })
    expect(answers).toEqual([2, 3, 5, 8, 21])
  })

  it('„Eine Sorte fehlt“: each of the three jumps is needed', () => {
    const id = 'L148-eine-sorte-fehlt'
    const ref = reference(id)
    const jumps = ref.transitions.filter((t) => t.actions.length === 0)
    expect(jumps).toHaveLength(3)
    for (const jump of jumps)
      expect(solves(id, { ...ref, transitions: ref.transitions.filter((t) => t !== jump) }), jump.id).toBe(
        false,
      )
  })

  it('„Was kann noch fehlen?“: eight rows, as many states as an automaton without guessing needs', () => {
    const id = 'L149-was-kann-noch-fehlen'
    const task = level(id).task
    if (task?.type !== 'stateTable') throw new Error('not a state table level')
    const table = stateTable(task.program, level(id).acceptor?.alphabet ?? [])
    expect(table?.rows).toHaveLength(8)
    expect(table?.alphabet).toHaveLength(3)
    // One row is „Kein Zustand“: every kind has turned up.
    expect(table?.rows.filter((r) => r.set.length === 0)).toHaveLength(1)
  })

  it('„Ja und Nein tauschen?“: Mia keeps the run that stays in A, so she says Ja to every word', () => {
    const id = 'L150-ja-und-nein-tauschen'
    const task = level(id).task
    if (task?.type !== 'distinguish') throw new Error('not a distinguish level')
    const [mia] = task.programs
    expect(mia.transitions.filter((t) => t.from === 'A' && t.to === 'A')).toHaveLength(2)
    expect(mia.states.find((s) => s.id === 'A')?.accepting).toBe(true)
  })
})
