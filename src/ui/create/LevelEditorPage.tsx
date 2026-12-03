// "Level erstellen" editor for one custom level (PD-002, ADR-016): task, hints, test worlds with
// world editor and success criteria, validation and a link to the playable preview.
import { useState } from 'react'
import { validateLevel } from '../../core/level'
import {
  addTestCase,
  duplicateTestCase,
  removeTestCase,
  renameTestCase,
  setHints,
  setMainTestCase,
  setMaxSteps,
  setMetadata,
  setLevelKind,
  setMaxActionsPerRule,
  setMode,
  setRequired,
} from '../../core/level-commands'
import { LIMITS } from '../../core/limits'
import { levelMode, type Level, type LevelMode } from '../../core/types'
import { createWorld } from '../../core/world-commands'
import { formatDiagnostic, t } from '../../i18n'
import { exportDocument } from '../../state/files'
import {
  levelLibrary,
  levelSession,
  navigationStore,
  testWorldEditor,
  useLevelLibrary,
  useProgramEditor,
} from '../../state/hooks'
import { currentAutomaton } from '../../state/program-editor'
import { authoringDiagnostics } from '../../state/task-authoring'
import { TaskEditor } from './TaskEditor'
import { findLevel, solvability } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { Icon } from '../icons'
import { WorldEditorPane } from '../world-editor/WorldEditorPane'
import { GardenSeedContext } from '../world-editor/garden-seed'
import { VersionList } from '../files/VersionList'
import { AllowedSensorsField } from './AllowedSensorsField'
import { CriteriaEditor } from './CriteriaEditor'
import { DraftField } from './DraftField'
import { WordsEditor } from './WordsEditor'
import '../styles/world-editor.css'
import '../styles/sandbox.css'
import '../styles/levels.css'

/** The task editor with the program of „Ausprobieren“ as the start of new given programs. */
function TaskEditorFor({
  levelId,
  level,
  edit,
}: {
  readonly levelId: string
  readonly level: Level
  readonly edit: (fn: (level: Level) => ReturnType<typeof setMetadata>) => void
}) {
  const tryOut = useProgramEditor(levelSession(levelId).program, currentAutomaton)
  return <TaskEditor level={level} edit={edit} tryOutProgram={tryOut} />
}

function nextTestCaseId(level: Level): string {
  for (let n = 2; ; n++) {
    const id = `world-${String(n)}`
    if (!level.testCases.some((tc) => tc.id === id)) return id
  }
}

