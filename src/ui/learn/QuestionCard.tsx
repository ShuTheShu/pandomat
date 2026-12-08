// „Was passiert?“ (PD-034, PD-036, ADR-098, ADR-104): one card with every question about the given
// program. „Erst alle, dann Lauf“: the learner answers all questions, one „Prüfen“ checks them
// together, and only then does the run play. „Ich weiß es nicht – zeig es mir“ plays the run without
// answers. Cells are chosen on the world itself. Results are always text.
import { useId, type ReactNode } from 'react'
import {
  DIRECTIONS,
  RUN_OUTCOMES,
  WHY_ANSWERS,
  type Automaton,
  type Direction,
  type Level,
  type Question,
} from '../../core/types'
import { STOP_STATE_ID } from '../../core/limits'
import { t, tPlural, type MessageKey } from '../../i18n'
import {
  useLevelSession,
  useProgramEditor,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
} from '../../state/hooks'
import { allAnswered, questionsOf, runUnlocked } from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { NO_STATE, parseCellAnswer } from '../../core/answers'
import { Icon, type IconName } from '../icons'
import { verdictLabel, wordText } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import { cellPosition, DIRECTION_KEYS } from '../world-editor/describe'
import '../styles/task-types.css'

/** Screen directions with an arrow, so a facing is never mistaken for a turn (PD-036). */
const DIRECTION_ICONS = {
  north: 'arrowUp',
  east: 'arrowRight',
  south: 'arrowDown',
  west: 'arrowLeft',
} as const satisfies Record<Direction, IconName>

const KIND_TEXT = {
  endCell: 'question.kind.endCell',
  endFacing: 'question.kind.endFacing',
  outcome: 'question.kind.outcome',
  endState: 'question.kind.endState',
  stateAfter: 'question.kind.stateAfter',
  steps: 'question.kind.steps',
  blossomsLeft: 'question.kind.blossomsLeft',
  failingWorld: 'question.kind.failingWorld',
  verdict: 'question.kind.verdict',
  belongs: 'question.kind.belongs',
  statesAfter: 'question.kind.statesAfter',
  runCount: 'question.kind.runCount',
  why: 'question.kind.why',
} as const satisfies Record<Question['kind'], MessageKey>

/** The four answers of „Warum?“ (PD-089), each with its verdict first. */
const WHY_TEXT = {
  someYes: 'question.why.someYes',
  everyYes: 'question.why.everyYes',
  someNotYes: 'question.why.someNotYes',
  noneYes: 'question.why.noneYes',
} as const satisfies Record<(typeof WHY_ANSWERS)[number], MessageKey>

const OUTCOME_TEXT = {
  halts: 'question.outcome.halts',
  error: 'question.outcome.error',
  neverStops: 'question.outcome.neverStops',
} as const satisfies Record<(typeof RUN_OUTCOMES)[number], MessageKey>

/** The question as a sentence, with the name of its world or its word. */
export function questionText(level: Level, q: Question): string {
  const world = level.testCases.find((tc) => tc.id === q.testCaseId)?.name ?? ''
  const entry = level.acceptor?.words.find((w) => w.id === q.testCaseId)
  const word =
    entry === undefined || level.acceptor === undefined ? '' : wordText(entry.word, level.acceptor.alphabet)
  if (q.kind === 'statesAfter' && (q.step ?? 0) === 0) return t('question.kind.statesAtStart', { word })
  // „Passt das Wort?“ (PD-081): the learner sees a pattern, not an automaton.
  if (q.kind === 'verdict' && level.task?.type === 'predict' && level.task.pattern !== undefined)
    return t('question.kind.verdictPattern', { word })
  return t(KIND_TEXT[q.kind], { world, word, step: q.step ?? 0 })
}

