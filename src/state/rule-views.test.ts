// The views of acceptor rules (PD-076, ADR-133): chosen above the table, hidden with „⋯“, „neu“ until
// tried; display only, while the level rule alone decides what a rule means.
import { afterEach, describe, expect, it } from 'vitest'
import { readText, setPreferenceScope, writeFlag, writeText } from '../platform/preferences'
import {
  acceptorView,
  createRuleViewsStore,
  HIDDEN_PREF,
  LATER_PREF,
  LEGACY_SHORT_FLAG,
  readRuleViews,
  RULE_VIEWS,
  shownViews,
  TRIED_PREF,
  VIEW_PREF,
  type RuleViewsState,
} from './rule-views'

const fresh: RuleViewsState = { chosen: undefined, hidden: [], tried: [], later: [] }

afterEach(() => {
  localStorage.clear()
  setPreferenceScope('')
})

describe('readRuleViews', () => {
  it('starts with nothing chosen, hidden, tried or postponed', () => {
    expect(readRuleViews()).toEqual(fresh)
  })

  it('reads the stored lists, ignoring unknown and repeated views', () => {
    writeText(VIEW_PREF, 'symbols')
    writeText(HIDDEN_PREF, 'short,bogus,short')
    writeText(TRIED_PREF, 'symbols')
    writeText(LATER_PREF, 'short')
    expect(readRuleViews()).toEqual({
      chosen: 'symbols',
      hidden: ['short'],
      tried: ['symbols'],
      later: ['short'],
    })
    writeText(VIEW_PREF, 'long')
    expect(readRuleViews().chosen).toBeUndefined()
  })

  it('keeps „Kurz“ for a learner who made it the standard before (PD-073)', () => {
    writeFlag(LEGACY_SHORT_FLAG, true)
    expect(readRuleViews()).toMatchObject({ chosen: 'short', tried: ['short'] })
    // A view chosen since wins over the old standard.
    writeText(VIEW_PREF, 'sensors')
    writeText(TRIED_PREF, 'short')
    expect(readRuleViews()).toMatchObject({ chosen: 'sensors', tried: ['short'] })
  })
})

describe('createRuleViewsStore', () => {
  it('choosing a view remembers it and marks it as tried, once', () => {
    const store = createRuleViewsStore(fresh)
    store.getState().choose('short')
    store.getState().choose('symbols')
    store.getState().choose('short')
    expect(store.getState()).toMatchObject({ chosen: 'short', tried: ['short', 'symbols'] })
    expect(readText(VIEW_PREF)).toBe('short')
    // Stored in the order of the switch.
    expect(readText(TRIED_PREF)).toBe('symbols,short')
    expect(createRuleViewsStore().getState().chosen).toBe('short')
  })

  it('hides views but never the last visible one, and shows them again', () => {
    const store = createRuleViewsStore(fresh)
    store.getState().hide('sensors')
    store.getState().hide('sensors')
    store.getState().hide('short')
    expect(store.getState().hidden).toEqual(['sensors', 'short'])
    store.getState().hide('symbols')
    expect(store.getState().hidden).toEqual(['sensors', 'short'])
    expect(readText(HIDDEN_PREF)).toBe('sensors,short')
    store.getState().unhide('sensors')
    expect(store.getState().hidden).toEqual(['short'])
    expect(readText(HIDDEN_PREF)).toBe('short')
  })

  it('„Später“ postpones an invitation once', () => {
    const store = createRuleViewsStore(fresh)
    store.getState().postpone('symbols')
    store.getState().postpone('symbols')
    expect(store.getState().later).toEqual(['symbols'])
    expect(readText(LATER_PREF)).toBe('symbols')
  })
})

describe('shownViews', () => {
  it('L35 offers only „Mit Sensoren“: no switch, nothing new', () => {
    expect(shownViews(fresh, ['sensors'])).toEqual({
      views: ['sensors'],
      current: 'sensors',
      fresh: [],
      invitation: undefined,
    })
  })

  it('a new view is „neu“ and invited, but never chosen by force', () => {
    expect(shownViews(fresh, ['sensors', 'symbols'])).toEqual({
      views: ['sensors', 'symbols'],
      current: 'sensors',
      fresh: ['symbols'],
      invitation: 'symbols',
    })
    // One invitation at a time, in the order of the switch.
    expect(shownViews(fresh, RULE_VIEWS)).toMatchObject({
      fresh: ['symbols', 'short'],
      invitation: 'symbols',
    })
  })

  it('„Später“ keeps the badge but ends the invitation; trying ends both', () => {
    expect(shownViews({ ...fresh, later: ['symbols'] }, RULE_VIEWS)).toMatchObject({
      fresh: ['symbols', 'short'],
      invitation: 'short',
    })
    expect(shownViews({ ...fresh, tried: ['symbols', 'short'] }, RULE_VIEWS)).toMatchObject({
      fresh: [],
      invitation: undefined,
    })
  })

  it('shows the chosen view where the level offers it, else the first view', () => {
    const state = { ...fresh, chosen: 'short' as const, tried: ['short' as const] }
    expect(shownViews(state, RULE_VIEWS).current).toBe('short')
    expect(shownViews(state, ['sensors', 'symbols']).current).toBe('sensors')
    // The current view is never „neu“, even if not tried yet.
    expect(shownViews({ ...fresh, chosen: 'symbols' }, RULE_VIEWS).fresh).toEqual(['short'])
  })

  it('hidden views drop out; with one view left there is no switch', () => {
    const state = { ...fresh, chosen: 'short' as const, hidden: ['short' as const] }
    expect(shownViews(state, RULE_VIEWS)).toMatchObject({ views: ['sensors', 'symbols'], current: 'sensors' })
    expect(shownViews({ ...fresh, hidden: ['sensors'] }, ['sensors', 'symbols'])).toEqual({
      views: ['symbols'],
      current: 'symbols',
      fresh: [],
      invitation: undefined,
    })
  })

  it('a level whose views are all hidden still shows its newest one', () => {
    expect(shownViews({ ...fresh, hidden: ['sensors'] }, ['sensors']).views).toEqual(['sensors'])
    expect(shownViews({ ...fresh, hidden: ['sensors', 'symbols'] }, ['sensors', 'symbols']).current).toBe(
      'symbols',
    )
  })
})

describe('acceptorView', () => {
  const context = (trap: 'required' | 'optional') => ({ alphabet: ['none', 'pink'] as const, trap })

  it('„Mit Falle“ allows open rules and ends, and offers no „Nein“', () => {
    expect(acceptorView(context('required'), 'sensors')).toEqual({
      layout: 'sensors',
      showSensors: true,
      noOption: false,
      openAllowed: true,
    })
  })

  it('„Ohne Falle“ offers „Nein“ and leaves nothing open, in every view', () => {
    for (const layout of RULE_VIEWS)
      expect(acceptorView(context('optional'), layout)).toEqual({
        layout,
        showSensors: layout === 'sensors',
        noOption: true,
        openAllowed: false,
      })
  })
})
