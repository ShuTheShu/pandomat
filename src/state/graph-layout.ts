// Automatic layout of the state diagram (owner feedback on 1.0.0-rc.1, ADR-039). Pure and
// deterministic, so the same program always looks the same.
//
// - `autoLayout`: layers from left to right by the shortest number of rules from the start state.
//   Every forward rule then spans at most one layer and never runs through a state in between;
//   "Stopp" stands right after its first predecessor instead of at the end of a fixed grid. More
//   than three layers continue below as a snake.
// - `placeMissing`: keeps the positions the learner chose and puts states without a position next
//   to a neighbour, on a free spot.
import { isAcceptor } from '../core/automaton'
import { STOP_STATE_ID } from '../core/limits'
import type { Automaton } from '../core/types'

export interface NodePosition {
  readonly x: number
  readonly y: number
}

/** Distance between layers (room for an edge label) and between states of one layer. */
export const LAYER_X = 480
export const ROW_Y = 300
/** Approximate node size in the diagram, used to keep new states off existing ones. */
export const NODE_WIDTH = 220
const NODE_HEIGHT = 110

function successors(automaton: Automaton, id: string): string[] {
  return automaton.transitions.filter((t) => t.from === id && t.to !== id).map((t) => t.to)
}

function predecessors(automaton: Automaton, id: string): string[] {
  return automaton.transitions.filter((t) => t.to === id && t.from !== id).map((t) => t.from)
}

/** Layer of every node: breadth-first from the start, then from states the start cannot reach. */
/** Nodes of the diagram: every state, and "Stopp" unless it is an acceptor (PD-012). */
function nodeIds(automaton: Automaton): string[] {
  const states = automaton.states.map((s) => s.id)
  return isAcceptor(automaton) ? states : [...states, STOP_STATE_ID]
}

function layers(automaton: Automaton): Map<string, number> {
  const ids = nodeIds(automaton)
  const layer = new Map<string, number>()
  const roots = [automaton.startStateId, ...automaton.states.map((s) => s.id)]
  let offset = 0
  for (const root of roots) {
    if (layer.has(root) || !ids.includes(root)) continue
    const queue = [root]
    layer.set(root, offset)
    for (let current = queue.shift(); current !== undefined; current = queue.shift()) {
      if (current === STOP_STATE_ID) continue
      for (const next of successors(automaton, current)) {
        if (layer.has(next)) continue
        layer.set(next, (layer.get(current) ?? 0) + 1)
        queue.push(next)
      }
    }
    offset = Math.max(...layer.values()) + 1
  }
  if (!layer.has(STOP_STATE_ID) && ids.includes(STOP_STATE_ID)) layer.set(STOP_STATE_ID, offset)
  return layer
}

/** Layers per band: longer programs continue in a snake below, so the diagram stays readable. */
export const LAYERS_PER_BAND = 3
/** Room between bands for self-loop labels above the states of the next band. */
const BAND_GAP = 140

/**
 * Wraps the layers into bands of `LAYERS_PER_BAND`, alternately left to right and right to left
 * (a snake), so a chain of single-action states turns down instead of growing very wide.
 */
function wrapIntoBands(
  layered: Record<string, NodePosition>,
  layer: ReadonlyMap<string, number>,
): Record<string, NodePosition> {
  const bands = new Map<number, string[]>()
  for (const [id, l] of layer) {
    const band = Math.floor(l / LAYERS_PER_BAND)
    bands.set(band, [...(bands.get(band) ?? []), id])
  }
  const result: Record<string, NodePosition> = {}
  let top = 0
  for (const band of [...bands.keys()].sort((a, b) => a - b)) {
    const ids = bands.get(band) ?? []
    const ys = ids.map((id) => layered[id]?.y ?? 0)
    const minY = Math.min(...ys)
    for (const id of ids) {
      const inBand = (layer.get(id) ?? 0) % LAYERS_PER_BAND
      const column = band % 2 === 0 ? inBand : LAYERS_PER_BAND - 1 - inBand
      result[id] = { x: column * LAYER_X, y: top + (layered[id]?.y ?? 0) - minY }
    }
    top += Math.max(...ys) - minY + ROW_Y + BAND_GAP
  }
  return result
}

