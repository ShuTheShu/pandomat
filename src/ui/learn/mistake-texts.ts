// The texts of a wrong cell (PD-085): the first mistake, named with the rule that explains it –
// „B fehlt: A geht mit Bambus nach B.“ – instead of a general „Stimmt noch nicht.“ The same texts
// serve „Mitlaufen“, the „Zustandstabelle“ and the „Sprungtabelle“.
import { endMistake, setMistakes } from '../../core/follow-run'
import { jumpCellMistakes, type JumpTableRow } from '../../core/state-table'
import type { Automaton, Verdict, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { symbolLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'

/**
 * Why the answer `answer` for the set after reading `symbol` in `from` is wrong; undefined if it is
 * right. Only the first mistake: one thing to look at, not the whole solution.
 */
export function setMistakeText(
  program: Automaton,
  from: readonly string[],
  symbol: WordSymbol,
  answer: readonly string[],
  alphabet: readonly WordSymbol[],
): string | undefined {
  const mistake = setMistakes(program, from, symbol, answer)[0]
  if (mistake === undefined) return undefined
  const name = (id: string) => stateName(program, id)
  const label = symbolLabel(symbol, alphabet)
  switch (mistake.kind) {
    case 'missing':
      if (mistake.jump)
        return t('mistake.missingJump', { state: name(mistake.state), from: name(mistake.from) })
      return mistake.from === mistake.state
        ? t('mistake.missingStay', { state: name(mistake.state), symbol: label })
        : t('mistake.missing', { state: name(mistake.state), from: name(mistake.from), symbol: label })
    case 'over':
      return t('mistake.over', { state: name(mistake.state), symbol: label })
    case 'extra':
      return t('mistake.extra', { state: name(mistake.state), symbol: label })
  }
}

/** Why the answer to „Ja-Zustand dabei?“ for `set` is wrong; undefined if it is right. */
export function endMistakeText(
  program: Automaton,
  set: readonly string[],
  answer: Verdict,
): string | undefined {
  const mistake = endMistake(program, set, answer)
  if (mistake === undefined) return undefined
  if (mistake.kind === 'yesState') return t('mistake.endYes', { state: stateName(program, mistake.state) })
  const [only] = set
  if (only !== undefined && set.length === 1)
    return t('mistake.endNoOne', { state: stateName(program, only) })
  return set.length === 0 ? t('mistake.endNone') : t('mistake.endNo')
}

/** Why a cell of the „Sprungtabelle“ is wrong (PD-098); undefined if nothing specific is found. */
export function jumpCellMistakeText(
  program: Automaton,
  row: JumpTableRow,
  column: WordSymbol | 'reach',
  answer: readonly string[],
  alphabet: readonly WordSymbol[],
): string | undefined {
  const mistake = jumpCellMistakes(program, row, column, answer)[0]
  if (mistake === undefined) return undefined
  const name = (id: string) => stateName(program, id)
  const symbol = column === 'reach' ? '' : symbolLabel(column, alphabet)
  switch (mistake.kind) {
    case 'missingSelf':
      return t('mistake.missingSelf', { state: name(mistake.state) })
    case 'missingJump':
      return t('mistake.missingJump', { state: name(mistake.state), from: name(mistake.from) })
    case 'notReachable':
      return t('mistake.notReachable', { state: name(mistake.state), row: name(row.state) })
    case 'missing':
      return mistake.from === mistake.state
        ? t('mistake.missingStay', { state: name(mistake.state), symbol })
        : t('mistake.missing', { state: name(mistake.state), from: name(mistake.from), symbol })
    case 'afterJump':
      return t('mistake.afterJump', { state: name(mistake.state) })
    case 'extra':
      return t('mistake.extra', { state: name(mistake.state), symbol })
  }
}
