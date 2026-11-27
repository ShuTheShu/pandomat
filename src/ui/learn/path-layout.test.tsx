import { describe, expect, it } from 'vitest'
import { LEARN_PATH, type Chapter } from '../../state/learn-path'
import { connectorPath, DECORATION_KINDS, layoutPath, PATH_COLUMNS } from './path-layout'

const chapter = (id: string, levels: Chapter['levels']): Chapter => ({ id, title: id, intro: '', levels })

describe('learning path map layout (ADR-035)', () => {
  it('zigzags main levels, puts branches beside their main level and numbers only main levels', () => {
    const [a, b] = layoutPath([
      chapter('a', [
        { levelId: 'm1' },
        { levelId: 'm2' },
        { levelId: 'o1', optional: true },
        { levelId: 'o2', optional: true },
      ]),
      chapter('b', [{ levelId: 'm3' }]),
    ])
    expect(a?.nodes.map((n) => [n.levelId, n.row, n.column, n.number])).toEqual([
      ['m1', 0, 0, 1],
      ['m2', 1, 1, 2],
      ['o1', 1, 2, undefined],
      ['o2', 2, 2, undefined],
    ])
    expect(a?.rows).toBe(3)
    expect(a?.connectors.map((c) => c.kind)).toEqual(['main', 'branch', 'branch', 'main'])
    // The way leaves chapter a at the bottom, in the lane where chapter b continues.
    expect(a?.connectors.at(-1)?.to).toEqual({ x: 0.5, y: 3 })
    expect(b?.nodes[0]).toMatchObject({ levelId: 'm3', row: 0, column: 0, number: 3 })
    expect(b?.connectors[0]?.from).toEqual({ x: 0.5, y: 0 })
  })

  it('places every level of the real path exactly once, without two nodes on one spot', () => {
    const layout = layoutPath(LEARN_PATH)
    const ids = layout.flatMap((c) => c.nodes.map((n) => n.levelId))
    expect(ids).toEqual(LEARN_PATH.flatMap((c) => c.levels.map((l) => l.levelId)))
    for (const c of layout) {
      const spots = c.nodes.map((n) => `${String(n.row)}/${String(n.column)}`)
      expect(new Set(spots).size).toBe(spots.length)
    }
  })

  it('names the levels at both ends of each way and decorates only free side cells (ADR-038)', () => {
    const [a, b] = layoutPath([
      chapter('a', [
        { levelId: 'm1' },
        { levelId: 'm2' },
        { levelId: 'o1', optional: true },
        { levelId: 'm3' },
      ]),
      chapter('b', [{ levelId: 'm4' }]),
    ])
    expect(a?.connectors.map((c) => [c.fromLevelId, c.toLevelId])).toEqual([
      ['m1', 'm2'],
      ['m2', 'o1'],
      ['m2', 'm3'],
      ['m3', undefined],
    ])
    expect(b?.connectors[0]).toMatchObject({ fromLevelId: undefined, toLevelId: 'm4' })
    // Row 1 holds the branch o1 in the side lane: no plant there. Its station m2 stands in the
    // middle lane, so the left lane gets a small thing instead (PD-044).
    expect(a?.decorations.map((d) => [d.row, d.column])).toEqual([
      [0, 2],
      [1, 0],
      [2, 2],
    ])
    const occupied = new Set(a?.nodes.map((n) => `${String(n.row)}/${String(n.column)}`))
    for (const d of a?.decorations ?? [])
      expect(occupied.has(`${String(d.row)}/${String(d.column)}`)).toBe(false)
  })

  it('keeps the scenery off the stations and puts one margin thing per row, alternating sides (PD-044)', () => {
    const path = [
      chapter('a', [
        { levelId: 'm1' },
        { levelId: 'm2' },
        { levelId: 'o1', optional: true },
        { levelId: 'm3' },
      ]),
      chapter('b', [{ levelId: 'm4' }, { levelId: 'm5' }]),
    ]
    const layouts = layoutPath(path, new Set(['m3']))
    for (const layout of layouts) {
      const occupied = new Set(layout.nodes.map((n) => `${String(n.row)}/${String(n.column)}`))
      for (const d of layout.decorations) {
        expect(occupied.has(`${String(d.row)}/${String(d.column)}`)).toBe(false)
        expect(DECORATION_KINDS).toContain(d.kind)
      }
      // Left-lane things only beside a station in the middle lane.
      for (const d of layout.decorations.filter((x) => x.column === 0))
        expect(layout.nodes.some((n) => !n.optional && n.row === d.row && n.column === 1)).toBe(true)
      expect(layout.margins.map((m) => m.row)).toEqual([...Array(layout.rows).keys()])
      for (const [i, m] of layout.margins.entries()) {
        expect([-1, PATH_COLUMNS]).toContain(m.column)
        if (i > 0) expect(m.column).not.toBe(layout.margins[i - 1]?.column)
      }
    }
    // The same input gives the same picture on every device.
    expect(layoutPath(path, new Set(['m3']))).toEqual(layouts)
  })

  it('puts an introduction as a book station right before its level, also before a branch (ADR-048)', () => {
    const [a] = layoutPath(
      [chapter('a', [{ levelId: 'm1' }, { levelId: 'm2' }, { levelId: 'o1', optional: true }])],
      new Set(['m2', 'o1']),
    )
    expect(a?.nodes.map((n) => [n.kind, n.levelId, n.row, n.column, n.number])).toEqual([
      ['level', 'm1', 0, 0, 1],
      ['lesson', 'm2', 1, 1, undefined],
      ['level', 'm2', 2, 0, 2],
      ['lesson', 'o1', 2, 2, undefined],
      ['level', 'o1', 3, 2, undefined],
    ])
    // The way into a level from its book is walked once the level is started (no level before it).
    expect(a?.connectors.map((c) => [c.kind, c.fromLevelId, c.toLevelId])).toEqual([
      ['main', 'm1', 'm2'],
      ['main', undefined, 'm2'],
      ['branch', 'm2', 'o1'],
      ['branch', undefined, 'o1'],
    ])
  })

  it('places a book station before every level with an introduction of the real path', () => {
    const lessons = new Set(['L04-bluete-ablegen', 'L40-genau-zwei-blueten'])
    const layout = layoutPath(LEARN_PATH, lessons)
    const books = layout.flatMap((c) => c.nodes.filter((n) => n.kind === 'lesson').map((n) => n.levelId))
    expect(books).toEqual([...lessons])
    for (const c of layout) {
      const spots = c.nodes.map((n) => `${String(n.row)}/${String(n.column)}`)
      expect(new Set(spots).size).toBe(spots.length)
    }
  })

  it('draws straight lines within a row and curves between rows', () => {
    expect(connectorPath({ from: { x: 1.5, y: 0.3 }, to: { x: 2.5, y: 0.3 }, kind: 'branch' })).toBe(
      'M 1.5 0.3 L 2.5 0.3',
    )
    expect(connectorPath({ from: { x: 0.5, y: 0.3 }, to: { x: 1.5, y: 1.3 }, kind: 'main' })).toMatch(
      /^M 0.5 0.3 C /,
    )
  })
})
