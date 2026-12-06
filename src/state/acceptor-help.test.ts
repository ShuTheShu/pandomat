// „Mehr Hilfe anzeigen“ for acceptors (PD-012, concept §3.5): extra scaffolding in the view only,
// never below the help stage of the level and never a different result.
import { afterEach, describe, expect, it } from 'vitest'
import { setPreferenceScope } from '../platform/preferences'
import { acceptorView, createAcceptorHelpStore, MORE_HELP_FLAG, SHORT_RULES_FLAG } from './acceptor-help'

const view = (stage: 'explicit' | 'readsForward' | 'acceptingStates' | 'classic', moreHelp: boolean) =>
  acceptorView({ alphabet: ['none', 'pink'], stage }, moreHelp)

afterEach(() => {
  localStorage.clear()
  setPreferenceScope('')
})

describe('acceptorView', () => {
  it('help stage 1 shows every rule explicitly, with or without more help', () => {
    const shown = {
      showReadMove: true,
      showSensors: true,
      endAsRule: true,
      showSilentNo: false,
      silentNo: false,
      endOpenAllowed: true,
    }
    expect(view('explicit', false)).toEqual(shown)
    expect(view('explicit', true)).toEqual(shown)
  })

  it('help stage 2 hides „vorwärts“ unless more help is asked for', () => {
    expect(view('readsForward', false)).toMatchObject({
      showReadMove: false,
      endAsRule: true,
      endOpenAllowed: true,
    })
    expect(view('readsForward', true).showReadMove).toBe(true)
  })

  it('„Ausführlich“ names the sensors only in help stage 1, or with more help (PD-075)', () => {
    expect(view('readsForward', false).showSensors).toBe(false)
    expect(view('acceptingStates', false).showSensors).toBe(false)
    expect(view('readsForward', true).showSensors).toBe(true)
  })

  it('help stage 3 shows the end of the word as a rule only with more help, but never allows „?“', () => {
    expect(view('acceptingStates', false)).toMatchObject({ endAsRule: false, endOpenAllowed: false })
    expect(view('acceptingStates', true)).toMatchObject({ endAsRule: true, endOpenAllowed: false })
  })

  it('help stage 4 shows the silent „Nein“ only with more help; missing rules mean „Nein“ either way', () => {
    expect(view('classic', false)).toEqual({
      showReadMove: false,
      showSensors: false,
      endAsRule: false,
      showSilentNo: false,
      silentNo: true,
      endOpenAllowed: false,
    })
    expect(view('classic', true)).toEqual({
      showReadMove: true,
      showSensors: true,
      endAsRule: true,
      showSilentNo: true,
      silentNo: true,
      endOpenAllowed: false,
    })
  })
})

describe('the setting „Mehr Hilfe anzeigen“', () => {
  it('is off by default and remembered for the active profile (ADR-042)', () => {
    expect(createAcceptorHelpStore().getState().moreHelp).toBe(false)
    setPreferenceScope('profile-lena:')
    createAcceptorHelpStore().getState().setMoreHelp(true)
    expect(localStorage.getItem(`pandomat:profile-lena:${MORE_HELP_FLAG}`)).toBe('true')
    expect(createAcceptorHelpStore().getState().moreHelp).toBe(true)
    setPreferenceScope('')
    expect(createAcceptorHelpStore().getState().moreHelp).toBe(false)
  })
})

describe('„Ausführlich“ and „Kurz“ (PD-073)', () => {
  it('writes the rules out in full by default', () => {
    const store = createAcceptorHelpStore()
    expect(store.getState()).toMatchObject({ standardLayout: 'long', layout: 'long' })
  })

  it('switching above the table changes the view, not the standard', () => {
    const store = createAcceptorHelpStore()
    store.getState().showLayout('short')
    expect(store.getState()).toMatchObject({ standardLayout: 'long', layout: 'short' })
    expect(localStorage.getItem(`pandomat:${SHORT_RULES_FLAG}`)).toBeNull()
    // A new page or profile load starts with the standard again.
    expect(createAcceptorHelpStore().getState().layout).toBe('long')
  })

  it('„Als Standard verwenden“ and the settings keep the standard for the profile', () => {
    const store = createAcceptorHelpStore()
    store.getState().setStandardLayout('short')
    expect(store.getState()).toMatchObject({ standardLayout: 'short', layout: 'short' })
    expect(createAcceptorHelpStore().getState()).toMatchObject({ standardLayout: 'short', layout: 'short' })
    store.getState().setStandardLayout('long')
    expect(createAcceptorHelpStore().getState().standardLayout).toBe('long')
  })
})
