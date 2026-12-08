// Overview of all test worlds (they are checked once the chosen one passed, PD-051); completion is celebrated clearly and leads to the next main level of the path, offering the
// optional levels that branch off here (owner feedback on M5: 2 and 4; ADR-035).
import { acceptorContextOf, levelRequirements, testCasesOf } from '../../core/level'
import { levelMode, taskType, type Level } from '../../core/types'
import { openCasesOf } from '../../core/automaton'
import { followDone } from '../../core/follow-run'
import { findRunDone } from '../../core/run-entry'
import { taskTable, taskTableProgress } from '../../core/state-table'
import { t } from '../../i18n'
import {
  levelLibrary,
  useLevelLibrary,
  useLevelSession,
  useProgramEditor,
  useLevelEntryHref,
  useProgress,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
  useSimulation,
} from '../../state/hooks'
import { branchesOf, nextMainLevel } from '../../state/learn-path'
import { findLevel, solvability } from '../../state/level-library'
import { actionSequenceAutomaton, currentWorldResult, questionsOf } from '../../state/level-session'
import { formatRoute } from '../../state/navigation'
import { statusOf } from '../../state/progress'
import { currentAutomaton } from '../../state/program-editor'
import { Icon } from '../icons'
import { TryAlone } from './TryAlone'
import { describeDiagnostic } from '../program/labels'
import { wordOfLetters } from '../pattern/pattern-text'

interface Props {
  readonly level: Level
  readonly builtIn: boolean
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  /** "Nochmal allein versuchen" (ADR-048): the level with a new, empty session. */
  readonly onRetry: () => void
}

/** Blossom petals falling once when a level is completed (ADR-035); none with reduced motion. */
const PETALS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 37) % 100,
  delay: (i * 97) % 700,
  drift: ((i * 53) % 60) - 30,
  turn: 180 + ((i * 71) % 360),
}))

