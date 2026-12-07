// „Gleich oder verschieden?“ (PD-034, ADR-099): the learner builds a word, sees what both acceptors
// say, chooses whose run the world shows and answers „Bei diesem Wort sagen sie Verschiedenes“ or
// „Sie sagen immer dasselbe“. Verdicts and results are always text.
import { useId, useState } from 'react'
import { LIMITS } from '../../core/limits'
import type { Level, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { distinguishPrograms, verdictOn } from '../../state/level-session'
import { Icon } from '../icons'
import { symbolLabel, verdictLabel, wordText } from '../program/acceptor-labels'
import { SymbolGlyph, WordGlyphs } from '../simulation/WordBar'
import '../styles/acceptor.css'
import '../styles/task-types.css'

/** The two names of a distinguish level („Mia“, „Ben“). */
export function distinguishNames(level: Level): readonly [string, string] {
  return level.task?.type === 'distinguish' ? level.task.names : ['A', 'B']
}

export function DistinguishPane({
  level,
  session,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
}) {
  const headingId = useId()
  // Two patterns instead of two automata (PD-081).
  const patterns = level.task?.type === 'distinguish' && level.task.patterns !== undefined
  const spec = level.acceptor
  const programs = distinguishPrograms(level)
  const stored = useLevelSession(session, (s) => s.customWord)
  const side = useLevelSession(session, (s) => s.distinguishSide)
  const outcome = useLevelSession(session, (s) => s.distinguishResult)
  const [word, setWord] = useState<WordSymbol[]>(stored === undefined ? [] : [...stored])
  if (spec === undefined || programs === undefined) return null
  const names = distinguishNames(level)
  const alphabet = spec.alphabet
  const full = word.length >= LIMITS.wordLengthMax
  const s = () => session.getState()
  // Every change of the word is shown in the world at once.
  const change = (next: WordSymbol[]) => {
    setWord(next)
    s().tryWord(next)
  }
  const verdicts = programs.map((p) => verdictOn(level, p, word))
  const resultText = (() => {
    if (outcome === undefined) return undefined
    const { answer, result } = outcome
    if (result.correct)
      return t(answer.kind === 'same' ? 'distinguish.correctSame' : 'distinguish.correctWord')
    if (result.kind === 'same')
      return result.length === 0
        ? t('distinguish.wrongSameEmpty')
        : t('distinguish.wrongSame', { n: result.length })
    return result.verdicts.includes(undefined) ? t('distinguish.wrongNoVerdict') : t('distinguish.wrongWord')
  })()

  return (
    <section className="distinguish-pane" aria-labelledby={headingId}>
      <h2 id={headingId}>{t(patterns ? 'distinguish.headingPatterns' : 'distinguish.heading')}</h2>
      <p className="muted">{t(patterns ? 'distinguish.introPatterns' : 'distinguish.intro')}</p>
      <div className="own-word-row" aria-live="polite">
        <WordGlyphs word={word} alphabet={alphabet} />
        <span className="visually-hidden">{t('distinguish.word', { word: wordText(word, alphabet) })}</span>
      </div>
      <div className="own-word-buttons" role="group" aria-label={t('acceptor.ownWord.symbols')}>
        {alphabet.map((symbol) => (
          <button
            key={symbol}
            type="button"
            className="tool-button"
            disabled={full}
            onClick={() => {
              change([...word, symbol])
            }}
          >
            <SymbolGlyph symbol={symbol} />
            <span>{t('acceptor.ownWord.add', { symbol: symbolLabel(symbol, alphabet) })}</span>
          </button>
        ))}
        <button
          type="button"
          className="tool-button"
          disabled={word.length === 0}
          onClick={() => {
            change(word.slice(0, -1))
          }}
        >
          <Icon name="erase" />
          <span>{t('acceptor.ownWord.remove')}</span>
        </button>
      </div>
      <ul className="distinguish-verdicts">
        {names.map((name, i) => {
          const verdict = verdicts[i]
          return (
            <li key={name}>
              <span>
                {verdict === undefined
                  ? t('distinguish.noVerdict', { name })
                  : t('distinguish.says', { name, verdict: verdictLabel(verdict) })}
              </span>
              <button
                type="button"
                className="tool-button"
                aria-pressed={side === i}
                onClick={() => {
                  s().showSide(i === 0 ? 0 : 1)
                }}
              >
                <Icon name="play" />
                <span>{t('distinguish.show', { name })}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="question-actions">
        <button
          type="button"
          className="button primary"
          data-guide="answerWord"
          onClick={() => {
            s().tryWord(word)
            s().answerDistinguish('word')
          }}
        >
          {t('distinguish.answerWord')}
        </button>
        <button
          type="button"
          className="button"
          data-guide="answerSame"
          onClick={() => {
            s().answerDistinguish('same')
          }}
        >
          {t('distinguish.answerSame')}
        </button>
      </div>
      <div className="question-result" role="status" aria-live="polite">
        {resultText !== undefined && (
          <p className={`result-title ${outcome?.result.correct === true ? 'is-pass' : 'is-fail'}`}>
            <Icon name={outcome?.result.correct === true ? 'check' : 'cross'} /> {resultText}
          </p>
        )}
      </div>
    </section>
  )
}
