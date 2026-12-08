// „Sprungtabelle“ (jump table, PD-098): one fixed row per state of a given automaton with jumps.
// The learner ticks where a run gets from the state without reading, then where the rules of those
// states lead for each symbol, and whether one of them is a Ja-state; „Prüfen“ marks every cell.
// Each row is then a state of the automaton without jumps. Read-only, the filled table stands beside
// the task that builds that automaton (`acceptor.givenTable: 'jumps'`).
import { useId } from 'react'
import { NO_STATE, setAnswer } from '../../core/answers'
import {
  jumpTable,
  jumpTableProgress,
  TABLE_NO,
  TABLE_YES,
  tableCellId,
  tableEndId,
  tableReachId,
  type JumpTable,
  type JumpTableRow,
} from '../../core/state-table'
import type { Automaton, Level, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { symbolLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import '../styles/task-types.css'
import { endMistakeText, jumpCellMistakeText } from './mistake-texts'
import { CellMark } from './StateTable'

type Mark = 'right' | 'wrong' | 'open'

/** The answer as a set of ids; `undefined` for no answer yet. */
const parseSet = (answer: string | undefined): readonly string[] | undefined =>
  answer === undefined || answer === '' ? undefined : answer === NO_STATE ? [] : answer.split(',')

const namesOf = (program: Automaton, ids: readonly string[]): string =>
  ids.length === 0 ? t('question.noState') : ids.map((id) => stateName(program, id)).join(', ')

export function JumpTableCard({
  level,
  session,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
}) {
  const headingId = useId()
  const answers = useLevelSession(session, (s) => s.answers)
  const checked = useLevelSession(session, (s) => s.tableChecked)
  const task = level.task
  const alphabet = level.acceptor?.alphabet
  if (task?.type !== 'stateTable' || alphabet === undefined) return null
  const program = task.program
  const table = jumpTable(program, alphabet)
  if (table === undefined) return null
  const progress = jumpTableProgress(table, checked)
  const unchanged = (id: string) => (answers[id] ?? '') === (checked[id] ?? '')
  // A cell is marked by the last „Prüfen“ only while its answer is still the one checked.
  const mark = (id: string): Mark =>
    !unchanged(id) || (checked[id] ?? '') === '' ? 'open' : progress.correct.has(id) ? 'right' : 'wrong'
  const anyAnswer = Object.values(answers).some((a) => a !== '')
  return (
    <section className="state-table-card" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('jumpTable.heading')}</h2>
      <p>{t('jumpTable.intro')}</p>
      <p>{t('jumpTable.read')}</p>
      <div className="state-table">
        {table.rows.map((row, i) => (
          <JumpRow
            key={row.state}
            index={i}
            row={row}
            table={table}
            program={program}
            answers={answers}
            mark={mark}
            onAnswer={(id, answer) => {
              session.getState().setAnswer(id, answer)
            }}
          />
        ))}
      </div>
      <div className="question-actions">
        <button
          type="button"
          className="button primary"
          disabled={!anyAnswer}
          onClick={() => {
            session.getState().checkTable()
          }}
        >
          <Icon name="check" /> {t('stateTable.check')}
        </button>
      </div>
      <p className="state-table-status" role="status">
        {progress.complete ? t('jumpTable.complete') : ''}
      </p>
      <p className="muted">{t('jumpTable.rowsAreStates')}</p>
    </section>
  )
}

function JumpRow({
  index,
  row,
  table,
  program,
  answers,
  mark,
  onAnswer,
}: {
  readonly index: number
  readonly row: JumpTableRow
  readonly table: JumpTable
  readonly program: Automaton
  readonly answers: Readonly<Record<string, string>>
  readonly mark: (id: string) => Mark
  readonly onAnswer: (id: string, answer: string) => void
}) {
  const name = stateName(program, row.state)
  const reachId = tableReachId(index)
  const endId = tableEndId(index)
  const endMark = mark(endId)
  const wrongText = (column: WordSymbol | 'reach', id: string) =>
    jumpCellMistakeText(program, row, column, parseSet(answers[id]) ?? [], table.alphabet) ??
    (column === 'reach'
      ? t('jumpTable.wrongReach', { row: name })
      : t('jumpTable.wrongCell', {
          states: namesOf(program, row.reach),
          symbol: symbolLabel(column, table.alphabet),
        }))
  return (
    <div className="state-table-row" role="group" aria-label={t('stateTable.row', { name })}>
      <span className="state-table-name" aria-hidden="true">
        {name}
      </span>
      <SetCell
        id={reachId}
        legend={t('jumpTable.reach', { row: name })}
        program={program}
        noState={false}
        answer={answers[reachId]}
        mark={mark(reachId)}
        wrong={wrongText('reach', reachId)}
        onAnswer={onAnswer}
      />
      {table.alphabet.map((symbol) => {
        const id = tableCellId(index, symbol)
        return (
          <SetCell
            key={symbol}
            id={id}
            legend={t('jumpTable.cell', { row: name, symbol: symbolLabel(symbol, table.alphabet) })}
            program={program}
            noState
            answer={answers[id]}
            mark={mark(id)}
            wrong={wrongText(symbol, id)}
            onAnswer={onAnswer}
          />
        )
      })}
      <fieldset className="state-table-cell">
        <legend>{t('jumpTable.end', { row: name })}</legend>
        <div className="state-table-chips">
          {([TABLE_YES, TABLE_NO] as const).map((value) => (
            <label key={value} className={`check-chip${endMark === 'right' ? ' is-locked' : ''}`}>
              <input
                type="radio"
                name={endId}
                checked={answers[endId] === value}
                disabled={endMark === 'right'}
                onChange={() => {
                  onAnswer(endId, value)
                }}
              />
              {t(value === TABLE_YES ? 'stateTable.yes' : 'stateTable.no')}
            </label>
          ))}
        </div>
        <CellMark
          mark={endMark}
          wrong={
            endMistakeText(program, row.reach, answers[endId] === TABLE_YES ? 'accept' : 'reject') ??
            t('jumpTable.wrongEnd', { states: namesOf(program, row.reach) })
          }
        />
      </fieldset>
    </div>
  )
}

/** A cell of states to tick; with `noState`, „Kein Zustand“ is a box of its own. */
function SetCell({
  id,
  legend,
  program,
  noState,
  answer,
  mark,
  wrong,
  onAnswer,
}: {
  readonly id: string
  readonly legend: string
  readonly program: Automaton
  readonly noState: boolean
  readonly answer: string | undefined
  readonly mark: Mark
  readonly wrong: string
  readonly onAnswer: (id: string, answer: string) => void
}) {
  const chosen = parseSet(answer)
  const locked = mark === 'right'
  const toggle = (stateId: string, on: boolean) => {
    const next = new Set(chosen ?? [])
    if (on) next.add(stateId)
    else next.delete(stateId)
    // No box ticked is no answer yet.
    const ids = program.states.map((s) => s.id).filter((s) => next.has(s))
    onAnswer(id, ids.length === 0 ? '' : setAnswer(ids))
  }
  return (
    <fieldset className="state-table-cell">
      <legend>{legend}</legend>
      <div className="state-table-chips">
        {program.states.map((s) => (
          <label key={s.id} className={`check-chip${locked ? ' is-locked' : ''}`}>
            <input
              type="checkbox"
              checked={chosen?.includes(s.id) === true}
              disabled={locked}
              onChange={(e) => {
                toggle(s.id, e.target.checked)
              }}
            />
            {stateName(program, s.id)}
          </label>
        ))}
        {noState && (
          <label className={`check-chip${locked ? ' is-locked' : ''}`}>
            <input
              type="checkbox"
              checked={answer === NO_STATE}
              disabled={locked}
              onChange={(e) => {
                onAnswer(id, e.target.checked ? NO_STATE : '')
              }}
            />
            {t('question.noState')}
          </label>
        )}
      </div>
      <CellMark mark={mark} wrong={wrong} />
    </fieldset>
  )
}

/** The filled jump table of a given automaton, read-only (PD-098): each row a state without jumps. */
export function JumpTableView({
  program,
  alphabet,
}: {
  readonly program: Automaton
  readonly alphabet: readonly WordSymbol[]
}) {
  const table = jumpTable(program, alphabet)
  if (table === undefined) return null
  return (
    <table className="state-table-view">
      <caption className="visually-hidden">{t('jumpTable.heading')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('stateTable.setColumnSingle')}</th>
          <th scope="col">{t('jumpTable.reachColumn')}</th>
          {table.alphabet.map((symbol) => (
            <th key={symbol} scope="col">
              {t('stateTable.symbolColumn', { symbol: symbolLabel(symbol, alphabet) })}
            </th>
          ))}
          <th scope="col">{t('jumpTable.endColumn')}</th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row) => (
          <tr key={row.state}>
            <th scope="row">{stateName(program, row.state)}</th>
            <td>{namesOf(program, row.reach)}</td>
            {table.alphabet.map((symbol, s) => (
              <td key={symbol}>{namesOf(program, row.next[s] ?? [])}</td>
            ))}
            <td>{t(row.accepting ? 'stateTable.yes' : 'stateTable.no')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
