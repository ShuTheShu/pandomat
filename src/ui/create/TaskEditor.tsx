// „Art der Aufgabe“ (kind of task) in „Level erstellen“ (PD-034, concept §5.5): the kind of task, the given programs
// (taken over from saved projects), locks, the state limit, the split tool, questions with their live
// answers and the two acceptors of a comparison with their live result. With several runs (PD-079):
// trying the runs while answering, and the automaton to convert beside a build task. With patterns
// (PD-081): „Muster schreiben“, a pattern beside a build task, and patterns instead of the given
// programs of „Was passiert?“ and „Gleich oder verschieden?“.
import { useId } from 'react'
import {
  addQuestion,
  removeQuestion,
  setBuildPattern,
  setDistinguishName,
  setFromLevel,
  setGiven,
  setGivenTable,
  setLocks,
  setMaxStates,
  setOfferSplit,
  setStartProgram,
  setTaskChoice,
  setTaskPatterns,
  setTaskProgram,
  setFindAll,
  setJumpTable,
  setShowRuns,
  setTryRuns,
  updateQuestion,
  type BuildPatternRole,
  type LevelEdit,
  type TaskChoice,
} from '../../core/level-commands'
import { testCasesOf } from '../../core/level'
import { isJump } from '../../core/nfa'
import {
  EDIT_KINDS,
  QUESTION_KINDS,
  levelMode,
  taskType,
  type Automaton,
  type EditKind,
  type Level,
  type Question,
} from '../../core/types'
import { formatDiagnostic, t, type MessageKey } from '../../i18n'
import { useLevelLibrary, useProjects } from '../../state/hooks'
import { sortedProjects } from '../../state/projects'
import { distinguishAnswer, programChoices, questionAnswer } from '../../state/task-authoring'
import { Icon } from '../icons'
import { wordText } from '../program/acceptor-labels'
import { answerText } from '../learn/QuestionCard'
import { DraftField } from './DraftField'
import { PatternField } from './PatternField'

const ROLE_TEXT = {
  write: 'levelEditor.pattern.write',
  given: 'levelEditor.pattern.given',
} as const satisfies Record<BuildPatternRole, MessageKey>

/** The first pattern when an author turns patterns on; edited at once. */
const FIRST_PATTERNS = { predict: ['(BL)*'], distinguish: ['(BL)*', 'BL*'] } as const

const CHOICE_TEXT = {
  build: 'levelEditor.task.build',
  fix: 'levelEditor.task.fix',
  complete: 'levelEditor.task.complete',
  continue: 'levelEditor.task.continue',
  predict: 'levelEditor.task.predict',
  distinguish: 'levelEditor.task.distinguish',
  findRun: 'levelEditor.task.findRun',
  stateTable: 'levelEditor.task.stateTable',
  followRun: 'levelEditor.task.followRun',
} as const satisfies Record<TaskChoice, MessageKey>

const EDIT_KIND_TEXT = {
  addStates: 'task.editKind.addStates',
  removeStates: 'task.editKind.removeStates',
  sensors: 'task.editKind.sensors',
  addRules: 'task.editKind.addRules',
  removeRules: 'task.editKind.removeRules',
  conditions: 'task.editKind.conditions',
  actions: 'task.editKind.actions',
  targets: 'task.editKind.targets',
  accepting: 'task.editKind.accepting',
  jumps: 'task.editKind.jumps',
} as const satisfies Record<EditKind, MessageKey>

const KIND_TEXT = {
  endCell: 'levelEditor.task.kind.endCell',
  endFacing: 'levelEditor.task.kind.endFacing',
  outcome: 'levelEditor.task.kind.outcome',
  endState: 'levelEditor.task.kind.endState',
  stateAfter: 'levelEditor.task.kind.stateAfter',
  steps: 'levelEditor.task.kind.steps',
  blossomsLeft: 'levelEditor.task.kind.blossomsLeft',
  failingWorld: 'levelEditor.task.kind.failingWorld',
  verdict: 'levelEditor.task.kind.verdict',
  belongs: 'levelEditor.task.kind.belongs',
  statesAfter: 'levelEditor.task.kind.statesAfter',
  runCount: 'levelEditor.task.kind.runCount',
  why: 'levelEditor.task.kind.why',
} as const satisfies Record<Question['kind'], MessageKey>