/** An answer in words (results, help). */
export function answerText(level: Level, program: Automaton, q: Question, answer: string): string {
  switch (q.kind) {
    case 'endCell': {
      const cell = parseCellAnswer(answer)
      return cell === undefined ? answer : cellPosition(cell)
    }
    case 'endFacing':
      return DIRECTIONS.includes(answer as never) ? t(DIRECTION_KEYS[answer as Direction]) : answer
    case 'outcome':
      return RUN_OUTCOMES.includes(answer as never)
        ? t(OUTCOME_TEXT[answer as (typeof RUN_OUTCOMES)[number]])
        : answer
    case 'endState':
    case 'stateAfter':
      return stateName(program, answer)
    case 'failingWorld':
      return answer
        .split(',')
        .map((id) => level.testCases.find((tc) => tc.id === id)?.name ?? id)
        .join(', ')
    case 'verdict':
    case 'belongs':
      return answer === 'accept' || answer === 'reject' ? verdictLabel(answer) : answer
    case 'steps':
    case 'blossomsLeft':
    case 'runCount':
      return answer
    case 'why':
      return WHY_ANSWERS.includes(answer as never)
        ? t(WHY_TEXT[answer as (typeof WHY_ANSWERS)[number]])
        : answer
    case 'statesAfter':
      return answer === NO_STATE
        ? t('question.noState')
        : answer
            .split(',')
            .map((id) => stateName(program, id))
            .join(', ')
  }
}

interface Props {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly onDebug: () => void
  /** „Feld im Garten wählen“: moves the keyboard focus to the world of the question. */
  readonly onChooseCell: () => void
}

export function QuestionCard({ level, session, program, onDebug, onChooseCell }: Props) {
  const headingId = useId()
  const questions = questionsOf(level)
  const questionId = useLevelSession(session, (s) => s.questionId)
  const answers = useLevelSession(session, (s) => s.answers)
  const checked = useLevelSession(session, (s) => s.checked)
  const revealed = useLevelSession(session, (s) => s.revealed)
  const unlocked = useLevelSession(session, runUnlocked)
  const automaton = useProgramEditor(program, currentAutomaton)
  if (questions.length === 0) return null
  const s = () => session.getState()
  const open = questions.filter((q) => (answers[q.id] ?? '').trim() === '').length
  const ready = allAnswered(level, answers)
  const results = questions.flatMap((q) => {
    const r = checked[q.id]
    return r === undefined ? [] : [{ q, r }]
  })
  const right = results.filter((x) => x.r.correct).length
  const wrongRun = results.some((x) => !x.r.correct && x.q.kind !== 'belongs' && x.q.kind !== 'failingWorld')
  const given = level.task?.type === 'predict' && level.task.program !== undefined
  const manyGardens = new Set(questions.map((q) => q.testCaseId)).size > 1
  const select = (id: string) => {
    if (s().questionId !== id) s().selectQuestion(id)
  }
  // Word questions each show their own bed: after an answer the next open question becomes the one
  // worked on, so the garden never shows the word of the question before (tester feedback).
  const advanceAfter = (index: number) => {
    const given = s().answers
    const isOpen = (q: Question) => (given[q.id] ?? '').trim() === ''
    const next = questions.slice(index + 1).find(isOpen) ?? questions.slice(0, index).find(isOpen)
    if (next !== undefined) select(next.id)
  }

  return (
    <section className="question-card" aria-labelledby={headingId} data-guide="question">
      <h2 id={headingId}>{t(given ? 'question.cardHeading' : 'question.cardHeadingByHand')}</h2>
      <p className="muted">{tPlural(given ? 'question.intro' : 'question.introByHand', questions.length)}</p>
      {/* role="list": the list stays a list for screen readers without visible markers. */}
      <ol className="question-list" role="list">
        {questions.map((q, i) => {
          const result = checked[q.id]
          // A new garden gets a line of its own, numbered like its tab (tester feedback #8: the
          // third question of „Was passiert?“ suddenly asked about another garden).
          const garden = level.testCases.findIndex((tc) => tc.id === q.testCaseId)
          const gardenChanges =
            manyGardens && garden >= 0 && (i === 0 || questions[i - 1]?.testCaseId !== q.testCaseId)
          const status = result === undefined ? '' : result.correct ? ' is-correct' : ' is-wrong'
          return (
            <li
              key={q.id}
              className={`question-item${q.id === questionId ? ' is-active' : ''}${status}`}
              // Working on a question shows its world, so a tap there answers this question.
              onFocus={() => {
                select(q.id)
              }}
            >
              {gardenChanges && (
                <p className="question-garden">
                  <Icon name="grid" />
                  {t('question.garden', {
                    n: garden + 1,
                    world: level.testCases[garden]?.name ?? '',
                  })}
                </p>
              )}
              <AnswerInput
                level={level}
                automaton={automaton}
                question={q}
                n={i + 1}
                answer={answers[q.id] ?? ''}
                onChange={(value) => {
                  select(q.id)
                  s().setAnswer(q.id, value)
                  if (q.kind === 'belongs' || q.kind === 'verdict' || q.kind === 'why') advanceAfter(i)
                }}
                onChooseCell={() => {
                  select(q.id)
                  onChooseCell()
                }}
              />
              {result !== undefined && (
                <p className={`question-item-result ${result.correct ? 'is-pass' : 'is-fail'}`}>
                  <Icon name={result.correct ? 'check' : 'cross'} />{' '}
                  {result.correct ? t('question.correct') : t('question.notYet')}
                </p>
              )}
            </li>
          )
        })}
      </ol>
      <div className="question-actions">
        <button
          type="button"
          className="button primary"
          data-guide="checkAnswer"
          disabled={!ready}
          aria-describedby={ready ? undefined : `${headingId}-hint`}
          onClick={() => {
            s().checkAnswers()
          }}
        >
          <Icon name="check" />
          <span>{t('question.check')}</span>
        </button>
        {!unlocked && given && (
          <button
            type="button"
            className="tool-button"
            data-guide="revealAnswer"
            onClick={() => {
              s().revealRun()
            }}
          >
            <Icon name="play" />
            <span>{t('question.reveal')}</span>
          </button>
        )}
        {!ready && (
          <p className="muted" id={`${headingId}-hint`}>
            {tPlural('question.openHint', open)}
          </p>
        )}
      </div>
      <div className="question-result" role="status" aria-live="polite">
        {results.length === questions.length && right === questions.length && (
          <p className="result-title is-pass">
            <Icon name="check" /> {t('question.allCorrect')}
          </p>
        )}
        {results.length > 0 && right < results.length && (
          <>
            <p className="result-title is-fail">
              <Icon name="cross" /> {t('question.someWrong', { right, total: questions.length })}
            </p>
            <p>{given ? t('question.tryAgain') : t('question.tryAgainNoRun')}</p>
            {wrongRun && given && (
              <button type="button" className="tool-button" data-guide="debug" onClick={onDebug}>
                <Icon name="stepForward" />
                <span>{t('question.debug')}</span>
              </button>
            )}
          </>
        )}
        {results.length === 0 && revealed && <p className="muted">{t('question.revealed')}</p>}
      </div>
    </section>
  )
}

