// German names of word symbols and verdicts (PD-012). In an alphabet with only one blossom kind the
// symbol is simply "Bambus"; with two kinds the kinds are "grün" and "golden" (PD-041).
import type { AcceptorTrap, ConditionValue, SensorId, Verdict, Word, WordSymbol } from '../../core/types'
import { t, type MessageKey } from '../../i18n'

/** The level rule in the level editor and the sandbox (PD-076). */
export const TRAP_LABELS = {
  required: 'acceptor.rule.required',
  optional: 'acceptor.rule.optional',
} as const satisfies Record<AcceptorTrap, MessageKey>

export function symbolLabel(symbol: WordSymbol, alphabet: readonly WordSymbol[]): string {
  if (symbol === 'none') return t('acceptor.symbol.none')
  const kinds = alphabet.filter((s) => s !== 'none').length
  if (kinds <= 1) return t('acceptor.symbol.blossom')
  return symbol === 'pink' ? t('acceptor.symbol.pink') : t('acceptor.symbol.white')
}

/**
 * The sensor that reads the symbol in the sensor view of „Ausführlich“ (PD-075): „Auf Bambus“
 * (ja/nein) for bamboo and gap, „Bambus?“ (keiner/grün/golden) with two kinds of bamboo.
 */
export function symbolSensor(alphabet: readonly WordSymbol[]): SensorId {
  return alphabet.filter((s) => s !== 'none').length > 1 ? 'blossomKind' : 'onBlossom'
}

/** The value of `symbolSensor` on a symbol: „Auf Bambus: ja“ on bamboo, „Bambus?: golden“ … */
export function symbolCondition(symbol: WordSymbol, sensor: SensorId): ConditionValue {
  return sensor === 'onBlossom' ? symbol !== 'none' : symbol
}

/** Rows of the sensor view: bamboo first, the gap last (owner sketch, PD-075). */
export function sensorRowOrder(alphabet: readonly WordSymbol[]): readonly WordSymbol[] {
  return [...alphabet.filter((s) => s !== 'none'), ...alphabet.filter((s) => s === 'none')]
}

/** "Bambus, leer, Bambus" or "leeres Wort". */
export function wordText(word: Word, alphabet: readonly WordSymbol[]): string {
  if (word.length === 0) return t('acceptor.emptyWord')
  return word.map((s) => symbolLabel(s, alphabet)).join(', ')
}

export const verdictLabel = (verdict: Verdict): string =>
  verdict === 'accept' ? t('acceptor.verdict.accept') : t('acceptor.verdict.reject')
