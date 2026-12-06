// Step-by-step guides of levels (PD-013, ADR-041): "Anleitung" levels lead click by click through
// building a program; the first levels after them offer the same kind of steps behind "Was muss ich
// jetzt tun?". A step is done when the learner's program (or run) shows it, so the guide follows
// what the learner really did and never stores progress of its own except confirmed info steps.
import { transitionMatches } from './automaton'
import type { RuleRead } from './automaton-commands'
import { STOP_STATE_ID } from './limits'
import { isJump } from './nfa'
import type { ActionId, Automaton, ConditionValue, SensorId, Transition, WordSymbol } from './types'

/** The UI element a step points at. States and rules are addressed by their position. */
export type GuideTarget =
  | { readonly kind: 'addState' }
  | { readonly kind: 'stateName'; readonly state: number }
  | { readonly kind: 'sensor'; readonly state: number; readonly sensor: SensorId }
  | { readonly kind: 'addRule'; readonly state: number }
  | { readonly kind: 'condition'; readonly state: number; readonly rule: number; readonly sensor: SensorId }
  /** The action at `index` of the rule (default 0); the index after the last one adds an action. */
  | { readonly kind: 'action'; readonly state: number; readonly rule: number; readonly index?: number }
  | { readonly kind: 'target'; readonly state: number; readonly rule: number }
  | { readonly kind: 'testWorld' }
  | { readonly kind: 'step' }
  /** The button „Lauf-Tabelle“ of a nondeterministic acceptor (PD-079). */
  | { readonly kind: 'runTable' }
  /** The next state of an acceptor state for one symbol (PD-079, the conversions). */
  | { readonly kind: 'symbolTarget'; readonly state: number; readonly symbol: WordSymbol }
  /** „Wortende“ of an acceptor state: Ja or Nein. */
  | { readonly kind: 'endOfWord'; readonly state: number }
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
      /** Position in the rule's action sequence (default 0). */
      readonly index?: number
      /** `null`: no action at this position (and none after it). */
      readonly action: ActionId | null
    }
  | { readonly type: 'target'; readonly state: number; readonly rule: number; readonly to: number }
  /** The state is named so (spaces and case do not count): „A+B“ in the conversions (PD-079). */
  | { readonly type: 'stateName'; readonly state: number; readonly name: string }
  /** The acceptor state goes to state `to` on `symbol`. */
  | {
      readonly type: 'symbolTarget'
      readonly state: number
      readonly symbol: WordSymbol
      readonly to: number
    }
  /** The acceptor state says Ja (`true`) or Nein (`false`) at the end of the word. */
  | { readonly type: 'accepting'; readonly state: number; readonly value: boolean }
  /**
   * The acceptor state has a rule that reads `read` – or a jump without reading – to state `to`,
   * among its other rules (PD-079: a second rule for a symbol, a jump).
   */
  | { readonly type: 'rule'; readonly state: number; readonly read: RuleRead; readonly to: number }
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

/** Where the run under the world stands: no run, before the first step, animated, halted, ended. */
export type GuideRunPhase = 'none' | 'ready' | 'running' | 'paused' | 'ended'

/** What the guide may know about runs of the current program. */
export interface GuideRunInfo {
  /** At least one step was executed with the current program. */
  readonly ran: boolean
  /** The selected test world passed with the current program. */
  readonly passed: boolean
  /** Run of the current program on the selected world; a run of an older program counts as `none`. */
  readonly phase?: GuideRunPhase
  /** The selected test world did not pass with the current program. */
  readonly failed?: boolean
  /** The level counts as completed. */
  readonly levelDone?: boolean
}

/**
 * Help while testing (ADR-043). Steps of a level only say "test"; what to click then depends on
 * the run: watch a running test, resume a paused one, debug a failed one step by step, finally
 * look at another world that does not pass yet (the others are checked by themselves, PD-051).
 */
export type RunHint = 'watch' | 'resume' | 'debug' | 'step' | 'otherWorld'

/** The element a run hint points at (`watch` at the world, the others at their button). */
export const RUN_HINT_TARGETS = {
  watch: 'world',
  resume: 'resume',
  debug: 'debug',
  step: 'step',
  otherWorld: 'otherWorld',
} as const satisfies Record<RunHint, string>

function isRunStep(step: GuideStep): boolean {
  return (
    step.target.kind === 'testWorld' ||
    step.target.kind === 'step' ||
    step.done.type === 'ran' ||
    step.done.type === 'passed'
  )
}

/**
 * The run hint replacing the current step, if any. Building steps stay as they are: a test started
 * too early does not hide what is still missing in the program.
 */
export function runHint(guide: LevelGuide, index: number, run: GuideRunInfo): RunHint | undefined {
  const step = guide.steps[index]
  if (step !== undefined && !isRunStep(step)) return undefined
  const phase = run.phase ?? 'none'
  if (phase === 'running') return 'watch'
  // The banner of a failed run offers "… debuggen"; that resets the run, then step through it.
  if (run.failed === true) return phase === 'ended' ? 'debug' : 'step'
  if (phase === 'paused') return 'resume'
  if (step === undefined && run.passed && run.levelDone !== true) return 'otherWorld'
  return undefined
}

/** The rule of an acceptor state for one symbol (never a jump). */
export function symbolRuleOf(a: Automaton, state: number, symbol: WordSymbol): Transition | undefined {
  const s = a.states[state]
  return s === undefined
    ? undefined
    : a.transitions.find((t) => t.from === s.id && !isJump(t) && t.conditions.blossomKind === symbol)
}

/** Whether a rule reads `read`; a jump reads nothing. */
function reads(t: Transition, read: RuleRead): boolean {
  if (read === 'jump') return isJump(t)
  return !isJump(t) && transitionMatches(t, ['blossomKind'], { blossomKind: read })
}

/** Names compare without spaces and case: „a + b“ is „A+B“. */
export const sameName = (a: string, b: string): boolean =>
  a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase()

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
      const index = check.index ?? 0
      if (t === undefined) return false
      return check.action === null ? t.actions.length <= index : t.actions[index] === check.action
    }
    case 'target': {
      const t = ruleOf(a, check.state, check.rule)
      const to = check.to < 0 ? STOP_STATE_ID : a.states[check.to]?.id
      return t !== undefined && to !== undefined && t.to === to
    }
    case 'stateName': {
      const s = a.states[check.state]
      return s !== undefined && sameName(s.name, check.name)
    }
    case 'symbolTarget': {
      const to = a.states[check.to]?.id
      return to !== undefined && symbolRuleOf(a, check.state, check.symbol)?.to === to
    }
    case 'accepting':
      return a.states[check.state]?.accepting === check.value
    case 'rule': {
      const from = a.states[check.state]?.id
      const to = a.states[check.to]?.id
      return (
        to !== undefined && a.transitions.some((t) => t.from === from && t.to === to && reads(t, check.read))
      )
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
    case 'runTable':
      return 'run-table'
    case 'symbolTarget':
      return `symbolTarget-${String(target.state)}-${target.symbol}`
    case 'endOfWord':
      return `endOfWord-${String(target.state)}`
    case 'stateName':
    case 'addRule':
      return `${target.kind}-${String(target.state)}`
    case 'sensor':
      return `sensor-${String(target.state)}-${target.sensor}`
    case 'condition':
      return `condition-${String(target.state)}-${String(target.rule)}-${target.sensor}`
    case 'action':
      return `action-${String(target.state)}-${String(target.rule)}-${String(target.index ?? 0)}`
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
