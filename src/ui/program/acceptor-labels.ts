// German names of word symbols and verdicts (PD-012). In an alphabet with only one blossom kind the
// blossom is simply "Blüte"; with two kinds they are "rosa" and "weiß".
import type { Verdict, Word, WordSymbol } from '../../core/types'
import { t } from '../../i18n'

export function symbolLabel(symbol: WordSymbol, alphabet: readonly WordSymbol[]): string {
  if (symbol === 'none') return t('acceptor.symbol.none')
  const kinds = alphabet.filter((s) => s !== 'none').length
  if (kinds <= 1) return t('acceptor.symbol.blossom')
  return symbol === 'pink' ? t('acceptor.symbol.pink') : t('acceptor.symbol.white')
}

/** "Blüte, leer, Blüte" or "leeres Wort". */
export function wordText(word: Word, alphabet: readonly WordSymbol[]): string {
  if (word.length === 0) return t('acceptor.emptyWord')
  return word.map((s) => symbolLabel(s, alphabet)).join(', ')
}

export const verdictLabel = (verdict: Verdict): string =>
  verdict === 'accept' ? t('acceptor.verdict.accept') : t('acceptor.verdict.reject')