export function LevelEditorPage({ levelId }: { readonly levelId: string }) {
  // Select stable references only: findLevel builds a new entry object on every call.
  const found = useLevelLibrary((s) => findLevel(s, levelId)?.level)
  const builtIn = useLevelLibrary((s) => findLevel(s, levelId)?.builtIn === true)
  const entry = found === undefined ? undefined : { level: found, builtIn }
  const rejection = useLevelLibrary((s) => s.rejection)
  const status = useLevelLibrary((s) => solvability(s, levelId))
  const [selected, setSelected] = useState('main')
  const [showVersions, setShowVersions] = useState(false)
  const edit = (fn: (level: Level) => ReturnType<typeof setMetadata>) =>
    levelLibrary().getState().editCustom(levelId, fn)

  if (entry === undefined || entry.builtIn) {
    return (
      <main className="levels-page" id="main">
        <h1>{t('create.heading')}</h1>
        <p className="notice" role="status">
          {entry?.builtIn === true ? t('levelEditor.builtInReadOnly') : t('learn.unknownLevel')}
        </p>
        {entry?.builtIn === true && (
          <button
            type="button"
            className="button primary"
            onClick={() => {
              const id = levelLibrary().getState().copyAsCustom(levelId)
              navigationStore().getState().navigate({ area: 'editLevel', levelId: id })
            }}
          >
            {t('level.copyAsCustom')}
          </button>
        )}
        <p>
          <a href={formatRoute({ area: 'create' })}>{t('levelEditor.backToList')}</a>
        </p>
      </main>
    )
  }

  const { level } = entry
  const testCase = level.testCases.find((tc) => tc.id === selected) ?? level.testCases[0]
  const base = validateLevel(level)
  // Checks that need runs of the given programs (PD-034): undefined questions, a start that solves.
  const extra = authoringDiagnostics(level)
  const report = {
    errors: [...base.errors, ...extra.filter((d) => d.severity === 'error')],
    warnings: [...base.warnings, ...extra.filter((d) => d.severity === 'warning')],
  }
  const worldName = (id: string | undefined) => {
    const word = level.acceptor?.words.findIndex((w) => w.id === id) ?? -1
    if (word >= 0) return t('acceptor.editor.wordName', { n: word + 1 })
    return level.testCases.find((tc) => tc.id === id)?.name ?? ''
  }

  return (
    <GardenSeedContext.Provider value={levelId}>
      <main className="sandbox level-editor" id="main">
        <header className="level-header">
          <p className="muted">
            <a href={formatRoute({ area: 'create' })}>{t('levelEditor.backToList')}</a>
          </p>
          <h1>{t('levelEditor.heading', { title: level.metadata.title })}</h1>
          <p className="level-meta">
            <span>{t('levelEditor.revision', { revision: level.revision })}</span>
            <span className={status === 'confirmed' ? 'badge start-badge' : 'badge warning-badge'}>
              {status === 'confirmed' ? t('learn.confirmed') : t('learn.unconfirmed')}
            </span>
          </p>
          <div className="level-actions">
            <a className="button primary" href={formatRoute({ area: 'level', levelId, view: 'task' })}>
              {t('levelEditor.tryOut')}
            </a>
            <button
              type="button"
              className="button"
              disabled={report.errors.length > 0}
              onClick={() => {
                void exportDocument({ kind: 'level', document: level }, level.metadata.title)
              }}
            >
              <Icon name="download" /> {t('levelEditor.export')}
            </button>
            <button
              type="button"
              className="tool-button"
              aria-expanded={showVersions}
              onClick={() => {
                setShowVersions(!showVersions)
              }}
            >
              <Icon name="history" />
              <span>{t('levelEditor.versions')}</span>
            </button>
          </div>
          {report.errors.length > 0 && <p className="muted">{t('create.exportBlocked')}</p>}
          {showVersions && (
            <VersionList
              kind="level"
              id={levelId}
              onRestore={(version) => {
                if ('testCases' in version) levelLibrary().getState().restoreCustom(version)
              }}
            />
          )}
        </header>

        {rejection !== undefined && (
          <div className="rejection" role="alert">
            <p>
              <strong>{formatDiagnostic(rejection).title}</strong>
            </p>
            <p>{formatDiagnostic(rejection).detail}</p>
            <button
              type="button"
              className="icon-button"
              aria-label={t('worldEditor.dismiss')}
              title={t('worldEditor.dismiss')}
              onClick={() => {
                levelLibrary().getState().dismissRejection()
              }}
            >
              <Icon name="close" />
            </button>
          </div>
        )}

        <section className="editor-card" aria-labelledby="task-edit-heading">
          <h2 id="task-edit-heading">{t('levelEditor.taskHeading')}</h2>
          <DraftField
            label={t('levelEditor.title')}
            value={level.metadata.title}
            maxLength={LIMITS.titleMaxLength}
            onCommit={(title) => edit((l) => setMetadata(l, { title }))}
          />
          <DraftField
            label={t('levelEditor.story')}
            value={level.metadata.story ?? ''}
            maxLength={LIMITS.storyMaxLength}
            onCommit={(story) => edit((l) => setMetadata(l, { story }))}
          />
          <DraftField
            label={t('levelEditor.description')}
            value={level.metadata.description}
            multiline
            maxLength={LIMITS.descriptionMaxLength}
            onCommit={(description) => edit((l) => setMetadata(l, { description }))}
          />
          <label className="field">
            <span>{t('levelEditor.mode')}</span>
            <select
              value={levelMode(level)}
              onChange={(e) => {
                const mode = e.target.value as LevelMode
                // Test worlds and example words replace each other: ask before one of them is lost.
                const changesKind = (mode === 'acceptor') !== (level.acceptor !== undefined)
                if (changesKind && !window.confirm(t('acceptor.editor.confirmKind'))) return
                // Difficulty 0 means direct control (ADR-035); keep both in step.
                edit((l) =>
                  setMetadata(
                    changesKind
                      ? setLevelKind(l, mode, t('levelEditor.mainWorldName'), createWorld(8, 8))
                      : setMode(l, mode),
                    {
                      difficulty:
                        mode === 'direct' ? 0 : l.metadata.difficulty === 0 ? 1 : l.metadata.difficulty,
                    },
                  ),
                )
              }}
            >
              <option value="program">{t('levelEditor.modeProgram')}</option>
              <option value="direct">{t('levelEditor.modeDirect')}</option>
              <option value="acceptor">{t('levelEditor.modeAcceptor')}</option>
            </select>
          </label>
          {levelMode(level) === 'program' && (
            <label className="check-chip">
              <input
                type="checkbox"
                checked={level.maxActionsPerRule === 1}
                onChange={(e) => {
                  const one = e.target.checked
                  edit((l) => setMaxActionsPerRule(l, one ? 1 : undefined))
                }}
              />
              <span>{t('levelEditor.oneActionPerRule')}</span>
            </label>
          )}
          {levelMode(level) === 'program' && <AllowedSensorsField level={level} edit={edit} />}
          <label className="field">
            <span>{t('levelEditor.difficulty')}</span>
            <select
              value={level.metadata.difficulty}
              onChange={(e) => edit((l) => setMetadata(l, { difficulty: Number(e.target.value) }))}
            >
              {(levelMode(level) === 'direct' ? [0] : [1, 2, 3, 4, 5]).map((d) => (
                <option key={d} value={d}>
                  {t('learn.difficulty', { n: d })}
                </option>
              ))}
            </select>
          </label>
          <DraftField
            label={t('levelEditor.hints')}
            value={(level.hints ?? []).join('\n')}
            multiline
            onCommit={(text) => edit((l) => setHints(l, text.split('\n')))}
          />
        </section>

        {levelMode(level) !== 'direct' && <TaskEditorFor levelId={levelId} level={level} edit={edit} />}

        {level.acceptor !== undefined && level.task?.type !== 'distinguish' && (
          <WordsEditor level={level} edit={edit} />
        )}

        {level.acceptor === undefined && (
          <section className="editor-card" aria-labelledby="worlds-edit-heading">
            <h2 id="worlds-edit-heading">{t('levelEditor.worldsHeading')}</h2>
            <ul className="test-world-list">
              {level.testCases.map((tc) => (
                <li key={tc.id} className={tc.id === testCase?.id ? 'is-selected' : ''}>
                  <label className="check-chip">
                    <input
                      type="radio"
                      name="edit-test-world"
                      checked={tc.id === testCase?.id}
                      onChange={() => {
                        setSelected(tc.id)
                      }}
                    />
                    <span>{t('levelEditor.editWorld', { world: tc.name })}</span>
                  </label>
                  <DraftField
                    label={t('levelEditor.worldName')}
                    value={tc.name}
                    maxLength={LIMITS.titleMaxLength}
                    onCommit={(name) => edit((l) => renameTestCase(l, tc.id, name))}
                  />
                  <label className="check-chip">
                    <input
                      type="radio"
                      name="main-test-world"
                      checked={tc.role === 'main'}
                      onChange={() => edit((l) => setMainTestCase(l, tc.id))}
                    />
                    <span>{t('learn.mainWorld')}</span>
                  </label>
                  <label className="check-chip">
                    <input
                      type="checkbox"
                      checked={tc.required}
                      disabled={tc.role === 'main'}
                      onChange={(e) => edit((l) => setRequired(l, tc.id, e.target.checked))}
                    />
                    <span>{t('levelEditor.required')}</span>
                  </label>
                  <label className="field inline-field">
                    <span>{t('simulation.maxSteps')}</span>
                    <input
                      type="number"
                      min={LIMITS.maxStepsMin}
                      max={LIMITS.maxStepsMax}
                      value={tc.maxSteps}
                      onChange={(e) => edit((l) => setMaxSteps(l, tc.id, Number(e.target.value)))}
                    />
                  </label>
                  <span className="details-actions">
                    <button
                      type="button"
                      className="tool-button"
                      onClick={() =>
                        edit((l) =>
                          duplicateTestCase(
                            l,
                            tc.id,
                            nextTestCaseId(l),
                            t('levelEditor.copyOf', { world: tc.name }),
                          ),
                        )
                      }
                    >
                      <span>{t('levelEditor.duplicateWorld', { world: tc.name })}</span>
                    </button>
                    <button
                      type="button"
                      className="tool-button danger"
                      disabled={tc.role === 'main'}
                      onClick={() => {
                        edit((l) => removeTestCase(l, tc.id))
                        if (selected === tc.id) setSelected('main')
                      }}
                    >
                      <Icon name="trash" />
                      <span>{t('levelEditor.removeWorld', { world: tc.name })}</span>
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="tool-button"
              onClick={() =>
                edit((l) =>
                  addTestCase(
                    l,
                    nextTestCaseId(l),
                    t('levelEditor.newWorldName', { n: l.testCases.length + 1 }),
                    createWorld(8, 8),
                  ),
                )
              }
            >
              <Icon name="plus" />
              <span>{t('levelEditor.addWorld')}</span>
            </button>
          </section>
        )}

        {testCase !== undefined && level.acceptor === undefined && (
          <div className="sandbox-grid level-world-grid">
            <WorldEditorPane
              key={`${levelId}/${testCase.id}`}
              store={testWorldEditor(levelId, testCase.id)}
            />
            <CriteriaEditor levelId={levelId} testCase={testCase} />
          </div>
        )}

        <section className="editor-card" aria-labelledby="level-check-heading">
          <h2 id="level-check-heading">{t('levelEditor.checkHeading')}</h2>
          {report.errors.length + report.warnings.length === 0 ? (
            <p className="muted">{t('levelEditor.valid')}</p>
          ) : (
            <ul>
              {[...report.errors, ...report.warnings].map((d, i) => (
                <li
                  key={`${d.code}-${String(i)}`}
                  className={d.severity === 'error' ? 'is-error' : 'is-warning'}
                >
                  <strong>{worldName(d.target.id)}</strong> {formatDiagnostic(d).detail}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </GardenSeedContext.Provider>
  )
}
