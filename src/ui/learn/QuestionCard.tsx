// „Was passiert?“ (PD-034, ADR-098): one card per question about the given program. „Prüfen“ is
// enabled once an answer is entered; it shows the result and plays the run of the question's world.
// „Ich weiß es nicht – zeig es mir“ plays the run without an answer. Results are always text.
import { useId, useState } from 'react'
import { DIRECTIONS, RUN_OUTCOMES, type Automaton, type Level, type Question } from '../../core/types'
import { STOP_STATE_ID } from '../../core/limits'
import { t, type MessageKey } from '../../i18n'
import {
  useLevelSession,
  useProgramEditor,
  type LevelSessionStoreApi,
  type ProgramEditorStoreApi,
} from '../../state/hooks'
import { questionsOf } from '../../state/level-session'
import { currentAutomaton } from '../../state/program-editor'
import { parseCellAnswer } from '../../core/answers'
import { Icon } from '../icons'
import { verdictLabel, wordText } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import '../styles/task-types.css'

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
} as const satisfies Record<Question['kind'], MessageKey>

const OUTCOME_TEXT = {
  halts: 'question.outcome.halts',
  error: 'question.outcome.error',
  neverStops: 'question.outcome.neverStops',
} as const satisfies Record<(typeof RUN_OUTCOMES)[number], MessageKey>

const STATUS_TEXT = {
  correct: 'question.status.correct',
  open: 'question.status.open',
  wrong: 'question.status.wrong',
} as const satisfies Record<string, MessageKey>

/** The question as a sentence, with the name of its world or its word. */
export function questionText(level: Level, q: Question): string {
  const world = level.testCases.find((tc) => tc.id === q.testCaseId)?.name ?? ''
  const entry = level.acceptor?.words.find((w) => w.id === q.testCaseId)
  const word =
    entry === undefined || level.acceptor === undefined ? '' : wordText(entry.word, level.acceptor.alphabet)
  return t(KIND_TEXT[q.kind], { world, word, step: q.step ?? 0 })
}

/** An answer in words (results, help). */
export function answerText(level: Level, program: Automaton, q: Question, answer: string): string {
  switch (q.kind) {
    case 'endCell': {
      const cell = parseCellAnswer(answer)
      return cell === undefined ? answer : t('question.cell', { x: cell.x, y: cell.y })
    }
    case 'endFacing':
      return DIRECTIONS.includes(answer as never)
        ? t(`direction.${answer as (typeof DIRECTIONS)[number]}`)
        : answer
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
      return answer
  }
}

interface Props {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  readonly program: ProgramEditorStoreApi
  readonly onDebug: () => void
}

