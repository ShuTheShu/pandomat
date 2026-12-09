// Example words of an acceptor level instead of test-world tabs (PD-012, concept §4.1 and §2.3):
// each word with its expected verdict and result, plus "Eigenes Wort testen".
import { useState } from 'react'
import { readWord } from '../../core/acceptor'
import { followColumnsOf, followDone, followProgress } from '../../core/follow-run'
import { wordRuns } from '../../core/run-entry'
import { testCasesOf } from '../../core/level'
import { LIMITS } from '../../core/limits'
import { taskType, type Level, type WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import {
  useLevelSession,
  useProgramEditor,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
} from '../../state/hooks'
import { CUSTOM_WORD_ID, currentWorldResult } from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { Icon } from '../icons'
import { symbolLabel, verdictLabel, wordText } from '../program/acceptor-labels'
import { SymbolGlyph, WordGlyphs } from '../simulation/WordBar'
import '../styles/acceptor.css'

const STATUS_TEXT = {
  pass: 'learn.tabStatus.pass',
  fail: 'learn.tabStatus.fail',
  open: 'learn.tabStatus.open',
} as const

interface Props {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  /** „Was passiert?“ (ADR-098): only the words; their verdicts are what the questions ask for. */
  readonly quiz?: boolean
}

export function WordList({ level, session, program, quiz = false }: Props) {
  const spec = level.acceptor
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const automaton = useProgramEditor(program, currentAutomaton)
  const answers = useLevelSession(session, (s) => s.answers)
  const followChecked = useLevelSession(session, (s) => s.followChecked)
  if (spec === undefined) return null
  // „Lauf finden“ (PD-097): a word is done once its rows in the table hold a run to Ja, or every run.
  const finding = taskType(level) === 'findRun'
  const findAll = level.task?.type === 'findRun' && level.task.all === true
  const findText = (id: string): string => {
    const runs = wordRuns(level, id, answers)
    if (!findAll) return t(runs.done ? 'acceptor.words.runFound' : 'acceptor.words.findRun')
    if (runs.done) return t('acceptor.words.allFound')
    return t('acceptor.words.findAll', { found: runs.found, total: runs.total })
  }
  // „Mitlaufen“ (PD-085): a word is done once every column and the end are right. Its verdict is
  // the last question, so the list never shows it.
  const following = taskType(level) === 'followRun'
  const followed = (id: string) => {
    const columns = followColumnsOf(level, id)
    return columns !== undefined && followProgress(columns, id, followChecked).done
  }
  const testCases = testCasesOf(level)
  return (
    <div className="word-list-area">
      {/* A state table has no example words (PD-083): only the own word to try. */}
      {spec.words.length > 0 && (
        <ul className="word-list" aria-label={t('acceptor.words.heading')}>
          {spec.words.map((entry, i) => {
            const tc = testCases[i]
            const result = currentWorldResult(worldResults, entry.id, automaton, level)
            const status = finding
              ? wordRuns(level, entry.id, answers).done
                ? 'pass'
                : 'open'
              : following
                ? followed(entry.id)
                  ? 'pass'
                  : 'open'
                : quiz || result === undefined
                  ? 'open'
                  : result.outcome === 'pass'
                    ? 'pass'
                    : 'fail'
            const active = entry.id === selected
            const word = tc === undefined ? entry.word : (readWord(tc.world) ?? entry.word)
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  className={`word-entry status-${status}${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => {
                    session.getState().selectTestCase(entry.id)
                  }}
                >
                  {!quiz && (
                    <span className="word-entry-icon" aria-hidden="true">
                      {status === 'pass' ? '✓' : status === 'fail' ? '✗' : '○'}
                    </span>
                  )}
                  <WordGlyphs word={word} alphabet={spec.alphabet} />
                  {!quiz && (
                    <>
                      {finding ? (
                        <span className={`word-expected is-found-${String(status === 'pass')}`}>
                          {findText(entry.id)}
                        </span>
                      ) : following ? (
                        <span className={`word-expected is-found-${String(status === 'pass')}`}>
                          {t(status === 'pass' ? 'acceptor.words.followed' : 'acceptor.words.follow')}
                        </span>
                      ) : (
                        <span className={`word-expected is-${entry.expected}`}>
                          {t('acceptor.words.expected', { verdict: verdictLabel(entry.expected) })}
                        </span>
                      )}
                      <span className="visually-hidden">
                        {' – '}
                        {t(STATUS_TEXT[status])}
                      </span>
                    </>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {/* „Mitlaufen“: the own word runs in the debugger, which follows the table until it is done. */}
      {!quiz && !(following && !followDone(level, followChecked)) && (
        <OwnWord session={session} alphabet={spec.alphabet} active={selected === CUSTOM_WORD_ID} />
      )}
    </div>
  )
}

/** "Eigenes Wort testen": build a word of up to 40 symbols and debug it (never counts). */
function OwnWord({
  session,
  alphabet,
  active,
}: {
  readonly session: LevelSessionStoreApi
  readonly alphabet: readonly WordSymbol[]
  readonly active: boolean
}) {
  const stored = useLevelSession(session, (s) => s.customWord)
  const [word, setWord] = useState<WordSymbol[]>(stored === undefined ? [] : [...stored])
  const full = word.length >= LIMITS.wordLengthMax
  return (
    <details className="own-word" open={active}>
      <summary>{t('acceptor.ownWord.summary')}</summary>
      <p className="muted">{t('acceptor.ownWord.intro', { max: LIMITS.wordLengthMax })}</p>
      <div className="own-word-row" aria-live="polite">
        <WordGlyphs word={word} alphabet={alphabet} />
      </div>
      <div className="own-word-buttons" role="group" aria-label={t('acceptor.ownWord.symbols')}>
        {alphabet.map((symbol) => (
          <button
            key={symbol}
            type="button"
            className="tool-button"
            disabled={full}
            onClick={() => {
              setWord([...word, symbol])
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
            setWord(word.slice(0, -1))
          }}
        >
          <Icon name="erase" />
          <span>{t('acceptor.ownWord.remove')}</span>
        </button>
        <button
          type="button"
          className="button"
          onClick={() => {
            session.getState().tryWord(word)
          }}
        >
          <Icon name="word" />
          <span>{t('acceptor.ownWord.use')}</span>
        </button>
      </div>
      <p className="visually-hidden">{wordText(word, alphabet)}</p>
    </details>
  )
}
