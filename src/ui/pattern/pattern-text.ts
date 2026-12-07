// Patterns in words (PD-081): the parser's errors and the words a pattern and a language differ on.
import { parsePattern, patternTokens, type PatternErrorCode } from '../../core/pattern'
import type { Word, WordSymbol } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { wordText } from '../program/acceptor-labels'

const ERROR_TEXT = {
  empty: 'pattern.error.empty',
  missingBeforeOr: 'pattern.error.missingBeforeOr',
  missingAfterOr: 'pattern.error.missingAfterOr',
  starWithoutOperand: 'pattern.error.starWithoutOperand',
  emptyBrackets: 'pattern.error.emptyBrackets',
  unclosed: 'pattern.error.unclosed',
  unopened: 'pattern.error.unopened',
  symbolNotInAlphabet: 'pattern.error.symbolNotInAlphabet',
  tooLong: 'pattern.error.tooLong',
} as const satisfies Record<PatternErrorCode, MessageKey>

const isErrorCode = (code: string): code is PatternErrorCode => code in ERROR_TEXT

/** One parser error in words; an unknown code (a newer file) as the general „not finished“. */
export function patternErrorMessage(code: string): string {
  return t(isErrorCode(code) ? ERROR_TEXT[code] : 'pattern.error.empty')
}

/** The message for a pattern that does not parse; undefined when it does. */
export function patternErrorText(text: string, alphabet: readonly WordSymbol[]): string | undefined {
  const parsed = parsePattern(patternTokens(text) ?? [], alphabet)
  return parsed.ok ? undefined : patternErrorMessage(parsed.error.code)
}

/** A word stored as letters (a diagnostic parameter) back as symbols. */
export function wordOfLetters(letters: string): Word {
  return (patternTokens(letters) ?? []).filter(
    (tk): tk is WordSymbol => tk === 'none' || tk === 'pink' || tk === 'white',
  )
}

/** A word for a sentence: quoted, or „das leere Wort“. */
function quotedWord(word: Word, alphabet: readonly WordSymbol[]): string {
  return word.length === 0
    ? t('pattern.differs.emptyWord')
    : t('ui.quoted', { text: wordText(word, alphabet) })
}

/** „Dein Muster passt auf … – das Wort gehört aber nicht zur Sprache.“ or the other way round. */
export function differsText(letters: string, fits: boolean): string {
  const text = lettersText(letters)
  return fits ? t('pattern.differs.fits', { word: text }) : t('pattern.differs.misses', { word: text })
}

/** A conversion that differs from the given automaton or pattern (PD-084), with the word that decides. */
export function givenDiffersText(letters: string, fits: boolean, pattern: boolean): string {
  const word = lettersText(letters)
  if (pattern) return t(fits ? 'given.differs.patternYes' : 'given.differs.patternNo', { word })
  return t(fits ? 'given.differs.yes' : 'given.differs.no', { word })
}

function lettersText(letters: string): string {
  const word = wordOfLetters(letters)
  const alphabet: readonly WordSymbol[] = word.includes('white')
    ? ['none', 'pink', 'white']
    : ['none', 'pink']
  return quotedWord(word, alphabet)
}
