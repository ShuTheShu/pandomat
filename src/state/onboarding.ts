// Guided introduction in the first level (PD-009): direct control -> first rule with a sensor ->
// run and single step. Skippable and restartable; "seen" is stored locally.
import { createStore } from 'zustand/vanilla'
import type { Automaton } from '../core/types'
import { readFlag, writeFlag } from '../platform/preferences'

export const ONBOARDING_FLAG = 'onboarding-seen'
export const ONBOARDING_STEPS = ['direct', 'rule', 'run'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export interface OnboardingProgressInput {
  readonly practiceActions: number
  readonly automaton: Automaton
  readonly stepsExecuted: number
}

/** Which steps are done, derived from what the learner actually did. */
export function completedSteps(input: OnboardingProgressInput): Record<OnboardingStep, boolean> {
  const ruleWithSensor = input.automaton.transitions.some((t) =>
    input.automaton.states.some((s) => s.id === t.from && s.selectedSensors.length > 0),
  )
  return { direct: input.practiceActions > 0, rule: ruleWithSensor, run: input.stepsExecuted > 0 }
}

export interface OnboardingStore {
  readonly active: boolean
  start(): void
  finish(): void
}

export function createOnboardingStore() {
  return createStore<OnboardingStore>()((set) => ({
    active: !readFlag(ONBOARDING_FLAG),
    start: () => {
      set({ active: true })
    },
    finish: () => {
      writeFlag(ONBOARDING_FLAG, true)
      set({ active: false })
    },
  }))
}
