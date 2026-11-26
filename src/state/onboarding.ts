// Guided introduction in the first program level (PD-009, ADR-035): first rule -> run and single
// step. Direct control is learnt before, in the direct-control levels of chapter 1. Skippable and
// restartable; "seen" is stored locally.
import { createStore } from 'zustand/vanilla'
import type { Automaton } from '../core/types'
import { readFlag, writeFlag } from '../platform/preferences'

export const ONBOARDING_FLAG = 'onboarding-seen'
export const ONBOARDING_STEPS = ['rule', 'run'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export interface OnboardingProgressInput {
  readonly automaton: Automaton
  readonly stepsExecuted: number
}

/** Which steps are done, derived from what the learner actually did. */
export function completedSteps(input: OnboardingProgressInput): Record<OnboardingStep, boolean> {
  return { rule: input.automaton.transitions.length > 0, run: input.stepsExecuted > 0 }
}

export interface OnboardingStore {
  readonly active: boolean
  start(): void
  finish(): void
  /** "Lernpfad zurücksetzen": the introduction counts as not seen again. */
  reset(): void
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
    reset: () => {
      writeFlag(ONBOARDING_FLAG, false)
      set({ active: true })
    },
  }))
}
