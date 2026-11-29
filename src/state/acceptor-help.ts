// "Mehr Hilfe anzeigen" for acceptors (PD-012, concept §3.5): a setting of the profile (ADR-081) that
// only adds scaffolding to the view (forward step, end-of-word rules, silent "no"), never changes a
// result and never goes below the help stage of the level.
import { createStore } from 'zustand/vanilla'
import { acceptorRules, type AcceptorContext } from '../core/acceptor'
import { readFlag, writeFlag } from '../platform/preferences'

export const MORE_HELP_FLAG = 'acceptor-more-help'

export interface AcceptorHelpStore {
  readonly moreHelp: boolean
  setMoreHelp(value: boolean): void
}

export function createAcceptorHelpStore() {
  return createStore<AcceptorHelpStore>()((set) => ({
    moreHelp: readFlag(MORE_HELP_FLAG),
    setMoreHelp: (value) => {
      writeFlag(MORE_HELP_FLAG, value)
      set({ moreHelp: value })
    },
  }))
}

/** What the program view shows for an acceptor: the stage's scaffolding plus any extra help. */
export interface AcceptorView {
  /** "vorwärts" at every rule. */
  readonly showReadMove: boolean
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
    endAsRule: rules.endOfWord === 'decide' || moreHelp,
    showSilentNo: rules.missingRule === 'reject' && moreHelp,
    silentNo: rules.missingRule === 'reject',
    endOpenAllowed: rules.endOfWord === 'decide',
  }
}