interface InputProps {
  readonly level: Level
  readonly automaton: Automaton
  readonly question: Question
  readonly answer: string
  readonly onChange: (answer: string) => void
  readonly onChooseCell: () => void
  /** Position of the question on the card, from 1. */
  readonly n: number
}

/** The input that fits the kind of question: the world, radio buttons, a select, check boxes or a number. */
function AnswerInput({ level, automaton, question: q, answer, onChange, onChooseCell, n }: InputProps) {
  const id = useId()
  const text = questionText(level, q)
  // The list announces the number; the badge shows it.
  const badge = (
    <span className="question-badge" aria-hidden="true">
      {n}
    </span>
  )
  const radios = (options: readonly { value: string; label: string; icon?: IconName }[]) => (
    <fieldset className="question-options">
      <legend className="question-text">
        {badge}
        {text}
      </legend>
      {options.map((o) => (
        <label key={o.value} className="check-chip">
          <input
            type="radio"
            name={id}
            value={o.value}
            checked={answer === o.value}
            onChange={() => {
              onChange(o.value)
            }}
          />
          {o.icon !== undefined && <Icon name={o.icon} />}
          {o.label}
        </label>
      ))}
    </fieldset>
  )
  switch (q.kind) {
    case 'endCell':
      return (
        <CellPick
          text={text}
          badge={badge}
          chosen={parseCellAnswer(answer) !== undefined}
          onChoose={onChooseCell}
        />
      )
    case 'endFacing':
      return radios(
        DIRECTIONS.map((d) => ({ value: d, label: t(DIRECTION_KEYS[d]), icon: DIRECTION_ICONS[d] })),
      )
    case 'outcome':
      return radios(RUN_OUTCOMES.map((o) => ({ value: o, label: t(OUTCOME_TEXT[o]) })))
    case 'verdict':
    case 'belongs':
      return radios((['accept', 'reject'] as const).map((v) => ({ value: v, label: verdictLabel(v) })))
    case 'why':
      return radios(WHY_ANSWERS.map((w) => ({ value: w, label: t(WHY_TEXT[w]) })))
    case 'endState':
    case 'stateAfter':
      return (
        <div className="question-options">
          <label className="field" htmlFor={id}>
            <span className="question-text">
              {badge}
              {text}
            </span>
          </label>
          <select
            id={id}
            value={answer}
            onChange={(e) => {
              onChange(e.target.value)
            }}
          >
            <option value="">{t('question.choose')}</option>
            {[...automaton.states.map((st) => st.id), STOP_STATE_ID].map((sid) => (
              <option key={sid} value={sid}>
                {stateName(automaton, sid)}
              </option>
            ))}
          </select>
        </div>
      )
    case 'steps':
    case 'blossomsLeft':
    case 'runCount':
      return (
        <div className="question-options">
          <label className="field" htmlFor={id}>
            <span className="question-text">
              {badge}
              {text}
            </span>
          </label>
          <input
            id={id}
            className="question-number"
            type="number"
            inputMode="numeric"
            min={0}
            max={10000}
            value={answer}
            aria-label={`${text} ${t('question.number')}`}
            onChange={(e) => {
              onChange(e.target.value)
            }}
          />
        </div>
      )
    case 'failingWorld': {
      const chosen = new Set(answer === '' ? [] : answer.split(','))
      return (
        <fieldset className="question-options">
          <legend className="question-text">
            {badge}
            {text}
          </legend>
          {level.testCases.map((tc) => (
            <label key={tc.id} className="check-chip">
              <input
                type="checkbox"
                checked={chosen.has(tc.id)}
                onChange={(e) => {
                  const next = new Set(chosen)
                  if (e.target.checked) next.add(tc.id)
                  else next.delete(tc.id)
                  onChange(
                    level.testCases
                      .filter((x) => next.has(x.id))
                      .map((x) => x.id)
                      .join(','),
                  )
                }}
              />
              {tc.name}
            </label>
          ))}
        </fieldset>
      )
    }
    case 'statesAfter': {
      // A set of states (PD-079): one check box per state, and „Kein Zustand“ for the empty set.
      const chosen = new Set(answer === '' || answer === NO_STATE ? [] : answer.split(','))
      const toggle = (sid: string, on: boolean) => {
        const next = new Set(chosen)
        if (on) next.add(sid)
        else next.delete(sid)
        // No box ticked is no answer yet; the empty set is its own box.
        onChange(
          automaton.states
            .map((st) => st.id)
            .filter((x) => next.has(x))
            .join(','),
        )
      }
      return (
        <fieldset className="question-options">
          <legend className="question-text">
            {badge}
            {text}
          </legend>
          {automaton.states.map((st) => (
            <label key={st.id} className="check-chip">
              <input
                type="checkbox"
                checked={chosen.has(st.id)}
                onChange={(e) => {
                  toggle(st.id, e.target.checked)
                }}
              />
              {stateName(automaton, st.id)}
            </label>
          ))}
          <label className="check-chip">
            <input
              type="checkbox"
              checked={answer === NO_STATE}
              onChange={(e) => {
                onChange(e.target.checked ? NO_STATE : '')
              }}
            />
            {t('question.noState')}
          </label>
        </fieldset>
      )
    }
  }
}

/**
 * „Auf welchem Feld …?“ (PD-036): answered by a tap on the world, without coordinates. The button is
 * the keyboard way: it moves the focus to the world, where arrow keys and Enter choose the cell.
 */
function CellPick({
  text,
  badge,
  chosen,
  onChoose,
}: {
  readonly text: string
  readonly badge: ReactNode
  readonly chosen: boolean
  readonly onChoose: () => void
}) {
  const id = useId()
  return (
    <fieldset className="question-options" aria-describedby={`${id}-state`}>
      <legend className="question-text">
        {badge}
        {text}
      </legend>
      <p className={`question-cell-state${chosen ? ' is-chosen' : ''}`} id={`${id}-state`}>
        <Icon name={chosen ? 'check' : 'pointer'} />{' '}
        {chosen ? t('question.cellChosen') : t('question.pickHint')}
      </p>
      <button type="button" className="tool-button" data-guide="pickCell" onClick={onChoose}>
        <Icon name="pointer" />
        <span>{t('question.pickOnWorld')}</span>
      </button>
    </fieldset>
  )
}
