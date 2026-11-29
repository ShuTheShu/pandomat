// Automatic layout of the state diagram (ADR-039).
import { describe, expect, it } from 'vitest'
import type { Automaton, Transition } from '../core/types'
import { autoLayout, LAYER_X, LAYERS_PER_BAND, placeMissing, ROW_Y } from './graph-layout'

const rule = (id: string, from: string, to: string): Transition => ({
  id,
  from,
  to,
  conditions: {},
  actions: [],
})
const automaton = (states: string[], transitions: Transition[], start = states[0] ?? 's1'): Automaton => ({
  startStateId: start,
  states: states.map((id) => ({ id, name: id, selectedSensors: [] })),
  transitions,
})

/** True if the straight line between a and b passes through c (same layer row, between them). */
function between(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
): boolean {
  return a.y === b.y && c.y === a.y && c.x > Math.min(a.x, b.x) && c.x < Math.max(a.x, b.x)
}

describe('autoLayout', () => {
  it('owner example: "Stopp" no longer stands behind "Drehen" in one row', () => {
    // Zustand 1 → Drehen → Zustand 1, Zustand 1 → Stopp, plus a self-loop.
    const a = automaton(
      ['s1', 's2'],
      [rule('t1', 's1', 's2'), rule('t2', 's1', 'STOP'), rule('t3', 's1', 's1'), rule('t4', 's2', 's1')],
    )
    const p = autoLayout(a)
    expect(p.s1).toEqual({ x: 0, y: 0 })
    expect(p.s2?.x).toBe(LAYER_X)
    expect(p.STOP?.x).toBe(LAYER_X)
    expect(p.STOP?.y).toBeGreaterThan(p.s2?.y ?? 0)
    if (p.s1 === undefined || p.STOP === undefined || p.s2 === undefined) throw new Error('missing')
    expect(between(p.s1, p.STOP, p.s2)).toBe(false)
  })

  it('long chains continue below as a snake instead of growing wide', () => {
    const ids = ['s1', 's2', 's3', 's4', 's5']
    const chain = automaton(ids, [
      ...ids.slice(1).map((to, i) => rule(`t${String(i)}`, ids[i] ?? '', to)),
      rule('end', 's5', 'STOP'),
    ])
    const p = autoLayout(chain)
    const xs = [...ids, 'STOP'].map((id) => (p[id]?.x ?? NaN) / LAYER_X)
    expect(xs).toEqual([0, 1, 2, 2, 1, 0])
    expect(Math.max(...xs)).toBe(LAYERS_PER_BAND - 1)
    expect(p.s4?.y).toBeGreaterThan(p.s3?.y ?? 0)
    const spots = Object.values(p).map((q) => `${String(q.x)}/${String(q.y)}`)
    expect(new Set(spots).size).toBe(spots.length)
  })

  it('layers by the shortest way from the start; forward rules span one layer at most', () => {
    const a = automaton(
      ['s1', 's2', 's3', 's4'],
      [
        rule('a', 's1', 's2'),
        rule('b', 's2', 's3'),
        rule('c', 's1', 's3'),
        rule('d', 's3', 'STOP'),
        rule('e', 's4', 's1'),
      ],
    )
    const p = autoLayout(a)
    const column = (id: string) => (p[id]?.x ?? NaN) / LAYER_X
    expect([column('s1'), column('s2'), column('s3'), column('STOP')]).toEqual([0, 1, 1, 2])
    // s4 cannot be reached from the start: it gets a layer of its own after the rest, which is
    // the first of the next band (snake: right to left, below).
    expect(column('s4')).toBe(2)
    expect(p.s4?.y).toBeGreaterThan(Math.max(p.s2?.y ?? 0, p.s3?.y ?? 0, p.STOP?.y ?? 0))
    const spots = Object.values(p).map((q) => `${String(q.x)}/${String(q.y)}`)
    expect(new Set(spots).size).toBe(spots.length)
  })

  it('"Stopp" goes to the bottom of its layer even when its rule comes first', () => {
    const p = autoLayout(automaton(['s1', 's2'], [rule('a', 's1', 'STOP'), rule('b', 's1', 's2')]))
    expect(p.s2?.x).toBe(LAYER_X)
    expect(p.STOP?.x).toBe(LAYER_X)
    expect(p.STOP?.y).toBeGreaterThan(p.s2?.y ?? Infinity)
  })

  it('an acceptor has no "Stopp" node (PD-012)', () => {
    const acceptor: Automaton = { ...automaton(['s1', 's2'], [rule('a', 's1', 's2')]), kind: 'acceptor' }
    expect(Object.keys(autoLayout(acceptor)).sort()).toEqual(['s1', 's2'])
    expect(Object.keys(placeMissing(acceptor, { s1: { x: 0, y: 0 } })).sort()).toEqual(['s1', 's2'])
  })

  it('a chain stays in one line and "Stopp" without a rule goes to the end', () => {
    const chain = autoLayout(automaton(['s1', 's2'], [rule('a', 's1', 's2'), rule('b', 's2', 'STOP')]))
    expect(chain).toEqual({ s1: { x: 0, y: 0 }, s2: { x: LAYER_X, y: 0 }, STOP: { x: 2 * LAYER_X, y: 0 } })
    expect(autoLayout(automaton(['s1'], [])).STOP).toEqual({ x: LAYER_X, y: 0 })
  })
})

describe('placeMissing', () => {
  it('keeps stored positions and places a new state right of its predecessor on a free spot', () => {
    const a = automaton(['s1', 's2', 's3'], [rule('a', 's1', 's2'), rule('b', 's1', 's3')])
    const p = placeMissing(a, { s1: { x: 0, y: 0 }, s2: { x: 400, y: 0 }, STOP: { x: 0, y: 500 } })
    expect(p.s1).toEqual({ x: 0, y: 0 })
    expect(p.s2).toEqual({ x: 400, y: 0 })
    expect(p.s3).toEqual({ x: LAYER_X, y: ROW_Y })
    expect(p.STOP).toEqual({ x: 0, y: 500 })
  })

  it('places a new state left of a placed successor when no predecessor is placed', () => {
    const a = automaton(['s1', 's2'], [rule('a', 's2', 's1')])
    const p = placeMissing(a, { s1: { x: 1000, y: 300 }, STOP: { x: 0, y: 900 } })
    expect(p.s2).toEqual({ x: 1000 - LAYER_X, y: 300 })
  })

  it('starts at the origin without any stored position and next to the start state otherwise', () => {
    const a = automaton(['s1', 's2'], [])
    expect(placeMissing(a, {})).toEqual({
      s1: { x: 0, y: 0 },
      s2: { x: LAYER_X, y: 0 },
      STOP: { x: 2 * LAYER_X, y: 0 },
    })
    // Only a later state has a position: the others line up at the height of the start state.
    const p = placeMissing(a, { s2: { x: 0, y: 2 * ROW_Y } })
    expect(p.s1).toEqual({ x: LAYER_X, y: 0 })
    expect(p.STOP).toEqual({ x: 2 * LAYER_X, y: 0 })
  })

  it('places a state without neighbours right of the diagram', () => {
    const a = automaton(['s1', 's2'], [])
    expect(placeMissing(a, { s1: { x: 0, y: 0 }, STOP: { x: 400, y: 0 } }).s2).toEqual({
      x: 400 + LAYER_X,
      y: 0,
    })
  })
})
