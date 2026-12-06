// The views of acceptor rules (PD-076, ADR-133): „Mit Sensoren“, „Mit Zeichen“ and „Kurz“ write the
// same rules of the same model. A view is display only: it never changes a run, a hash or a result.
// The learner switches above the table; the choice, hidden views, tried views and dismissed
// invitations belong to the profile. What a rule *means* is the level rule (`acceptorRules`).
import { createStore } from 'zustand/vanilla'
import { acceptorRules, type AcceptorContext } from '../core/acceptor'
import { readFlag, readText, writeText } from '../platform/preferences'

/** In the order of the switch and of the learning path: L35, L34, L36 (PD-076). */
export const RULE_VIEWS = ['sensors', 'symbols', 'short'] as const
export type RuleView = (typeof RULE_VIEWS)[number]

export const VIEW_PREF = 'acceptor-view'
export const HIDDEN_PREF = 'acceptor-views-hidden'
export const TRIED_PREF = 'acceptor-views-tried'
export const LATER_PREF = 'acceptor-views-later'
/** „Kurz“ as the standard of PD-073; read once, so a learner who chose it keeps it. */
export const LEGACY_SHORT_FLAG = 'acceptor-short-rules'

/** „Mit Sensoren“ is where every learner starts, so it is never „neu“. */
const START_VIEW: RuleView = 'sensors'

const isView = (v: string): v is RuleView => (RULE_VIEWS as readonly string[]).includes(v)
const readViews = (name: string): RuleView[] =>
  (readText(name) ?? '')
    .split(',')
    .filter(isView)
    .filter((v, i, all) => all.indexOf(v) === i)
const writeViews = (name: string, views: readonly RuleView[]): void => {
  writeText(name, RULE_VIEWS.filter((v) => views.includes(v)).join(','))
}

export interface RuleViewsState {
  /** The view last chosen above the table; undefined: the first view the level shows. */
  readonly chosen: RuleView | undefined
  /** Hidden with „⋯“; they come back only in the settings. Never all three. */
  readonly hidden: readonly RuleView[]
  /** Views the learner has chosen at least once: no „neu“, no invitation. */
  readonly tried: readonly RuleView[]
  /** Invitations dismissed with „Später“; the badge „neu“ stays until the first try. */
  readonly later: readonly RuleView[]
}

export interface RuleViewsStore extends RuleViewsState {
  choose(view: RuleView): void
  /** Hides a view; refused when it is the last visible one. */
  hide(view: RuleView): void
  /** Settings: shows a hidden view again. */
  unhide(view: RuleView): void
  /** „Später“ on the invitation to try a view. */
  postpone(view: RuleView): void
}

export function readRuleViews(): RuleViewsState {
  const legacyShort = readFlag(LEGACY_SHORT_FLAG)
  const stored = readText(VIEW_PREF)
  const chosen = stored !== undefined && isView(stored) ? stored : legacyShort ? 'short' : undefined
  const tried = readViews(TRIED_PREF)
  return {
    chosen,
    hidden: readViews(HIDDEN_PREF),
    tried: legacyShort && !tried.includes('short') ? [...tried, 'short'] : tried,
    later: readViews(LATER_PREF),
  }
}

export function createRuleViewsStore(initial: RuleViewsState = readRuleViews()) {
  return createStore<RuleViewsStore>()((set, get) => ({
    ...initial,
    choose: (view) => {
      const tried = get().tried.includes(view) ? get().tried : [...get().tried, view]
      writeText(VIEW_PREF, view)
      writeViews(TRIED_PREF, tried)
      set({ chosen: view, tried })
    },
    hide: (view) => {
      const hidden = get().hidden
      if (hidden.includes(view) || RULE_VIEWS.every((v) => v === view || hidden.includes(v))) return
      const next = [...hidden, view]
      writeViews(HIDDEN_PREF, next)
      set({ hidden: next })
    },
    unhide: (view) => {
      const next = get().hidden.filter((v) => v !== view)
      writeViews(HIDDEN_PREF, next)
      set({ hidden: next })
    },
    postpone: (view) => {
      if (get().later.includes(view)) return
      const next = [...get().later, view]
      writeViews(LATER_PREF, next)
      set({ later: next })
    },
  }))
}

/** What the switch above the table shows in a level that offers `available` (path order). */
export interface ShownViews {
  /** The buttons of the switch; with fewer than two there is no switch at all. */
  readonly views: readonly RuleView[]
  readonly current: RuleView
  /** Views with the badge „neu“: shown, not tried yet and not the current one. */
  readonly fresh: readonly RuleView[]
  /** The view the panda invites to try; undefined without a switch or after „Später“. */
  readonly invitation: RuleView | undefined
}

/**
 * The views of a level for this learner. Hidden views drop out; if the level offers only hidden
 * views (L35 offers only „Mit Sensoren“), it shows its newest one, since a level always shows its
 * rules. A view the level does not offer is never current.
 */
export function shownViews(state: RuleViewsState, available: readonly RuleView[]): ShownViews {
  const offered = RULE_VIEWS.filter((v) => available.includes(v))
  const visible = offered.filter((v) => !state.hidden.includes(v))
  const views = visible.length > 0 ? visible : offered.slice(-1)
  const first = views[0] ?? START_VIEW
  const current = state.chosen !== undefined && views.includes(state.chosen) ? state.chosen : first
  const fresh =
    views.length < 2 ? [] : views.filter((v) => v !== current && v !== START_VIEW && !state.tried.includes(v))
  return { views, current, fresh, invitation: fresh.find((v) => !state.later.includes(v)) }
}

/** What the program view shows for an acceptor: the view's way of writing and the level rule. */
export interface AcceptorView {
  readonly layout: RuleView
  /** „Mit Sensoren“: the sensors „Auf Bambus“/„Bambus?“ and „Felsen vorne“ and the locked „Vorwärts“. */
  readonly showSensors: boolean
  /** „Ohne Falle“: „✕ Nein (sofort)“ is a next state, and a rule without a target says it. */
  readonly noOption: boolean
  /** „Mit Falle“: a rule or an end of word can still be open („– fehlt noch“, „? noch offen“). */
  readonly openAllowed: boolean
}

export function acceptorView(context: AcceptorContext, layout: RuleView): AcceptorView {
  const rules = acceptorRules(context.trap)
  return {
    layout,
    showSensors: layout === 'sensors',
    noOption: rules.missingRule === 'reject',
    openAllowed: rules.endOfWord === 'decide',
  }
}
