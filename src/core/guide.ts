// Step-by-step guides of levels (PD-013, ADR-041): "Anleitung" levels lead click by click through
// building a program; the first levels after them offer the same kind of steps behind "Was muss ich
// jetzt tun?". A step is done when the learner's program (or run) shows it, so the guide follows
// what the learner really did and never stores progress of its own except confirmed info steps.
import { STOP_STATE_ID } from './limits'
import type { ActionId, Automaton, ConditionValue, SensorId, Transition } from './types'

/** The UI element a step points at. States and rules are addressed by their position. */
export type GuideTarget =
  | { readonly kind: 'addState' }
  | { readonly kind: 'stateName'; readonly state: number }
  | { readonly kind: 'sensor'; readonly state: number; readonly sensor: SensorId }
  | { readonly kind: 'addRule'; readonly state: number }
  | { readonly kind: 'condition'; readonly state: number; readonly rule: number; readonly sensor: SensorId }
  | { readonly kind: 'action'; readonly state: number; readonly rule: number }
  | { readonly kind: 'target'; readonly state: number; readonly rule: number }
  | { readonly kind: 'testWorld' }
  | { readonly kind: 'step' }
  | { readonly kind: 'none' }

/** When a step counts as done. `target: -1` means "Stopp". */
export type GuideCheck =
  | { readonly type: 'confirm' }
  | { readonly type: 'stateCount'; readonly min: number }
  | { readonly type: 'sensors'; readonly state: number; readonly sensors: readonly SensorId[] }
  | { readonly type: 'ruleCount'; readonly state: number; readonly min: number }
  | {
      readonly type: 'condition'
      readonly state: number
      readonly rule: number
      readonly sensor: SensorId
      readonly value: ConditionValue
    }
  | {
      readonly type: 'action'
      readonly state: number
      readonly rule: number
      readonly action: ActionId | null
    }
  | { readonly type: 'target'; readonly state: number; readonly rule: number; readonly to: number }
  | { readonly type: 'ran' }
  | { readonly type: 'passed' }

export interface GuideStep {
  /** Instruction; `{state0}`, `{state1}` … are replaced by the current names of the states. */
  readonly text: string
  readonly target: GuideTarget
  readonly done: GuideCheck
}

export interface LevelGuide {
  /** `tutorial`: always shown, step by step. `onRequest`: behind "Was muss ich jetzt tun?". */
  readonly mode: 'tutorial' | 'onRequest'
  readonly steps: readonly GuideStep[]
}

/** What the guide may know about runs of the current program. */
export interface GuideRunInfo {
  /** At least one step was executed with the current program. */
  readonly ran: boolean
  /** The selected test world passed with the current program. */
  readonly passed: boolean
}

function ruleOf(a: Automaton, state: number, rule: number): Transition | undefined {
  const s = a.states[state]
  return s === undefined ? undefined : a.transitions.filter((t) => t.from === s.id)[rule]
}

/** True when the program or run already shows this step. */
export function stepDone(check: GuideCheck, a: Automaton, run: GuideRunInfo, confirmed: boolean): boolean {
  switch (check.type) {
    case 'confirm':
      return confirmed
    case 'stateCount':
      return a.states.length >= check.min
    case 'sensors': {
      const selected = a.states[check.state]?.selectedSensors ?? []
      return selected.length === check.sensors.length && check.sensors.every((s) => selected.includes(s))
    }
    case 'ruleCount': {
      const s = a.states[check.state]
      return s !== undefined && a.transitions.filter((t) => t.from === s.id).length >= check.min
    }
    case 'condition':
      return (ruleOf(a, check.state, check.rule)?.conditions[check.sensor] ?? 'any') === check.value
    case 'action': {
      const t = ruleOf(a, check.state, check.rule)
      return t !== undefined && (t.actions[0] ?? null) === check.action && t.actions.length <= 1
    }
    case 'target': {
      const t = ruleOf(a, check.state, check.rule)
      const to = check.to < 0 ? STOP_STATE_ID : a.states[check.to]?.id
      return t !== undefined && to !== undefined && t.to === to
    }
    case 'ran':
      return run.ran
    case 'passed':
      return run.passed
  }
}

/**
 * The current step: the first one not done yet. Steps done earlier may become open again when the
 * learner changes the program; the guide then goes back to them. `steps.length` means finished.
 */
export function currentGuideStep(
  guide: LevelGuide,
  a: Automaton,
  run: GuideRunInfo,
  confirmed: ReadonlySet<number>,
): number {
  const index = guide.steps.findIndex((step, i) => !stepDone(step.done, a, run, confirmed.has(i)))
  return index < 0 ? guide.steps.length : index
}

/** Stable key of a target for `data-guide` attributes in the UI. */
export function guideTargetKey(target: GuideTarget): string {
  switch (target.kind) {
    case 'addState':
    case 'testWorld':
    case 'step':
    case 'none':
      return target.kind
    case 'stateName':
    case 'addRule':
      return `${target.kind}-${String(target.state)}`
    case 'sensor':
      return `sensor-${String(target.state)}-${target.sensor}`
    case 'condition':
      return `condition-${String(target.state)}-${String(target.rule)}-${target.sensor}`
    case 'action':
    case 'target':
      return `${target.kind}-${String(target.state)}-${String(target.rule)}`
  }
}

/** Replaces `{state0}`, `{state1}` … by the names of the states (or a fallback while missing). */
export function guideText(text: string, a: Automaton, missing: (index: number) => string): string {
  return text.replace(/\{state(\d+)\}/g, (_, n: string) => {
    const index = Number(n)
    return a.states[index]?.name ?? missing(index)
  })
}
