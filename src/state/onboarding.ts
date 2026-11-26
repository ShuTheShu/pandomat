// Introduction in the first program level (PD-009, ADR-043): while it is active, the help "Was muss
// ich jetzt tun?" of that level opens by itself and explains how it works. It ends when the learner
// closes the help or completes the level. Restartable; "seen" is stored per profile.
import { createStore } from 'zustand/vanilla'
import { readFlag, writeFlag } from '../platform/preferences'

export const ONBOARDING_FLAG = 'onboarding-seen'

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
