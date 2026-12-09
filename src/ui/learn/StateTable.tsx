// „Zustandstabelle“ (state table, PD-083): the sets of states of a given NFA, one row per set. The
// learner fills in each row – where the runs are after each symbol, and whether a Ja-state is in
// the set – and „Prüfen“ adds a row for every new set a correct cell reaches. Read-only, the same
// table stands beside a conversion task (`acceptor.givenTable`): each row becomes a state. With one
// next state per symbol (PD-087) a row is a state and a cell is one choice.
import { useId, useState } from 'react'
import { NO_STATE, setAnswer } from '../../core/answers'
import {
  rowName,
  singleTable,
  stateTable,
  TABLE_NO,
  TABLE_YES,
  tableCellId,
  tableEndId,
  tableProgress,
  type StateTable,
} from '../../core/state-table'
import type { Automaton, Level, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { symbolLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import '../styles/task-types.css'
import { endMistakeText, setMistakeText } from './mistake-texts'

const nameOf = (program: Automaton, set: readonly string[]): string =>
  rowName(set, t('question.noState'), (id) => stateName(program, id))

/** The answer as a set of ids; `undefined` for no answer yet. */
const parseSet = (answer: string | undefined): readonly string[] | undefined =>
  answer === undefined || answer === '' ? undefined : answer === NO_STATE ? [] : answer.split(',')

export function StateTableCard({
  level,
  session,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
}) {
  const headingId = useId()
  const answers = useLevelSession(session, (s) => s.answers)
  const checked = useLevelSession(session, (s) => s.tableChecked)
  const [added, setAdded] = useState<readonly string[]>([])
  const task = level.task
  const alphabet = level.acceptor?.alphabet
  if (task?.type !== 'stateTable' || alphabet === undefined) return null
  const program = task.program
  const table = stateTable(program, alphabet)
  if (table === undefined) return null
  const progress = tableProgress(table, checked)
  const single = singleTable(table)
  const unchanged = (id: string) => (answers[id] ?? '') === (checked[id] ?? '')
  // A cell is marked by the last „Prüfen“ only while its answer is still the one checked.
  const mark = (id: string): 'right' | 'wrong' | 'open' =>
    !unchanged(id) || (checked[id] ?? '') === '' ? 'open' : progress.correct.has(id) ? 'right' : 'wrong'
  const anyAnswer = Object.values(answers).some((a) => a !== '')
  const check = () => {
    const before = new Set(tableProgress(table, checked).shown)
    session.getState().checkTable()
    const after = tableProgress(table, session.getState().tableChecked).shown
    setAdded(
      after.filter((row) => !before.has(row)).map((row) => nameOf(program, table.rows[row]?.set ?? [])),
    )
  }
  return (
    <section className="state-table-card" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('stateTable.heading')}</h2>
      <p>{t(single ? 'stateTable.introSingle' : 'stateTable.intro')}</p>
      <p className="muted">{t(single ? 'stateTable.newRowsSingle' : 'stateTable.newRows')}</p>
      <div className="state-table">
        {progress.shown.map((row) => (
          <TableRow
            key={row}
            row={row}
            table={table}
            program={program}
            single={single}
            answers={answers}
            mark={mark}
            onAnswer={(id, answer) => {
              session.getState().setAnswer(id, answer)
            }}
          />
        ))}
      </div>
      <div className="question-actions">
        <button type="button" className="button primary" disabled={!anyAnswer} onClick={check}>
          <Icon name="check" /> {t('stateTable.check')}
        </button>
      </div>
      <p className="state-table-status" role="status">
        {progress.complete
          ? t(single ? 'stateTable.completeSingle' : 'stateTable.complete')
          : added.length > 0
            ? t('stateTable.added', { names: added.join(', ') })
            : ''}
      </p>
      <p className="muted">{t(single ? 'stateTable.tryWordSingle' : 'stateTable.tryWord')}</p>
    </section>
  )
}

function TableRow({
  row,
  table,
  program,
  single,
  answers,
  mark,
  onAnswer,
}: {
  readonly row: number
  readonly table: StateTable
  readonly program: Automaton
  readonly single: boolean
  readonly answers: Readonly<Record<string, string>>
  readonly mark: (id: string) => 'right' | 'wrong' | 'open'
  readonly onAnswer: (id: string, answer: string) => void
}) {
  const set = table.rows[row]?.set ?? []
  const name = nameOf(program, set)
  const endId = tableEndId(row)
  const endMark = mark(endId)
  return (
    <div className="state-table-row" role="group" aria-label={t('stateTable.row', { name })}>
      <span className="state-table-name" aria-hidden="true">
        {name}
      </span>
      {table.alphabet.map((symbol) => (
        <SetCell
          key={symbol}
          id={tableCellId(row, symbol)}
          row={name}
          rowSet={set}
          symbol={symbol}
          alphabet={table.alphabet}
          program={program}
          single={single}
          answer={answers[tableCellId(row, symbol)]}
          mark={mark(tableCellId(row, symbol))}
          onAnswer={onAnswer}
        />
      ))}
      <fieldset className="state-table-cell">
        <legend>{t(single ? 'stateTable.endSingle' : 'stateTable.end', { row: name })}</legend>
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
            endMistakeText(program, set, answers[endId] === TABLE_YES ? 'accept' : 'reject') ??
            t(single ? 'stateTable.wrongEndSingle' : 'stateTable.wrongEnd', {
              states: set.length === 0 ? name : set.map((id) => stateName(program, id)).join(', '),
            })
          }
        />
      </fieldset>
    </div>
  )
}

