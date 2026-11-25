// Overview of all test worlds: "Alle Welten testen" is unlocked once the selected world passed,
// completion is celebrated clearly and leads to the next level (owner feedback on M5: 2 and 4).
import type { Level } from '../../core/types'
import { t, tPlural } from '../../i18n'
import {
  levelLibrary,
  useLevelLibrary,
  useLevelSession,
  useProgramEditor,
  useProgress,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
} from '../../state/hooks'
import { solvability } from '../../state/level-library'
import { canTestAll, currentWorldResult } from '../../state/level-session'
import { formatRoute } from '../../state/navigation'
import { statusOf } from '../../state/progress'
import { currentAutomaton } from '../../state/program-editor'
import { Icon } from '../icons'

interface Props {
  readonly level: Level
  readonly builtIn: boolean
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
}

export function LevelSummary({ level, builtIn, session, program }: Props) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const worldResults = useLevelSession(session, (s) => s.worldResults)
  const unlocked = useLevelSession(session, (s) => canTestAll(s, automaton, level))
  const completed = useProgress((s) => statusOf(s, level.id, level.revision) === 'completed')
  const library = useLevelLibrary((s) => s)
  const results = level.testCases.map((tc) => ({
    tc,
    result: currentWorldResult(worldResults, tc.id, automaton, level),
  }))
  const required = results.filter((r) => r.tc.required)
  const passedRequired = required.filter((r) => r.result?.outcome === 'pass').length
  const allPassed = passedRequired === required.length
  const index = library.builtIn.findIndex((l) => l.id === level.id)
  const next = index >= 0 ? library.builtIn[index + 1] : undefined

  return (
    <section className="level-summary" aria-labelledby="summary-heading">
      <h2 id="summary-heading">{t('learn.summaryHeading')}</h2>
      <p>{t('learn.passedCount', { passed: passedRequired, total: required.length })}</p>
      <div className="test-all-row">
        <button
          type="button"
          className="button"
          disabled={!unlocked}
          aria-describedby={unlocked ? undefined : 'test-all-locked'}
          onClick={() => {
            session.getState().testAll()
          }}
        >
          {tPlural('learn.testAll', level.testCases.length)}
        </button>
        {!unlocked && (
          <p className="muted" id="test-all-locked">
            {t('learn.testAllLocked')}
          </p>
        )}
      </div>
      {allPassed && completed && (
        <div className="celebration" role="status">
          <span className="celebration-icon" aria-hidden="true">
            <Icon name="check" />
          </span>
          <div>
            <p className="result-title">{t('learn.completedTitle')}</p>
            <p>{t('learn.completed')}</p>
            <div className="level-actions">
              {next !== undefined && (
                <a
                  className="button primary"
                  href={formatRoute({ area: 'level', levelId: next.id, view: 'task' })}
                >
                  {t('learn.nextLevel', { title: next.metadata.title })}
                </a>
              )}
              <a className="button" href={formatRoute({ area: 'learn' })}>
                {t('learn.backToList')}
              </a>
              {!builtIn && (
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
