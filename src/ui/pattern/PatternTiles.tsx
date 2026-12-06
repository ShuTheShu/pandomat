// A pattern as a row of tiles (PD-081, concept §4.1): symbols as the pictures of the word bar,
// operators as glyphs that carry their names in words. While the panda reads, the tiles the last
// symbol may have been light up – the set of states of the position automaton, shown on the pattern.
import type { PatternToken } from '../../core/pattern'
import { isSymbolToken } from '../../core/pattern'
import type { WordSymbol } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { symbolLabel } from '../program/acceptor-labels'
import { SymbolGlyph } from '../simulation/WordBar'
import '../styles/pattern.css'

const OPERATOR_NAMES = {
  '|': 'pattern.token.or',
  '*': 'pattern.token.star',
  '(': 'pattern.token.open',
  ')': 'pattern.token.close',
} as const satisfies Record<Exclude<PatternToken, WordSymbol>, MessageKey>

/** The name of one token in words: „Bambus“, „oder“, „beliebig oft“, „Klammer auf“ … */
export function tokenName(token: PatternToken, alphabet: readonly WordSymbol[]): string {
  return isSymbolToken(token) ? symbolLabel(token, alphabet) : t(OPERATOR_NAMES[token])
}

/** The whole pattern in words, for screen readers and tooltips. */
export function patternSpoken(tokens: readonly PatternToken[], alphabet: readonly WordSymbol[]): string {
  if (tokens.length === 0) return t('pattern.empty')
  return tokens.map((tk) => tokenName(tk, alphabet)).join(', ')
}

/** The place numbers of the symbol tiles, 1, 2 … from the left (the names of the states). */
export function tileNumbers(tokens: readonly PatternToken[]): Map<number, number> {
  const numbers = new Map<number, number>()
  tokens.forEach((tk, i) => {
    if (isSymbolToken(tk)) numbers.set(i, numbers.size + 1)
  })
  return numbers
}

interface Props {
  readonly tokens: readonly PatternToken[]
  readonly alphabet: readonly WordSymbol[]
  /** Token indices of the lit symbol tiles. */
  readonly lit?: ReadonlySet<number>
  /** Show the place number under each symbol tile (where the debugger names places). */
  readonly numbered?: boolean
  /** The token an error is about. */
  readonly errorAt?: number
  /** Editor: the cursor stands before this token (tokens.length: at the end). */
  readonly cursor?: number
}

export function PatternTiles({ tokens, alphabet, lit, numbered = false, errorAt, cursor }: Props) {
  const numbers = tileNumbers(tokens)
  const caret = (i: number) =>
    cursor === i ? <span key={`caret-${String(i)}`} className="pattern-caret" aria-hidden="true" /> : null
  return (
    <span className="pattern-tiles" aria-hidden="true">
      {tokens.length === 0 && cursor === undefined && (
        <span className="pattern-empty">{t('pattern.empty')}</span>
      )}
      {tokens.map((tk, i) => {
        const symbol = isSymbolToken(tk)
        const classes = [
          'pattern-tile',
          symbol ? 'is-symbol' : 'is-operator',
          lit?.has(i) === true ? 'is-lit' : '',
          errorAt === i ? 'has-error' : '',
        ]
          .filter((c) => c !== '')
          .join(' ')
        const n = numbers.get(i)
        return [
          caret(i),
          <span key={i} className={classes} title={tokenName(tk, alphabet)}>
            {symbol ? <SymbolGlyph symbol={tk} /> : <span className="pattern-glyph">{tk}</span>}
            {numbered && n !== undefined && <span className="pattern-tile-number">{n}</span>}
          </span>,
        ]
      })}
      {caret(tokens.length)}
    </span>
  )
}