function SetCell({
  id,
  row,
  rowSet,
  symbol,
  alphabet,
  program,
  single,
  answer,
  mark,
  onAnswer,
}: {
  readonly id: string
  readonly row: string
  readonly rowSet: readonly string[]
  readonly symbol: WordSymbol
  readonly alphabet: readonly WordSymbol[]
  readonly program: Automaton
  /** One next state per symbol (PD-087): one choice, not a set. */
  readonly single: boolean
  readonly answer: string | undefined
  readonly mark: 'right' | 'wrong' | 'open'
  readonly onAnswer: (id: string, answer: string) => void
}) {
  const chosen = parseSet(answer)
  const locked = mark === 'right'
  const toggle = (stateId: string, on: boolean) => {
    if (single) {
      onAnswer(id, setAnswer([stateId]))
      return
    }
    const next = new Set(chosen ?? [])
    if (on) next.add(stateId)
    else next.delete(stateId)
    // No box ticked is no answer yet; „Kein Zustand“ is its own box.
    const ids = program.states.map((s) => s.id).filter((s) => next.has(s))
    onAnswer(id, ids.length === 0 ? '' : setAnswer(ids))
  }
  const label = symbolLabel(symbol, alphabet)
  return (
    <fieldset className="state-table-cell">
      <legend>{t('stateTable.cell', { row, symbol: label })}</legend>
      <div className="state-table-chips">
        {program.states.map((s) => (
          <label key={s.id} className={`check-chip${locked ? ' is-locked' : ''}`}>
            <input
              type={single ? 'radio' : 'checkbox'}
              name={single ? id : undefined}
              checked={chosen?.includes(s.id) === true}
              disabled={locked}
              onChange={(e) => {
                toggle(s.id, e.target.checked)
              }}
            />
            {stateName(program, s.id)}
          </label>
        ))}
        <label className={`check-chip${locked ? ' is-locked' : ''}`}>
          <input
            type={single ? 'radio' : 'checkbox'}
            name={single ? id : undefined}
            checked={answer === NO_STATE}
            disabled={locked}
            onChange={(e) => {
              onAnswer(id, e.target.checked ? NO_STATE : '')
            }}
          />
          {t('question.noState')}
        </label>
      </div>
      <CellMark
        mark={mark}
        wrong={
          rowSet.length === 0
            ? t('stateTable.wrongCellNone')
            : // The first mistake, named with its rule (PD-085); the general question if none is found.
              (setMistakeText(program, rowSet, symbol, chosen ?? [], alphabet) ??
              t(single ? 'stateTable.wrongCellSingle' : 'stateTable.wrongCell', {
                states: rowSet.map((s) => stateName(program, s)).join(', '),
                symbol: label,
              }))
        }
      />
    </fieldset>
  )
}

export function CellMark({
  mark,
  wrong,
}: {
  readonly mark: 'right' | 'wrong' | 'open'
  readonly wrong: string
}) {
  if (mark === 'open') return null
  return mark === 'right' ? (
    <p className="state-table-mark is-pass">
      <Icon name="check" /> {t('stateTable.right')}
    </p>
  ) : (
    <p className="state-table-mark is-fail">
      <Icon name="cross" /> {wrong}
    </p>
  )
}

/**
 * The filled table of a given automaton, read-only (PD-083): the names of the rows are the states
 * to build, „Ja“ where the set has a Ja-state.
 */
export function StateTableView({
  program,
  alphabet,
}: {
  readonly program: Automaton
  readonly alphabet: readonly WordSymbol[]
}) {
  const table = stateTable(program, alphabet)
  if (table === undefined) return null
  const single = singleTable(table)
  return (
    <table className="state-table-view">
      <caption className="visually-hidden">{t('given.tableView')}</caption>
      <thead>
        <tr>
          <th scope="col">{t(single ? 'stateTable.setColumnSingle' : 'stateTable.setColumn')}</th>
          {table.alphabet.map((symbol) => (
            <th key={symbol} scope="col">
              {t('stateTable.symbolColumn', { symbol: symbolLabel(symbol, alphabet) })}
            </th>
          ))}
          <th scope="col">{t(single ? 'stateTable.endColumnSingle' : 'stateTable.endColumn')}</th>
        </tr>
      </thead>
      <tbody>
        {table.rows.map((row, i) => (
          <tr key={i}>
            <th scope="row">{nameOf(program, row.set)}</th>
            {table.alphabet.map((symbol, s) => (
              <td key={symbol}>{nameOf(program, table.rows[row.next[s] ?? 0]?.set ?? [])}</td>
            ))}
            <td>{t(row.accepting ? 'stateTable.yes' : 'stateTable.no')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
