// The introduction and the program helps open by themselves only until they were seen (PD-009,
// ADR-043, ADR-044); "seen" is stored per profile and can be forgotten again.
import { afterEach, describe, expect, it } from 'vitest'
import { createOnboardingStore, ONBOARDING_FLAG } from './onboarding'
import {
  markProgramHelpSeen,
  programHelpSeen,
  PROGRAM_HELP_FLAGS,
  resetProgramHelpSeen,
} from './program-help'

afterEach(() => {
  localStorage.clear()
})

describe('onboarding (PD-009)', () => {
  it('„Lernpfad zurücksetzen“ makes a finished introduction active again and forgets that it was seen', () => {
    const store = createOnboardingStore()
    store.getState().finish()
    expect(createOnboardingStore().getState().active).toBe(false)
    store.getState().reset()
    expect(store.getState().active).toBe(true)
    expect(localStorage.getItem(`pandomat:${ONBOARDING_FLAG}`)).toBe('false')
    expect(createOnboardingStore().getState().active).toBe(true)
  })
})

describe('program helps (ADR-044)', () => {
  it('are remembered as seen per kind and shown again after a reset', () => {
    markProgramHelpSeen('program')
    markProgramHelpSeen('program')
    expect(programHelpSeen('program')).toBe(true)
    expect(programHelpSeen('acceptor')).toBe(false)
    resetProgramHelpSeen()
    expect(programHelpSeen('program')).toBe(false)
    expect(localStorage.getItem(`pandomat:${PROGRAM_HELP_FLAGS.acceptor}`)).toBe('false')
  })
})
