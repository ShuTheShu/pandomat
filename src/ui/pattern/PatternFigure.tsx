// A pattern in an introduction (PD-081): the tiles, and with a word the tiles lit at the start and
// after each symbol – „Das Muster ist an mehreren Stellen gleichzeitig“, shown without a run.
import { setsOf } from '../../core/nfa'
import { litTiles, parsePatternText, patternAutomaton, patternTokens } from '../../core/pattern'
import type { Word, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { wordText } from '../program/acceptor-labels'
import { PatternShown } from './PatternShown'
import { PatternTiles, patternSpoken, tileNumbers } from './PatternTiles'
import '../styles/pattern.css'

const ALPHABET: readonly WordSymbol[] = ['none', 'pink']

export function PatternFigure({ pattern, word }: { readonly pattern: string; readonly word?: Word }) {
  const parsed = parsePatternText(pattern)
  if (word === undefined || !parsed.ok)
    return (
      <figure className="lesson-figure pattern-figure">
        <PatternShown pattern={pattern} alphabet={ALPHABET} />
      </figure>
    )
  const tokens = patternTokens(pattern) ?? []
  const numbers = tileNumbers(tokens)
  const { start, steps } = setsOf(patternAutomaton(parsed.node), word)
  const sets = [start.states, ...steps.map((s) => s.to)]
  return (
    <figure className="lesson-figure pattern-figure">
      <figcaption className="lesson-controls-caption">
        {t('pattern.spoken', { tokens: patternSpoken(tokens, ALPHABET) })}
      </figcaption>
      <ol className="pattern-figure-rows">
        {sets.map((states, k) => {
          const lit = litTiles(states)
          const names = lit.map((i) => t('pattern.tileNumber', { n: numbers.get(i) ?? 0 }))
          return (
            <li key={k}>
              <span className="pattern-figure-label">
                {k === 0
                  ? t('lesson.figure.patternStart')
                  : t('lesson.figure.patternAfter', { word: wordText(word.slice(0, k), ALPHABET) })}
              </span>
              <PatternTiles tokens={tokens} alphabet={ALPHABET} numbered lit={new Set(lit)} />
              <span className="muted">
                {names.length === 0 ? t('pattern.litNone') : t('pattern.lit', { tiles: names.join(', ') })}
              </span>
            </li>
          )
        })}
      </ol>
    </figure>
  )
}