export function LevelSummary({ level, builtIn, session, program, simulation, onRetry }: Props) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const start = useProgramEditor(program, (s) => s.start?.automaton)
  const checked = useLevelSession(session, (s) => s.checked)
  const distinguished = useLevelSession(session, (s) => s.distinguishResult?.result.correct === true)
  const tableChecked = useLevelSession(session, (s) => s.tableChecked)
  const followChecked = useLevelSession(session, (s) => s.followChecked)
  const answers = useLevelSession(session, (s) => s.answers)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const completed = useProgress((s) => statusOf(s, level.id, level.revision) === 'completed')
  const library = useLevelLibrary((s) => s)
  const testCases = testCasesOf(level)
  const context = acceptorContextOf(level)
  const openCases = context === undefined ? [] : openCasesOf(automaton, context)
  const results = testCases.map((tc) => ({
    tc,
    result: currentWorldResult(worldResults, tc.id, automaton, level),
  }))
  const type = taskType(level)
  const build = type === 'build'
  const questions = questionsOf(level)
  const required = results.filter((r) => r.tc.required)
  // A state table counts as one answer: done once every row is there and right (PD-083).
  const table = taskTable(level)
  const tableDone = table !== undefined && taskTableProgress(table, tableChecked).complete
  // „Mitlaufen“ counts as one answer too: done once every word is (PD-085).
  const followed = followDone(level, followChecked)
  // „Lauf finden“ as well: done once every word has its run, or all its runs (PD-097).
  const found = findRunDone(level, answers)
  // Predict levels count right answers, distinguish levels the one answer (PD-034).
  const total =
    type === 'predict'
      ? questions.length
      : type === 'distinguish' || type === 'stateTable' || type === 'followRun' || type === 'findRun'
        ? 1
        : required.length
  const passedRequired =
    type === 'predict'
      ? questions.filter((q) => checked[q.id]?.correct === true).length
      : type === 'distinguish'
        ? distinguished
          ? 1
          : 0
        : type === 'stateTable'
          ? tableDone
            ? 1
            : 0
          : type === 'followRun'
            ? followed
              ? 1
              : 0
            : type === 'findRun'
              ? found
                ? 1
                : 0
              : required.filter((r) => r.result?.outcome === 'pass').length
  const allPassed = passedRequired === total
  const openItems = build ? levelRequirements(level, automaton, start) : []
  const direct = levelMode(level) === 'direct'
  const steered = useSimulation(simulation, (s) => s.practiceLog)
  const nextId = builtIn ? nextMainLevel(level.id) : undefined
  const next = nextId === undefined ? undefined : findLevel(library, nextId)?.level
  const entryHref = useLevelEntryHref()
  const branches = (builtIn ? branchesOf(level.id) : [])
    .map((id) => findLevel(library, id)?.level)
    .filter((l): l is Level => l !== undefined)

  return (
    <section className="level-summary" aria-labelledby="summary-heading">
      <h2 id="summary-heading">
        {!build
          ? t('question.summaryHeading')
          : context === undefined
            ? t('learn.summaryHeading')
            : t('acceptor.summary.heading')}
      </h2>
      <p>
        {type === 'predict'
          ? t('question.summary', { passed: passedRequired, total })
          : type === 'distinguish'
            ? distinguished
              ? t('distinguish.summaryDone')
              : t('distinguish.summaryOpen')
            : type === 'stateTable'
              ? t(
                  tableDone
                    ? 'stateTable.summaryDone'
                    : table?.kind === 'jumps'
                      ? 'jumpTable.summaryOpen'
                      : 'stateTable.summaryOpen',
                )
              : type === 'followRun'
                ? t(followed ? 'follow.summaryDone' : 'follow.summaryOpen')
                : type === 'findRun'
                  ? t(found ? 'findRun.summaryDone' : 'findRun.summaryOpen')
                  : context === undefined
                    ? t('learn.passedCount', { passed: passedRequired, total })
                    : t('acceptor.summary.passedCount', { passed: passedRequired, total })}
      </p>
      {build && allPassed && openItems.length > 0 && (
        <div className="notice open-cases" role="status">
          <p>
            <strong>{t('task.openItemsTitle')}</strong>
          </p>
          <ul>
            {openItems.map((d, i) => (
              <li key={`${d.code}-${String(i)}`}>
                {describeDiagnostic(automaton, d).detail}
                {/* „Muster schreiben“ (PD-081): the word that decides goes on the bed at one tap. */}
                {(d.code === 'PATTERN_LANGUAGE_DIFFERS' || d.code === 'GIVEN_LANGUAGE_DIFFERS') && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="tool-button"
                      onClick={() => {
                        session.getState().tryWord(wordOfLetters(String(d.params.word)))
                      }}
                    >
                      {t('pattern.differs.tryWord')}
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {build && allPassed && openCases.length > 0 && (
        <div className="notice open-cases" role="status">
          <p>
            <strong>{t('acceptor.openCases.title')}</strong>
          </p>
          <ul>
            {openCases.map((d, i) => (
              <li key={`${d.code}-${String(i)}`}>{describeDiagnostic(automaton, d).detail}</li>
            ))}
          </ul>
        </div>
      )}
      {allPassed && completed && (
        <div className="celebration" role="status">
          <div className="confetti" aria-hidden="true">
            {PETALS.map((p, i) => (
              <span
                key={i}
                style={{
                  ['--x' as string]: `${String(p.x)}%`,
                  ['--delay' as string]: `${String(p.delay)}ms`,
                  ['--drift' as string]: `${String(p.drift)}px`,
                  ['--turn' as string]: `${String(p.turn)}deg`,
                }}
              />
            ))}
          </div>
          <span className="celebration-icon" aria-hidden="true">
            <Icon name="check" />
          </span>
          <div>
            <p className="result-title">{t('learn.completedTitle')}</p>
            <p>{t('learn.completed')}</p>
            <div className="level-actions">
              {next !== undefined && (
                <a className="button primary" href={entryHref(next)}>
                  {t('learn.nextLevel', { title: next.metadata.title })}
                </a>
              )}
              {branches.map((b) => (
                <a key={b.id} className="button" href={entryHref(b)}>
                  <Icon name="puzzle" /> {t('learn.tryOptional', { title: b.metadata.title })}
                </a>
              ))}
              <a className="button" href={formatRoute({ area: 'learn' })}>
                {t('learn.backToList')}
              </a>
              {!builtIn && build && (
                <button
                  type="button"
                  className="tool-button"
                  onClick={() => {
                    // Direct control: the steered sequence becomes a program without sensors.
                    levelLibrary()
                      .getState()
                      .setReference(level.id, direct ? actionSequenceAutomaton(steered) : automaton)
                  }}
                >
                  {t('learn.useAsReference')}
                </button>
              )}
            </div>
            {/* Optional, below the way on (ADR-102). */}
            <TryAlone level={level} session={session} onRetry={onRetry} />
          </div>
        </div>
      )}
      {completed && !allPassed && <p className="muted">{t('learn.completedEarlier')}</p>}
      {!builtIn && (
        <p className="muted">
          {solvability(library, level.id) === 'confirmed' ? t('learn.confirmed') : t('learn.unconfirmed')}
        </p>
      )}
    </section>
  )
}