/** Positions for every state and "Stopp", ignoring stored positions. */
export function autoLayout(automaton: Automaton): Record<string, NodePosition> {
  const layer = layers(automaton)
  const columns = new Map<number, string[]>()
  for (const [id, l] of layer) columns.set(l, [...(columns.get(l) ?? []), id])
  const order = [...columns.keys()].sort((a, b) => a - b)
  const result: Record<string, NodePosition> = {}
  for (const l of order) {
    const ids = columns.get(l) ?? []
    // Barycentre of the predecessors placed so far keeps related states at the same height;
    // "Stopp" goes to the bottom of its layer, ties keep the order of the states.
    const weight = (id: string): number => {
      const placed = predecessors(automaton, id)
        .map((p) => result[p])
        .filter((p): p is NodePosition => p !== undefined)
      return placed.length === 0 ? 0 : placed.reduce((sum, p) => sum + p.y, 0) / placed.length
    }
    const index = (id: string) => (id === STOP_STATE_ID ? Infinity : ids.indexOf(id))
    const sorted = [...ids].sort((a, b) => {
      if ((a === STOP_STATE_ID) !== (b === STOP_STATE_ID)) return a === STOP_STATE_ID ? 1 : -1
      return weight(a) - weight(b) || index(a) - index(b)
    })
    // Centre the layer on the barycentre of its states, so a single successor stays in line.
    const mean = sorted.reduce((sum, id) => sum + weight(id), 0) / sorted.length
    const top = l === order[0] ? 0 : Math.round(mean - ((sorted.length - 1) * ROW_Y) / 2)
    sorted.forEach((id, i) => {
      result[id] = { x: l * LAYER_X, y: top + i * ROW_Y }
    })
  }
  return order.length <= LAYERS_PER_BAND ? result : wrapIntoBands(result, layer)
}

function overlaps(a: NodePosition, b: NodePosition): boolean {
  return Math.abs(a.x - b.x) < NODE_WIDTH + 40 && Math.abs(a.y - b.y) < NODE_HEIGHT + 40
}

/**
 * Stored positions stay; nodes without one go next to a placed neighbour (right of a predecessor,
 * left of a successor) or right of the diagram, on the nearest free spot.
 */
export function placeMissing(
  automaton: Automaton,
  stored: Readonly<Record<string, NodePosition>>,
): Record<string, NodePosition> {
  const ids = nodeIds(automaton)
  const result: Record<string, NodePosition> = {}
  for (const id of ids) {
    const p = stored[id]
    if (p !== undefined) result[id] = p
  }
  for (const id of ids) {
    if (result[id] !== undefined) continue
    const placed = Object.values(result)
    const pred = predecessors(automaton, id).find((p) => result[p] !== undefined)
    const succ = successors(automaton, id).find((s) => result[s] !== undefined)
    const anchor =
      pred !== undefined
        ? { x: (result[pred]?.x ?? 0) + LAYER_X, y: result[pred]?.y ?? 0 }
        : succ !== undefined
          ? { x: (result[succ]?.x ?? 0) - LAYER_X, y: result[succ]?.y ?? 0 }
          : placed.length === 0
            ? { x: 0, y: 0 }
            : { x: Math.max(...placed.map((p) => p.x)) + LAYER_X, y: result[automaton.startStateId]?.y ?? 0 }
    // Nearest free spot: below and above the anchor first, then one layer further right.
    let spot = anchor
    search: for (let column = 0; column < 20; column++) {
      for (const step of [0, 1, -1, 2, -2, 3, -3]) {
        const candidate = { x: anchor.x + column * LAYER_X, y: anchor.y + step * ROW_Y }
        if (!placed.some((p) => overlaps(p, candidate))) {
          spot = candidate
          break search
        }
      }
    }
    result[id] = spot
  }
  return result
}
