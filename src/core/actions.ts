// The five actions and atomic action sequences (game-semantics §4, §6; ADR-007).
// Worlds are immutable: a failed sequence simply keeps the original world (full rollback).
import type { DiagnosticParams } from './diagnostics'
import type { ActionId, Cell, World } from './types'
import { containsCell, neighbor, sameCell, turnLeft, turnRight } from './world'

export type ActionErrorCode =
  'BLOCKED_BY_ROCK' | 'CANNOT_PUSH_BONSAI' | 'NO_BLOSSOM_HERE' | 'BLOSSOM_ALREADY_PRESENT'

export interface ActionFailure {
  readonly code: ActionErrorCode
  readonly params: DiagnosticParams
}

export type ActionResult =
  { readonly ok: true; readonly world: World } | { readonly ok: false; readonly failure: ActionFailure }

export type ActionSequenceResult =
  | { readonly ok: true; readonly world: World }
  | {
      readonly ok: false
      readonly failure: ActionFailure
      readonly actionIndex: number
      /** The world after the actions before the failing one: where the panda got stuck (display only). */
      readonly stuck: World
    }

const fail = (code: ActionErrorCode, params: DiagnosticParams): ActionResult => ({
  ok: false,
  failure: { code, params },
})

function move(world: World): ActionResult {
  const { panda } = world
  const target = neighbor(world, panda, panda.direction)
  if (containsCell(world.rocks, target)) {
    return fail('BLOCKED_BY_ROCK', { x: target.x, y: target.y, direction: panda.direction })
  }
  let bonsais = world.bonsais
  if (containsCell(bonsais, target)) {
    const behind = neighbor(world, target, panda.direction)
    const blockedBy = containsCell(world.rocks, behind)
      ? 'rock'
      : containsCell(bonsais, behind)
        ? 'bonsai'
        : sameCell(behind, panda)
          ? 'panda'
          : undefined
    if (blockedBy !== undefined) {
      return fail('CANNOT_PUSH_BONSAI', { x: behind.x, y: behind.y, blockedBy })
    }
    // Blossoms are an independent layer: pushing never moves or removes them (game-semantics §4.5).
    bonsais = bonsais.map((b): Cell => (sameCell(b, target) ? behind : b))
  }
  return { ok: true, world: { ...world, bonsais, panda: { ...panda, x: target.x, y: target.y } } }
}

export function applyAction(world: World, action: ActionId): ActionResult {
  const { panda } = world
  switch (action) {
    case 'move':
      return move(world)
    case 'turnLeft':
      return { ok: true, world: { ...world, panda: { ...panda, direction: turnLeft(panda.direction) } } }
    case 'turnRight':
      return { ok: true, world: { ...world, panda: { ...panda, direction: turnRight(panda.direction) } } }
    case 'pickBlossom':
      if (!containsCell(world.blossoms, panda)) return fail('NO_BLOSSOM_HERE', { x: panda.x, y: panda.y })
      return { ok: true, world: { ...world, blossoms: world.blossoms.filter((b) => !sameCell(b, panda)) } }
    case 'placeBlossom':
      // No inventory: placing never consumes anything (ADR-006).
      if (containsCell(world.blossoms, panda))
        return fail('BLOSSOM_ALREADY_PRESENT', { x: panda.x, y: panda.y })
      return { ok: true, world: { ...world, blossoms: [...world.blossoms, { x: panda.x, y: panda.y }] } }
  }
}

/** Applies actions in order; on the first failure the whole sequence is discarded. */
export function applyActions(world: World, actions: readonly ActionId[]): ActionSequenceResult {
  let current = world
  for (const [actionIndex, action] of actions.entries()) {
    const result = applyAction(current, action)
    if (!result.ok) return { ok: false, failure: result.failure, actionIndex, stuck: current }
    current = result.world
  }
  return { ok: true, world: current }
}