export function QuestionCard({ level, session, program, onDebug }: Props) {
  const headingId = useId()
  const questions = questionsOf(level)
  const questionId = useLevelSession(session, (s) => s.questionId)
  const answers = useLevelSession(session, (s) => s.answers)
  const checked = useLevelSession(session, (s) => s.checked)
  const revealed = useLevelSession(session, (s) => s.revealed)
  const automaton = useProgramEditor(program, currentAutomaton)
  const index = Math.max(
    0,
    questions.findIndex((q) => q.id === questionId),
  )
  const q = questions[index]
  if (q === undefined) return null
  const answer = answers[q.id] ?? ''
  const result = checked[q.id]
  // A result belongs to exactly the answer that was checked.
  const shown = result?.answer === answer ? result : undefined
  const s = () => session.getState()
  const statusOf = (x: Question) =>
    checked[x.id]?.correct === true ? 'correct' : checked[x.id] === undefined ? 'open' : 'wrong'

  return (
    <section className="question-card" aria-labelledby={headingId} data-guide="question">
      <div className="question-head">
        <h2 id={headingId}>{t('question.heading', { n: index + 1, total: questions.length })}</h2>
        {questions.length > 1 && (
          <ol className="question-steps" aria-label={t('question.list')}>
            {questions.map((x, i) => (
              <li key={x.id}>
                <button
                  type="button"
                  className={`question-step is-${statusOf(x)}`}
                  aria-current={x.id === q.id ? 'step' : undefined}
                  onClick={() => {
                    s().selectQuestion(x.id)
                  }}
                >
                  <span aria-hidden="true">
                    {statusOf(x) === 'correct' ? '✓' : statusOf(x) === 'wrong' ? '✗' : String(i + 1)}
                  </span>
                  <span className="visually-hidden">
                    {t('question.heading', { n: i + 1, total: questions.length })}:{' '}
                    {t(STATUS_TEXT[statusOf(x)])}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
      <AnswerInput
        key={q.id}
        level={level}
        automaton={automaton}
        question={q}
        answer={answer}
        onChange={(value) => {
          s().setAnswer(q.id, value)
        }}
      />
      <div className="question-actions">
        <button
          type="button"
          className="button primary"
          data-guide="checkAnswer"
          disabled={answer.trim() === ''}
          aria-describedby={answer.trim() === '' ? `${headingId}-hint` : undefined}
          onClick={() => {
            s().checkAnswer(q.id)
          }}
        >
          <Icon name="check" />
          <span>{t('question.check')}</span>
        </button>
        <button
          type="button"
          className="tool-button"
          data-guide="revealAnswer"
          onClick={() => {
            s().revealAnswer(q.id)
          }}
        >
          <Icon name="play" />
          <span>{t('question.reveal')}</span>
        </button>
        {answer.trim() === '' && (
          <p className="muted" id={`${headingId}-hint`}>
            {t('question.checkHint')}
          </p>
        )}
      </div>
      <div className="question-result" role="status" aria-live="polite">
        {shown?.correct === true && (
          <p className="result-title is-pass">
            <Icon name="check" /> {t('question.correct')}
          </p>
        )}
        {shown !== undefined && !shown.correct && shown.expected.ok && (
          <>
            <p className="result-title is-fail">
              <Icon name="cross" />{' '}
              {t('question.incorrect', { answer: answerText(level, automaton, q, shown.expected.answer) })}
            </p>
            {q.kind !== 'belongs' && q.kind !== 'failingWorld' && (
              <button type="button" className="tool-button" data-guide="debug" onClick={onDebug}>
                <Icon name="stepForward" />
                <span>{t('question.debug')}</span>
              </button>
            )}
          </>
        )}
        {shown === undefined && revealed.includes(q.id) && <p className="muted">{t('question.revealed')}</p>}
      </div>
      {shown?.correct === true && index + 1 < questions.length && (
        <button
          type="button"
          className="button"
          onClick={() => {
            const next = questions[index + 1]
            if (next !== undefined) s().selectQuestion(next.id)
          }}
        >
          {t('question.next')}
        </button>
      )}
    </section>
  )
}

interface InputProps {
  readonly level: Level
  readonly automaton: Automaton
  readonly question: Question
  readonly answer: string
  readonly onChange: (answer: string) => void
}

/** The input that fits the kind of question: selects, radio buttons, check boxes or a number. */
function AnswerInput({ level, automaton, question: q, answer, onChange }: InputProps) {
  const id = useId()
  const text = questionText(level, q)
  const radios = (options: readonly { value: string; label: string }[]) => (
    <fieldset className="question-options">
      <legend className="question-text">{text}</legend>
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
          {o.label}
        </label>
      ))}
    </fieldset>
  )
  switch (q.kind) {
    case 'endCell':
      return <CellInput level={level} question={q} text={text} answer={answer} onChange={onChange} />
    case 'endFacing':
      return radios(DIRECTIONS.map((d) => ({ value: d, label: t(`direction.${d}`) })))
    case 'outcome':
      return radios(RUN_OUTCOMES.map((o) => ({ value: o, label: t(OUTCOME_TEXT[o]) })))
    case 'verdict':
    case 'belongs':
      return radios((['accept', 'reject'] as const).map((v) => ({ value: v, label: verdictLabel(v) })))
    case 'endState':
    case 'stateAfter':
      return (
        <div className="question-options">
          <label className="field" htmlFor={id}>
            <span className="question-text">{text}</span>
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
      return (
        <div className="question-options">
          <label className="field" htmlFor={id}>
            <span className="question-text">{text}</span>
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
          <legend className="question-text">{text}</legend>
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
  }
}

/** „Spalte“ and „Zeile“: the keyboard way to the same answer as tapping a cell of the world. */
function CellInput({
  level,
  question,
  text,
  answer,
  onChange,
}: {
  readonly level: Level
  readonly question: Question
  readonly text: string
  readonly answer: string
  readonly onChange: (answer: string) => void
}) {
  const id = useId()
  const world = level.testCases.find((tc) => tc.id === question.testCaseId)?.world
  const cell = parseCellAnswer(answer)
  // One select may be chosen before the other; the answer exists once both are.
  const [partial, setPartial] = useState<{ x?: number; y?: number }>({})
  const x = cell?.x ?? partial.x
  const y = cell?.y ?? partial.y
  if (world === undefined) return null
  const update = (next: { x?: number; y?: number }) => {
    setPartial(next)
    if (next.x !== undefined && next.y !== undefined) onChange(`${String(next.x)},${String(next.y)}`)
  }
  const select = (axis: 'x' | 'y', size: number, label: string) => (
    <label className="field">
      {label}
      <select
        value={axis === 'x' ? (x ?? '') : (y ?? '')}
        onChange={(e) => {
          const value = e.target.value === '' ? undefined : Number(e.target.value)
          const nx = axis === 'x' ? value : x
          const ny = axis === 'y' ? value : y
          update({ ...(nx === undefined ? {} : { x: nx }), ...(ny === undefined ? {} : { y: ny }) })
        }}
      >
        <option value="">{t('question.choose')}</option>
        {Array.from({ length: size }, (_, i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
      </select>
    </label>
  )
  return (
    <fieldset className="question-options" aria-describedby={`${id}-hint`}>
      <legend className="question-text">{text}</legend>
      <div className="question-cell">
        {select('x', world.width, t('question.column'))}
        {select('y', world.height, t('question.row'))}
        {cell !== undefined && (
          <span className="question-cell-value">{t('question.cell', { x: cell.x, y: cell.y })}</span>
        )}
      </div>
      <p className="muted" id={`${id}-hint`}>
        {t('question.pickHint')}
      </p>
    </fieldset>
  )
}