const ACCEPTOR_KINDS = new Set<Question['kind']>(['verdict', 'belongs', 'statesAfter', 'runCount', 'why'])
/** Questions about several runs (PD-079, PD-089): only for a nondeterministic level. */
const NONDETERMINISTIC_KINDS = new Set<Question['kind']>(['statesAfter', 'runCount', 'why'])

export function taskChoiceOf(level: Level): TaskChoice {
  const type = taskType(level)
  return type === 'build' ? (level.start?.purpose ?? 'build') : type
}

interface Props {
  readonly level: Level
  readonly edit: (fn: (level: Level) => LevelEdit) => void
  /** The program a new start program or question begins with: the one in „Ausprobieren“. */
  readonly tryOutProgram: Automaton
}

const done = (level: Level): LevelEdit => ({ ok: true, level })

export function TaskEditor({ level, edit, tryOutProgram }: Props) {
  const headingId = useId()
  const choice = taskChoiceOf(level)
  const acceptor = levelMode(level) === 'acceptor'
  const choices: TaskChoice[] = [
    'build',
    'fix',
    'complete',
    'continue',
    'predict',
    ...(acceptor ? (['distinguish', 'findRun', 'stateTable', 'followRun'] as const) : []),
  ]
  const set = (fn: (l: Level) => Level) => {
    edit((l) => done(fn(l)))
  }
  return (
    <section className="editor-card task-editor" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('levelEditor.task.heading')}</h2>
      <label className="field">
        <span>{t('levelEditor.task.choice')}</span>
        <select
          value={choice}
          onChange={(e) => {
            const next = e.target.value as TaskChoice
            const loses = choice !== 'build' && next !== choice
            if (loses && !window.confirm(t('levelEditor.task.confirmChange'))) return
            set((l) => setTaskChoice(l, next, tryOutProgram))
          }}
        >
          {choices.map((c) => (
            <option key={c} value={c}>
              {t(CHOICE_TEXT[c])}
            </option>
          ))}
        </select>
      </label>
      {level.start !== undefined && (
        <>
          <ProgramPicker
            level={level}
            label={t('levelEditor.task.startProgram')}
            program={level.start.automaton}
            onPick={(a) => {
              set((l) => setStartProgram(l, a))
            }}
          />
          {level.start.purpose === 'continue' && <FromLevel level={level} set={set} />}
          <Locks level={level} set={set} />
        </>
      )}
      {taskType(level) === 'build' && levelMode(level) !== 'direct' && (
        <Options level={level} edit={edit} set={set} />
      )}
      {acceptor && taskType(level) === 'build' && <Given level={level} set={set} />}
      {acceptor && taskType(level) === 'build' && <BuildPattern level={level} set={set} choice={choice} />}
      {acceptor && (level.task?.type === 'predict' || level.task?.type === 'distinguish') && (
        <ShowPatterns level={level} set={set} />
      )}
      {level.task?.type === 'predict' && (
        <>
          {level.task.pattern !== undefined ? (
            <PatternField
              label={t('levelEditor.pattern.shown')}
              value={level.task.pattern}
              alphabet={level.acceptor?.alphabet ?? []}
              onCommit={(text) => {
                set((l) => setTaskPatterns(l, [text], t('pattern.startState')))
              }}
            />
          ) : (
            <ProgramPicker
              level={level}
              label={t('levelEditor.task.givenProgram')}
              program={level.task.program}
              onPick={(a) => {
                set((l) => setTaskProgram(l, a))
              }}
            />
          )}
          {level.acceptor?.nondeterminism !== undefined && (
            <label className="check-chip">
              <input
                type="checkbox"
                checked={level.acceptor.tryRuns === true}
                onChange={(e) => {
                  const on = e.target.checked
                  set((l) => setTryRuns(l, on))
                }}
              />
              <span>{t('levelEditor.task.tryRuns')}</span>
            </label>
          )}
          <Questions level={level} edit={edit} set={set} />
        </>
      )}
      {level.task?.type === 'distinguish' && <Distinguish level={level} set={set} />}
      {level.task?.type === 'findRun' && (
        <label className="check-chip">
          <input
            type="checkbox"
            checked={level.task.all === true}
            onChange={(e) => {
              const on = e.target.checked
              set((l) => setFindAll(l, on))
            }}
          />
          <span>{t('levelEditor.task.findAll')}</span>
        </label>
      )}
      {level.task?.type === 'stateTable' &&
        level.acceptor?.nondeterminism === 'jumps' &&
        level.task.program.transitions.some(isJump) && (
          <label className="check-chip">
            <input
              type="checkbox"
              checked={level.task.table === 'jumps'}
              onChange={(e) => {
                const on = e.target.checked
                set((l) => setJumpTable(l, on))
              }}
            />
            <span>{t('levelEditor.task.jumpTable')}</span>
          </label>
        )}
      {level.task?.type === 'followRun' && level.acceptor?.nondeterminism !== undefined && (
        <label className="check-chip">
          <input
            type="checkbox"
            checked={level.task.showRuns === true}
            onChange={(e) => {
              const on = e.target.checked
              set((l) => setShowRuns(l, on))
            }}
          />
          <span>{t('levelEditor.task.showRuns')}</span>
        </label>
      )}
      {(level.task?.type === 'findRun' ||
        level.task?.type === 'stateTable' ||
        level.task?.type === 'followRun') && (
        <ProgramPicker
          level={level}
          label={t('levelEditor.task.givenProgram')}
          program={level.task.program}
          onPick={(a) => {
            set((l) => setTaskProgram(l, a))
          }}
        />
      )}
    </section>
  )
}

