// Task, hints, test worlds and results of a level (PD-002: all test worlds visible and debuggable).
import { useId } from 'react'
import type { Level } from '../../core/types'
import { t, tPlural, type MessageKey } from '../../i18n'
import {
  levelLibrary,
  useLevelLibrary,
  useLevelSession,
  useProgramEditor,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { solvability } from '../../state/level-library'
import { resultsCurrent } from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { Icon } from '../icons'
import { describeDiagnostic } from '../program/labels'
import { criterionText } from './criteria'

const OUTCOME_LABELS = {
  pass: 'learn.outcome.pass',
  fail: 'learn.outcome.fail',
  error: 'learn.outcome.error',
  stepLimitExceeded: 'learn.outcome.stepLimitExceeded',
  cancelled: 'learn.outcome.cancelled',
} as const satisfies Record<string, MessageKey>

interface Props {
  readonly level: Level
  readonly builtIn: boolean
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly onDebug: () => void
}

export function TaskPanel({ level, builtIn, session, program, simulation, onDebug }: Props) {
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const results = useLevelSession(session, (s) => s.results)
  const testErrors = useLevelSession(session, (s) => s.testErrors)
  const hintsShown = useLevelSession(session, (s) => s.hintsShown)
  const automaton = useProgramEditor(program, currentAutomaton)
  const library = useLevelLibrary((s) => s)
  const current = resultsCurrent(results, automaton, level)
  const hints = level.hints ?? []
  const groupId = useId()
  const s = () => session.getState()

  return (
    <section className="task-panel" aria-labelledby="task-heading">
      <h2 id="task-heading">{t('learn.taskHeading')}</h2>
      <p className="task-description">{level.metadata.description}</p>

      {hints.length > 0 && (
        <div className="hints">
          <h3>{t('learn.hintsHeading')}</h3>
          {hintsShown > 0 && (
            <ol>
              {hints.slice(0, hintsShown).map((hint) => (
                <li key={hint}>{hint}</li>
              ))}
            </ol>
          )}
          {hintsShown < hints.length && (
            <button
              type="button"
              className="tool-button"
              onClick={() => {
                s().revealHint()
              }}
            >
              {t('learn.showHint', { n: hintsShown + 1, total: hints.length })}
            </button>
          )}
        </div>
      )}

      <h3 id={groupId}>{t('learn.worldsHeading')}</h3>
      <div className="test-worlds" role="radiogroup" aria-labelledby={groupId}>
        {level.testCases.map((tc) => {
          const result = current ? results?.check.results.find((r) => r.testCaseId === tc.id) : undefined
          return (
            <div key={tc.id} className={`test-world${tc.id === selected ? ' is-selected' : ''}`}>
              <label className="test-world-select">
                <input
                  type="radio"
                  name={`test-world-${level.id}`}
                  checked={tc.id === selected}
                  onChange={() => {
                    s().selectTestCase(tc.id)
                  }}
                />
                <span>
                  <strong>{tc.name}</strong>{' '}
                  <span className="muted">
                    {tc.required ? t('learn.requiredWorld') : t('learn.optionalWorld')}
                    {' · '}
                    {t('learn.maxSteps', { max: tc.maxSteps })}
                  </span>
                </span>
              </label>
              <ul className="goals">
                {tc.successCriteria.all.map((c, i) => (
                  <li key={`${c.type}-${String(i)}`}>{criterionText(c)}</li>
                ))}
              </ul>
              {result !== undefined && (
                <div className={`result result-${result.outcome}`}>
                  <strong>{t(OUTCOME_LABELS[result.outcome])}</strong> {tPlural('learn.steps', result.steps)}
                  {result.failedCriteria.length > 0 && (
                    <ul>
                      {result.failedCriteria.map((f) => {
                        const c = tc.successCriteria.all[f.index]
                        return (
                          <li key={f.index}>
                            {t('learn.notMet', { goal: c === undefined ? f.type : criterionText(c) })}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                  {result.diagnostic !== undefined && (
                    <p>{describeDiagnostic(automaton, result.diagnostic).detail}</p>
                  )}
                  <button
                    type="button"
                    className="tool-button"
                    onClick={() => {
                      s().selectTestCase(tc.id)
                      simulation.getState().reset()
                      onDebug()
                    }}
                  >
                    <Icon name="stepForward" />
                    <span>{t('learn.debug', { world: tc.name })}</span>
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="test-all">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            s().testAll()
          }}
        >
          {t('learn.testAll')}
        </button>
        {results !== undefined && !current && <p className="muted">{t('learn.resultsStale')}</p>}
      </div>
      {testErrors.length > 0 && (
        <div className="rejection" role="alert">
          <p>
            <strong>{t('simulation.cannotStart')}</strong>
          </p>
          <ul>
            {testErrors.map((d, i) => (
              <li key={`${d.code}-${String(i)}`}>{describeDiagnostic(automaton, d).detail}</li>
            ))}
          </ul>
        </div>
      )}
      {current && results !== undefined && (
        <div className={results.check.completed ? 'notice success' : 'notice'} role="status">
          <p>{results.check.completed ? t('learn.completed') : t('learn.notCompleted')}</p>
          {results.check.completed && !builtIn && (
            <button
              type="button"
              className="tool-button"
              onClick={() => {
                levelLibrary().getState().setReference(level.id, automaton)
              }}
            >
              {t('learn.useAsReference')}
            </button>
          )}
        </div>
      )}
      {!builtIn && (
        <p className="muted">
          {solvability(library, level.id) === 'confirmed' ? t('learn.confirmed') : t('learn.unconfirmed')}
        </p>
      )}
    </section>
  )
}
