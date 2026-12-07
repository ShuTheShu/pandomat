// „Mitlaufen“ (follow along, PD-085): the Lauf-Tabelle of the shown word as the learner's own sheet
// of paper. One column per symbol, as in the debugger; the open column holds the boxes to tick, the
// columns before it stay filled in, so only one step has to be worked out at a time. After „Prüfen“
// the debugger stands at the last right column; a wrong cell names its first mistake.
import { useEffect, useId, useRef, useState } from 'react'
import { NO_STATE } from '../../core/answers'
import {
  followColumns,
  followDone,
  followOpenCell,
  followOpenWord,
  followProgress,
  type FollowColumns,
  type FollowOpenCell,
} from '../../core/follow-run'
import type { Automaton, Level, Verdict, WordEntry, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { allRuns } from '../../state/runs'
import { Icon } from '../icons'
import { symbolLabel, verdictLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import { cellText } from '../simulation/RunTable'
import { endMistakeText, setMistakeText } from './mistake-texts'
import '../styles/runs.css'
import '../styles/task-types.css'

const VERDICTS: readonly Verdict[] = ['accept', 'reject']

const parseSet = (answer: string | undefined): readonly string[] =>
  answer === undefined || answer === '' || answer === NO_STATE ? [] : answer.split(',')

const setText = (program: Automaton, set: readonly string[]): string =>
  set.length === 0 ? t('runs.table.noState') : set.map((id) => stateName(program, id)).join(', ')

export function FollowRunCard({
  level,
  session,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
}) {
  const headingId = useId()
  const answers = useLevelSession(session, (s) => s.answers)
  const checked = useLevelSession(session, (s) => s.followChecked)
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const hint = useLevelSession(session, (s) => s.followHint)
  const [right, setRight] = useState(false)
  const task = level.task
  const spec = level.acceptor
  if (task?.type !== 'followRun' || spec === undefined) return null
  const program = task.program
  const single = spec.nondeterminism === undefined
  const entry = spec.words.find((w) => w.id === selected)
  const allDone = followDone(level, checked)
  const intro = (
    <>
      <h2 id={headingId}>{t('follow.heading')}</h2>
      <p>{t(single ? 'follow.introSingle' : 'follow.introSets')}</p>
      {task.showRuns === true && <p>{t('follow.introRuns')}</p>}
    </>
  )
  if (entry === undefined)
    return (
      <section className="follow-card" aria-labelledby={headingId}>
        {intro}
        <p className="muted">{allDone ? t('follow.allDone') : t('follow.chooseWord')}</p>
      </section>
    )
  const columns = followColumns(program, entry.word)
  const progress = followProgress(columns, entry.id, checked)
  const open = followOpenCell(level, entry.id, checked)
  const answer = open === undefined ? '' : (answers[open.id] ?? '')
  const checkedAnswer = open === undefined ? '' : (checked[open.id] ?? '')
  // The open cell was checked and is still that answer: it is wrong (a right one would be confirmed).
  const wrong =
    open !== undefined && checkedAnswer !== '' && answer === checkedAnswer
      ? mistakeText(program, columns, entry, open, checkedAnswer, spec.alphabet)
      : undefined
  const next = progress.done && !allDone ? followOpenWord(level, checked) : undefined
  const check = () => {
    const before = progress.confirmed + (progress.endRight ? 1 : 0)
    session.getState().checkFollow()
    const after = followProgress(columns, entry.id, session.getState().followChecked)
    setRight(after.confirmed + (after.endRight ? 1 : 0) > before)
  }
  const status = progress.done
    ? t(allDone ? 'follow.allDone' : 'follow.wordDone')
    : wrong !== undefined
      ? undefined
      : right && answer === ''
        ? t('follow.right')
        : undefined
  return (
    <section className="follow-card" aria-labelledby={headingId}>
      {intro}
      <FollowTable
        program={program}
        entry={entry}
        alphabet={spec.alphabet}
        columns={columns}
        confirmed={progress.confirmed}
        done={progress.done}
        open={open}
        answers={answers}
        single={single}
        showRuns={task.showRuns === true}
        onToggle={(stateId) => {
          setRight(false)
          session.getState().toggleFollowState(stateId)
        }}
        onEnd={(verdict) => {
          setRight(false)
          if (open !== undefined) session.getState().setAnswer(open.id, verdict)
        }}
      />
      {wrong !== undefined && (
        <p className="state-table-mark is-fail" role="status">
          <Icon name="cross" /> {wrong}
        </p>
      )}
      {status !== undefined && (
        <p className="state-table-mark is-pass" role="status">
          <Icon name="check" /> {status}
        </p>
      )}
      <div className="question-actions">
        {open !== undefined && (
          <button
            type="button"
            className="button primary"
            disabled={answer === '' || answer === checkedAnswer}
            onClick={check}
          >
            <Icon name="check" /> {t('follow.check')}
          </button>
        )}
        {open !== undefined && !open.end && !hint && (
          <button
            type="button"
            className="tool-button"
            onClick={() => {
              session.getState().showFollowHint()
            }}
          >
            <Icon name="hint" /> {t('follow.hint')}
          </button>
        )}
        {next !== undefined && (
          <button
            type="button"
            className="button primary"
            onClick={() => {
              setRight(false)
              session.getState().selectTestCase(next)
            }}
          >
            {t('follow.next')}
          </button>
        )}
      </div>
      {open !== undefined && !open.end && (
        <p className="muted">{t(hint ? 'follow.hintShown' : 'follow.pick')}</p>
      )}
    </section>
  )
}

function mistakeText(
  program: Automaton,
  columns: FollowColumns,
  entry: WordEntry,
  open: FollowOpenCell,
  answer: string,
  alphabet: readonly WordSymbol[],
): string | undefined {
  if (open.end) return endMistakeText(program, columns.sets[open.column] ?? [], answer as Verdict)
  const symbol = entry.word[open.column - 1]
  if (symbol === undefined) return undefined
  return setMistakeText(program, columns.sets[open.column - 1] ?? [], symbol, parseSet(answer), alphabet)
}

interface TableProps {
  readonly program: Automaton
  readonly entry: WordEntry
  readonly alphabet: readonly WordSymbol[]
  readonly columns: FollowColumns
  readonly confirmed: number
  readonly done: boolean
  readonly open: FollowOpenCell | undefined
  readonly answers: Readonly<Record<string, string>>
  readonly single: boolean
  readonly showRuns: boolean
  readonly onToggle: (stateId: string) => void
  readonly onEnd: (verdict: Verdict) => void
}

/** The Lauf-Tabelle of the word with the learner's row: the same layout as in the debugger. */
function FollowTable(props: TableProps) {
  const { program, entry, alphabet, columns, confirmed, done, open, single, showRuns } = props
  const openRef = useRef<HTMLTableCellElement>(null)
  const openId = open?.id
  // The open cell scrolls into view on a phone, where the table scrolls sideways.
  useEffect(() => {
    const cell = openRef.current
    if (cell !== null && typeof cell.scrollIntoView === 'function')
      cell.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [openId])
  const word = entry.word
  const headers = [
    t('runs.table.start'),
    ...word.map((s, i) => t('runs.table.column', { n: i + 1, symbol: symbolLabel(s, alphabet) })),
  ]
  // With the rows of the runs (PD-085, merging): they show up to the open column.
  const shownUpTo = open === undefined ? word.length : open.column
  const runs = showRuns ? allRuns(program, word) : undefined
  const ownRow = (
    <tr className="follow-own-row">
      <th scope="row">{t(single ? 'follow.stateRow' : 'runs.table.sets')}</th>
      {headers.map((_, c) => {
        if (open !== undefined && !open.end && c === open.column)
          return (
            <td key={c} ref={openRef} className="follow-open">
              <SetChoice {...props} open={open} />
            </td>
          )
        const set = c <= confirmed ? columns.sets[c] : undefined
        return <td key={c}>{set === undefined ? '' : setText(program, set)}</td>
      })}
      {open?.end === true ? (
        <td ref={openRef} className="follow-open">
          <EndChoice {...props} open={open} />
        </td>
      ) : (
        <td>{done ? verdictLabel(columns.verdict) : ''}</td>
      )}
    </tr>
  )
  return (
    <div className="run-table follow-table">
      <div className="run-table-scroll" role="region" aria-label={t('runs.table.region')} tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('runs.table.run')}</th>
              {headers.map((h, i) => (
                <th key={i} scope="col">
                  {h}
                </th>
              ))}
              <th scope="col">{t('follow.endColumn')}</th>
            </tr>
          </thead>
          <tbody>
            {runs?.rows.map((row, r) => (
              <tr key={r}>
                <th scope="row">{r + 1}</th>
                {headers.map((_, c) => (
                  // The ✓ of a run to Ja would answer the last question: it waits until the word is done.
                  <td key={c}>{c <= shownUpTo ? cellText(program, row, c, done ? word.length : -1) : ''}</td>
                ))}
                <td />
              </tr>
            ))}
            {ownRow}
          </tbody>
        </table>
      </div>
      {runs !== undefined && runs.count > runs.rows.length && (
        <p className="muted run-table-rest">{t('runs.table.first', { n: runs.count - runs.rows.length })}</p>
      )}
    </div>
  )
}

function SetChoice({
  program,
  entry,
  alphabet,
  answers,
  single,
  open,
  onToggle,
}: TableProps & {
  readonly open: FollowOpenCell
}) {
  const answer = answers[open.id] ?? ''
  const chosen = parseSet(answer)
  const symbol = entry.word[open.column - 1]
  const name = `${open.id}-choice`
  const type = single ? 'radio' : 'checkbox'
  return (
    <fieldset className="state-table-cell">
      <legend className="visually-hidden">
        {t('follow.cell', {
          n: open.column,
          symbol: symbol === undefined ? '' : symbolLabel(symbol, alphabet),
        })}
      </legend>
      <div className="state-table-chips">
        {program.states.map((s) => (
          <label key={s.id} className="check-chip">
            <input
              type={type}
              name={name}
              checked={chosen.includes(s.id)}
              onChange={() => {
                onToggle(s.id)
              }}
            />
            {stateName(program, s.id)}
          </label>
        ))}
        <label className="check-chip">
          <input
            type={type}
            name={name}
            checked={answer === NO_STATE}
            onChange={() => {
              onToggle(NO_STATE)
            }}
          />
          {t('question.noState')}
        </label>
      </div>
    </fieldset>
  )
}

function EndChoice({ answers, open, onEnd }: TableProps & { readonly open: FollowOpenCell }) {
  return (
    <fieldset className="state-table-cell">
      <legend className="visually-hidden">{t('follow.end')}</legend>
      <div className="state-table-chips">
        {VERDICTS.map((v) => (
          <label key={v} className="check-chip">
            <input
              type="radio"
              name={open.id}
              checked={answers[open.id] === v}
              onChange={() => {
                onEnd(v)
              }}
            />
            {verdictLabel(v)}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