function ProgramPicker({
  level,
  label,
  program,
  onPick,
}: {
  readonly level: Level
  readonly label: string
  readonly program: Automaton | undefined
  readonly onPick: (automaton: Automaton) => void
}) {
  const id = useId()
  const projects = useProjects((s) => s.projects)
  const options = programChoices(sortedProjects({ projects, activeSandboxId: undefined }), level)
  return (
    <div className="field">
      <span className="field-label">
        <strong>{label}</strong>
        {program !== undefined && (
          <>
            {' '}
            {t('levelEditor.task.programSummary', {
              states: program.states.length,
              rules: program.transitions.length,
            })}
          </>
        )}
      </span>
      {options.length === 0 ? (
        <p className="muted">{t('levelEditor.task.takeOverNone')}</p>
      ) : (
        <label htmlFor={id}>
          {t('levelEditor.task.takeOver')}{' '}
          <select
            id={id}
            value=""
            onChange={(e) => {
              const picked = options.find((o) => o.id === e.target.value)
              if (picked !== undefined) onPick(picked.automaton)
            }}
          >
            <option value="">{t('levelEditor.task.choose')}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}

/** The automaton to convert, read-only beside the task (PD-079): taken over from a saved project. */
function Given({ level, set }: { readonly level: Level; readonly set: (fn: (l: Level) => Level) => void }) {
  const given = level.acceptor?.given
  return (
    <>
      <ProgramPicker
        level={level}
        label={t('levelEditor.task.given')}
        program={given}
        onPick={(a) => {
          set((l) => setGiven(l, a))
        }}
      />
      {given !== undefined && (
        <label className="check-chip">
          <input
            type="checkbox"
            checked={level.acceptor?.givenTable !== undefined}
            onChange={(e) => {
              const on = e.target.checked
              set((l) => setGivenTable(l, on))
            }}
          />
          <span>{t('levelEditor.givenTable')}</span>
        </label>
      )}
      {given !== undefined && level.acceptor?.givenTable !== undefined && given.transitions.some(isJump) && (
        <label className="check-chip">
          <input
            type="checkbox"
            checked={level.acceptor.givenTable === 'jumps'}
            onChange={(e) => {
              const jumps = e.target.checked
              set((l) => setGivenTable(l, jumps ? 'jumps' : true))
            }}
          />
          <span>{t('levelEditor.givenJumpTable')}</span>
        </label>
      )}
      {given !== undefined && level.acceptor?.givenTable !== undefined && (
        <p className="muted">
          {t(
            level.acceptor.givenTable === 'jumps'
              ? 'levelEditor.givenJumpTableNote'
              : 'levelEditor.givenTableNote',
          )}
        </p>
      )}
      {given === undefined ? (
        <p className="muted">{t('levelEditor.task.givenNone')}</p>
      ) : (
        <button
          type="button"
          className="tool-button"
          onClick={() => {
            set((l) => setGiven(l, undefined))
          }}
        >
          <Icon name="trash" />
          <span>{t('levelEditor.task.removeGiven')}</span>
        </button>
      )}
    </>
  )
}

function FromLevel({
  level,
  set,
}: {
  readonly level: Level
  readonly set: (fn: (l: Level) => Level) => void
}) {
  // Stable references only: a new array per call would make React render forever.
  const builtIn = useLevelLibrary((s) => s.builtIn)
  const custom = useLevelLibrary((s) => s.custom)
  const same = [...builtIn, ...custom].filter(
    (l) => l.id !== level.id && levelMode(l) === levelMode(level) && taskType(l) === 'build',
  )
  return (
    <label className="field">
      <span>{t('levelEditor.task.fromLevel')}</span>
      <select
        value={level.start?.fromLevel ?? ''}
        onChange={(e) => {
          const from = e.target.value
          if (from !== '') set((l) => setFromLevel(l, from))
        }}
      >
        <option value="">{t('levelEditor.task.fromLevelNone')}</option>
        {same.map((l) => (
          <option key={l.id} value={l.id}>
            {l.metadata.title}
          </option>
        ))}
      </select>
    </label>
  )
}

function Locks({ level, set }: { readonly level: Level; readonly set: (fn: (l: Level) => Level) => void }) {
  const locks = level.locks ?? {}
  const editable = locks.editable ?? []
  const start = level.start?.automaton
  return (
    <>
      <fieldset className="field check-group">
        <legend>{t('levelEditor.task.editable')}</legend>
        {EDIT_KINDS.filter((kind) => kind !== 'jumps' || level.acceptor?.nondeterminism === 'jumps').map(
          (kind) => (
            <label key={kind} className="check-chip">
              <input
                type="checkbox"
                checked={editable.includes(kind)}
                onChange={(e) => {
                  const next = e.target.checked ? [...editable, kind] : editable.filter((k) => k !== kind)
                  const ordered = EDIT_KINDS.filter((k) => next.includes(k))
                  const rest = {
                    ...(locks.lockedStates === undefined ? {} : { lockedStates: locks.lockedStates }),
                    ...(locks.lockedRules === undefined ? {} : { lockedRules: locks.lockedRules }),
                  }
                  set((l) => setLocks(l, ordered.length === 0 ? rest : { ...rest, editable: ordered }))
                }}
              />
              <span>{t(EDIT_KIND_TEXT[kind])}</span>
            </label>
          ),
        )}
      </fieldset>
      {start !== undefined && (
        <fieldset className="field check-group">
          <legend>{t('levelEditor.task.lockStates')}</legend>
          {start.states.map((st) => (
            <label key={st.id} className="check-chip">
              <input
                type="checkbox"
                checked={locks.lockedStates?.includes(st.id) === true}
                onChange={(e) => {
                  const current = locks.lockedStates ?? []
                  const lockedStates = e.target.checked
                    ? [...current, st.id]
                    : current.filter((x) => x !== st.id)
                  set((l) => setLocks(l, { ...locks, lockedStates }))
                }}
              />
              <Icon name="lock" />
              <span>{t('levelEditor.task.lockState', { state: st.name })}</span>
            </label>
          ))}
        </fieldset>
      )}
    </>
  )
}

function Options({
  level,
  edit,
  set,
}: {
  readonly level: Level
  readonly edit: Props['edit']
  readonly set: (fn: (l: Level) => Level) => void
}) {
  return (
    <>
      <DraftField
        label={t('levelEditor.task.maxStates')}
        value={level.maxStates === undefined ? '' : String(level.maxStates)}
        maxLength={2}
        onCommit={(text) => {
          const trimmed = text.trim()
          edit((l) => setMaxStates(l, trimmed === '' ? undefined : Number(trimmed)))
        }}
      />
      {levelMode(level) === 'program' && (
        <label className="check-chip">
          <input
            type="checkbox"
            checked={level.offerSplit !== false}
            onChange={(e) => {
              const offer = e.target.checked
              set((l) => setOfferSplit(l, offer))
            }}
          />
          <span>{t('levelEditor.task.offerSplit')}</span>
        </label>
      )}
    </>
  )
}

function nextQuestionId(questions: readonly Question[]): string {
  for (let n = 1; ; n++) if (!questions.some((q) => q.id === `q${String(n)}`)) return `q${String(n)}`
}

function Questions({
  level,
  edit,
  set,
}: {
  readonly level: Level
  readonly edit: Props['edit']
  readonly set: (fn: (l: Level) => Level) => void
}) {
  const questions = level.task?.type === 'predict' ? level.task.questions : []
  const program = level.task?.type === 'predict' ? level.task.program : undefined
  const acceptor = levelMode(level) === 'acceptor'
  const severalRuns = level.acceptor?.nondeterminism !== undefined
  // „Warum?“ asks about the runs of an automaton, which a pattern level does not show (PD-089).
  const pattern = level.task?.type === 'predict' && level.task.pattern !== undefined
  const kinds = QUESTION_KINDS.filter(
    (k) =>
      ACCEPTOR_KINDS.has(k) === acceptor &&
      (severalRuns || !NONDETERMINISTIC_KINDS.has(k)) &&
      !(k === 'why' && pattern),
  )
  const worlds = testCasesOf(level)
  const worldName = (id: string) => {
    const word = level.acceptor?.words.find((w) => w.id === id)
    if (word !== undefined && level.acceptor !== undefined)
      return wordText(word.word, level.acceptor.alphabet)
    return worlds.find((w) => w.id === id)?.name ?? id
  }
  const firstWorld = worlds[0]?.id
  return (
    <div className="task-questions">
      <h3>{t('levelEditor.task.questions')}</h3>
      <ol>
        {questions.map((q, i) => {
          const expected = questionAnswer(level, q)
          const change = (patch: Partial<Question>) => {
            const merged = { ...q, ...patch }
            const next: Question = {
              id: merged.id,
              kind: merged.kind,
              ...(merged.kind === 'failingWorld'
                ? {}
                : { testCaseId: merged.testCaseId ?? firstWorld ?? '' }),
              ...(merged.kind === 'stateAfter' ? { step: merged.step ?? 1 } : {}),
              ...(merged.kind === 'statesAfter' ? { step: merged.step ?? 0 } : {}),
            }
            set((l) => updateQuestion(l, next))
          }
          return (
            <li key={q.id} className="task-question">
              <label className="field">
                <span>{t('levelEditor.task.questionKind', { n: i + 1 })}</span>
                <select
                  value={q.kind}
                  onChange={(e) => {
                    change({ kind: e.target.value as Question['kind'] })
                  }}
                >
                  {kinds.map((k) => (
                    <option key={k} value={k}>
                      {t(KIND_TEXT[k])}
                    </option>
                  ))}
                </select>
              </label>
              {q.kind !== 'failingWorld' && (
                <label className="field">
                  <span>{t('levelEditor.task.questionWorld', { n: i + 1 })}</span>
                  <select
                    value={q.testCaseId ?? ''}
                    onChange={(e) => {
                      change({ testCaseId: e.target.value })
                    }}
                  >
                    {worlds.map((w) => (
                      <option key={w.id} value={w.id}>
                        {worldName(w.id)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {q.kind === 'stateAfter' && (
                <label className="field inline-field">
                  <span>{t('levelEditor.task.questionStep', { n: i + 1 })}</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={q.step ?? 1}
                    onChange={(e) => {
                      change({ step: Math.max(1, Math.min(30, Number(e.target.value) || 1)) })
                    }}
                  />
                </label>
              )}
              {q.kind === 'statesAfter' && (
                <label className="field inline-field">
                  <span>{t('levelEditor.task.questionSymbols', { n: i + 1 })}</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={q.step ?? 0}
                    onChange={(e) => {
                      change({ step: Math.max(0, Math.min(30, Number(e.target.value) || 0)) })
                    }}
                  />
                </label>
              )}
              <p className={expected.ok ? 'muted' : 'is-error'}>
                {expected.ok
                  ? t('levelEditor.task.answer', {
                      answer: answerText(level, program ?? emptyProgram, q, expected.answer),
                    })
                  : formatDiagnostic(expected.diagnostic).detail}
              </p>
              <button
                type="button"
                className="tool-button danger"
                disabled={questions.length <= 1}
                onClick={() => {
                  set((l) => removeQuestion(l, q.id))
                }}
              >
                <Icon name="trash" />
                <span>{t('levelEditor.task.removeQuestion', { n: i + 1 })}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <button
        type="button"
        className="tool-button"
        disabled={questions.length >= 10}
        onClick={() => {
          const kind = kinds[0] ?? 'endCell'
          edit((l) =>
            addQuestion(l, {
              id: nextQuestionId(questions),
              kind,
              ...(firstWorld === undefined ? {} : { testCaseId: firstWorld }),
            }),
          )
        }}
      >
        <Icon name="plus" />
        <span>{t('levelEditor.task.addQuestion')}</span>
      </button>
    </div>
  )
}

const emptyProgram: Automaton = { startStateId: 'STOP', states: [], transitions: [] }

function Distinguish({
  level,
  set,
}: {
  readonly level: Level
  readonly set: (fn: (l: Level) => Level) => void
}) {
  if (level.task?.type !== 'distinguish' || level.acceptor === undefined) return null
  const { programs, names, patterns } = level.task
  const answer = distinguishAnswer(level)
  const alphabet = level.acceptor.alphabet
  return (
    <div className="task-distinguish">
      {([0, 1] as const).map((i) => (
        <div key={i} className="task-distinguish-side">
          <DraftField
            label={t('levelEditor.task.name', { n: i + 1 })}
            value={names[i]}
            maxLength={40}
            onCommit={(name) => {
              set((l) => setDistinguishName(l, i, name))
            }}
          />
          {patterns !== undefined ? (
            <PatternField
              label={t('levelEditor.pattern.shownN', { n: i + 1 })}
              value={patterns[i]}
              alphabet={alphabet}
              onCommit={(text) => {
                const next = i === 0 ? ([text, patterns[1]] as const) : ([patterns[0], text] as const)
                set((l) => setTaskPatterns(l, next, t('pattern.startState')))
              }}
            />
          ) : (
            <ProgramPicker
              level={level}
              label={t('levelEditor.task.programN', { n: i + 1 })}
              program={programs[i]}
              onPick={(a) => {
                set((l) => setTaskProgram(l, a, i))
              }}
            />
          )}
        </div>
      ))}
      {answer !== undefined && (
        <p className="muted" role="status">
          {answer.kind === 'same'
            ? t('levelEditor.task.same')
            : t('levelEditor.task.shortest', { word: wordText(answer.word, alphabet) })}
        </p>
      )}
    </div>
  )
}

/** The pattern of a build task (PD-081): none, „Muster schreiben“ (plain build only) or beside the task. */
function BuildPattern({
  level,
  set,
  choice,
}: {
  readonly level: Level
  readonly set: (fn: (l: Level) => Level) => void
  readonly choice: TaskChoice
}) {
  const spec = level.acceptor
  if (spec === undefined) return null
  const role: BuildPatternRole | undefined =
    spec.writePattern !== undefined ? 'write' : spec.givenPattern !== undefined ? 'given' : undefined
  const text = spec.writePattern ?? spec.givenPattern ?? ''
  const roles: readonly BuildPatternRole[] = choice === 'build' ? ['write', 'given'] : ['given']
  return (
    <div className="task-pattern">
      <label className="field">
        <span>{t('levelEditor.pattern.role')}</span>
        <select
          value={role ?? 'none'}
          onChange={(e) => {
            const next = roles.find((r) => r === e.target.value)
            set((l) => setBuildPattern(l, next, text === '' ? FIRST_PATTERNS.predict[0] : text))
          }}
        >
          <option value="none">{t('levelEditor.pattern.none')}</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {t(ROLE_TEXT[r])}
            </option>
          ))}
        </select>
      </label>
      {role !== undefined && (
        <>
          <PatternField
            label={t(role === 'write' ? 'levelEditor.pattern.reference' : 'levelEditor.pattern.besideTask')}
            value={text}
            alphabet={spec.alphabet}
            onCommit={(next) => {
              set((l) => setBuildPattern(l, role, next))
            }}
          />
          <p className="muted">
            {t(role === 'write' ? 'levelEditor.pattern.writeNote' : 'levelEditor.pattern.givenNote')}
          </p>
        </>
      )}
    </div>
  )
}

/** „Muster statt Automat zeigen“ (PD-081): the given programs become the position automata of patterns. */
function ShowPatterns({
  level,
  set,
}: {
  readonly level: Level
  readonly set: (fn: (l: Level) => Level) => void
}) {
  const task = level.task
  if (task?.type !== 'predict' && task?.type !== 'distinguish') return null
  const on = task.type === 'predict' ? task.pattern !== undefined : task.patterns !== undefined
  return (
    <label className="check-chip">
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          const checked = e.target.checked
          set((l) =>
            setTaskPatterns(
              l,
              checked
                ? task.type === 'predict'
                  ? FIRST_PATTERNS.predict
                  : FIRST_PATTERNS.distinguish
                : undefined,
              t('pattern.startState'),
            ),
          )
        }}
      />
      <span>{t('levelEditor.pattern.showInstead')}</span>
    </label>
  )
}
