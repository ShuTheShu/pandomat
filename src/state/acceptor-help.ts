// "Mehr Hilfe anzeigen" for acceptors (PD-012, concept §3.5): a setting of the profile (ADR-081) that
// only adds scaffolding to the view (forward step, end-of-word rules, silent "no"), never changes a
// result and never goes below the help stage of the level.
import { createStore } from 'zustand/vanilla'
import { acceptorRules, type AcceptorContext } from '../core/acceptor'
import { readFlag, writeFlag } from '../platform/preferences'

export const MORE_HELP_FLAG = 'acceptor-more-help'
/** „Kurz“ as the standard view of the rules (PD-073); unset means „Ausführlich“. */
export const SHORT_RULES_FLAG = 'acceptor-short-rules'

/**
 * How the table writes the rules of an acceptor (PD-073): `long` like the table of every other
 * program (one row per rule with „Zeichen“, „Aktion“ and „Folgezustand“), `short` one card per state
 * with only the next state per symbol. Display only, like „Mehr Hilfe anzeigen“.
 */
export type RulesLayout = 'long' | 'short'

export interface AcceptorHelpStore {
  readonly moreHelp: boolean
  /** The standard view of the rules, a setting of the profile („Einstellungen“). */
  readonly standardLayout: RulesLayout
  /** The view shown now: the standard until the learner switches above the table. */
  readonly layout: RulesLayout
  setMoreHelp(value: boolean): void
  /** Switches the view above the table; the standard stays. */
  showLayout(layout: RulesLayout): void
  /** Makes a view the standard (settings, or „Als Standard verwenden“) and shows it. */
  setStandardLayout(layout: RulesLayout): void
}

export function createAcceptorHelpStore() {
  const standard: RulesLayout = readFlag(SHORT_RULES_FLAG) ? 'short' : 'long'
  return createStore<AcceptorHelpStore>()((set) => ({
    moreHelp: readFlag(MORE_HELP_FLAG),
    standardLayout: standard,
    layout: standard,
    setMoreHelp: (value) => {
      writeFlag(MORE_HELP_FLAG, value)
      set({ moreHelp: value })
    },
    showLayout: (layout) => {
      set({ layout })
    },
    setStandardLayout: (layout) => {
      writeFlag(SHORT_RULES_FLAG, layout === 'short')
      set({ standardLayout: layout, layout })
    },
  }))
}

/** What the program view shows for an acceptor: the stage's scaffolding plus any extra help. */
export interface AcceptorView {
  /** "vorwärts" at every rule. */
  readonly showReadMove: boolean
  /** „Ausführlich“ names the sensors „Auf Bambus“/„Bambus?“ and „Felsen vorne“ (PD-075). */
  readonly showSensors: boolean
  /** End of word as a rule per state ("Ende: Ja / Nein / ?") instead of the double circle. */
  readonly endAsRule: boolean
  /** Missing rules shown as "→ Nein" (help stage 4 only). */
  readonly showSilentNo: boolean
  /** Missing rules are allowed and mean "no" (help stage 4). */
  readonly silentNo: boolean
  /** Open end of word ("?") is possible: help stages 1-2. */
  readonly endOpenAllowed: boolean
}

export function acceptorView(context: AcceptorContext, moreHelp: boolean): AcceptorView {
  const rules = acceptorRules(context.stage)
  return {
    showReadMove: rules.showReadMove || moreHelp,
    showSensors: rules.sensorRules || moreHelp,
    endAsRule: rules.endOfWord === 'decide' || moreHelp,
    showSilentNo: rules.missingRule === 'reject' && moreHelp,
    silentNo: rules.missingRule === 'reject',
    endOpenAllowed: rules.endOfWord === 'decide',
  }
}
