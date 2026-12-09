// „Lauf finden“ as a table (PD-097): the runs of the shown word as rows of the Lauf-Tabelle, the same
// layout as in the debugger. The open row grows one step at a time: the learner picks where the run
// goes next – a state for the next symbol, a jump, „hört auf“ or „Lauf endet hier“ – and „Prüfen“
// writes the step only if the automaton can take it; otherwise the first mistake is named.
import { useEffect, useId, useRef, useState } from 'react'
import {
  findRunDone,
  findRunOpenWord,
  rowPosition,
  wordRuns,
  type ChoiceMistake,
  type RowPosition,
  type RunChoice,
  type WordRuns,
} from '../../core/run-entry'
import type { Automaton, Level, WordEntry, WordSymbol } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { Icon } from '../icons'
import { symbolLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import '../styles/runs.css'
import '../styles/task-types.css'

const choiceKey = (c: RunChoice): string =>
  c.kind === 'read' || c.kind === 'jump' ? `${c.kind}:${c.to}` : c.kind

export function FindRunCard({
  level,
  session,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
}) {
  const headingId = useId()
  const answers = useLevelSession(session, (s) => s.answers)
  const selected = useLevelSession(session, (s) => s.selectedTestCaseId)
  const [choice, setChoice] = useState<RunChoice | undefined>(undefined)
  const [mistake, setMistake] = useState<ChoiceMistake | undefined>(undefined)
  const [right, setRight] = useState(false)
  const task = level.task
  const spec = level.acceptor
  if (task?.type !== 'findRun' || spec === undefined) return null
  const program = task.program
  const all = task.all === true
  const entry = spec.words.find((w) => w.id === selected)
  const allDone = findRunDone(level, answers)
  const intro = (
    <>
      <h2 id={headingId}>{t(all ? 'findRun.headingAll' : 'findRun.heading')}</h2>
      <p>{t(all ? 'findRun.introAll' : 'findRun.intro')}</p>
    </>
  )
  if (entry === undefined)
    return (
      <section className="follow-card find-run-card" aria-labelledby={headingId}>
        {intro}
        <p className="muted">{allDone ? t('findRun.allDone') : t('findRun.chooseWord')}</p>
      </section>
    )
  const runs = wordRuns(level, entry.id, answers)
  const open = runs.done ? undefined : runs.rows.at(-1)
  const position = open === undefined ? undefined : rowPosition(program, entry.word, open)
  const finished = position?.outcome !== undefined
  const next = runs.done && !allDone ? findRunOpenWord(level, answers) : undefined
  const reset = () => {
    setChoice(undefined)
    setMistake(undefined)
    setRight(false)
  }
  const check = () => {
    if (choice === undefined) return
    const found = session.getState().chooseRunStep(choice)
    setMistake(found)
    setRight(found === undefined)
    setChoice(undefined)
  }
  const problem = finished ? problemText(program, runs) : undefined
  const canBack = open?.includes(',') === true
  const status = runs.done
    ? t(allDone ? 'findRun.allDone' : all ? 'findRun.wordDoneAll' : 'findRun.wordDone')
    : finished
      ? problem === undefined
        ? t('findRun.rowDone', { found: runs.found, total: runs.total })
        : undefined
      : right && mistake === undefined
        ? t('findRun.right')
        : undefined
  return (
    <section className="follow-card find-run-card" aria-labelledby={headingId}>
      {intro}
      <RowsTable program={program} entry={entry} alphabet={spec.alphabet} runs={runs} open={position} />
      {all && !runs.done && (
        <p className="muted">{t('findRun.count', { found: runs.found, total: runs.total })}</p>
      )}
      {position !== undefined && !finished && (
        <ChoiceField
          program={program}
          entry={entry}
          alphabet={spec.alphabet}
          row={runs.rows.length}
          position={position}
          jumps={spec.nondeterminism === 'jumps'}
          choice={choice}
          onChoose={(c) => {
            setChoice(c)
            setMistake(undefined)
            setRight(false)
          }}
        />
      )}
      {mistake !== undefined && (
        <p className="state-table-mark is-fail" role="status">
          <Icon name="cross" /> {mistakeText(program, spec.alphabet, mistake)}
        </p>
      )}
      {problem !== undefined && (
        <p className="state-table-mark is-fail" role="status">
          <Icon name="cross" /> {problem}
        </p>
      )}
      {status !== undefined && (
        <p className="state-table-mark is-pass" role="status">
          <Icon name="check" /> {status}
        </p>
      )}
      <div className="question-actions">
        {position !== undefined && !finished && (
          <button type="button" className="button primary" disabled={choice === undefined} onClick={check}>
            <Icon name="check" /> {t('findRun.check')}
          </button>
        )}
        {canBack && (
          <button
            type="button"
            className="tool-button"
            onClick={() => {
              reset()
              session.getState().runStepBack()
            }}
          >
            <Icon name="undo" /> {t('findRun.back')}
          </button>
        )}
        {all && finished && problem === undefined && (
          <button
            type="button"
            className="button primary"
            onClick={() => {
              reset()
              session.getState().nextRun()
            }}
          >
            {t('findRun.nextRun')}
          </button>
        )}
        {next !== undefined && (
          <button
            type="button"
            className="button primary"
            onClick={() => {
              reset()
              session.getState().selectTestCase(next)
            }}
          >
            {t('findRun.nextWord')}
          </button>
        )}
      </div>
    </section>
  )
}

/** Why the finished open row does not count: no Ja at its end, or a run written before. */
function problemText(program: Automaton, runs: WordRuns): string | undefined {
  const problem = runs.lastProblem
  if (problem === undefined) return undefined
  if (problem.kind === 'again') return t('findRun.again', { n: problem.row })
  return problem.outcome === 'over'
    ? t('findRun.overEarly')
    : t('findRun.noYes', { state: stateName(program, problem.state) })
}

const MISTAKE_TEXT = {
  noRule: 'findRun.mistake.noRule',
  wrongTarget: 'findRun.mistake.wrongTarget',
  wordRead: 'findRun.mistake.wordRead',
  noJump: 'findRun.mistake.noJump',
  notOver: 'findRun.mistake.notOver',
  canJump: 'findRun.mistake.canJump',
  notEnd: 'findRun.mistake.notEnd',
} as const satisfies Record<ChoiceMistake['kind'], MessageKey>

export function mistakeText(program: Automaton, alphabet: readonly WordSymbol[], m: ChoiceMistake): string {
  const name = (id: string) => stateName(program, id)
  return t(MISTAKE_TEXT[m.kind], {
    ...('state' in m ? { state: name(m.state) } : {}),
    ...('symbol' in m ? { symbol: symbolLabel(m.symbol, alphabet) } : {}),
    ...('to' in m ? { to: name(m.to) } : {}),
  })
}

interface TableProps {
  readonly program: Automaton
  readonly entry: WordEntry
  readonly alphabet: readonly WordSymbol[]
  readonly runs: WordRuns
  /** Where the open row stands; undefined once the word is done. */
  readonly open: RowPosition | undefined
}

const OUTCOME_TEXT = {
  accept: 'findRun.outcome.accept',
  reject: 'findRun.outcome.reject',
  over: 'findRun.outcome.over',
} as const satisfies Record<NonNullable<RowPosition['outcome']>, MessageKey>

/** The rows written so far, in the columns of the Lauf-Tabelle; the cell to fill next shows „?“. */
function RowsTable({ program, entry, alphabet, runs, open }: TableProps) {
  const openRef = useRef<HTMLTableCellElement>(null)
  const word = entry.word
  const openColumn = open === undefined || open.outcome !== undefined ? undefined : open.position + 1
  // On a phone the table scrolls sideways to the open cell; the page itself stays where it is.
  useEffect(() => {
    const cell = openRef.current
    const scroller = cell?.closest('.run-table-scroll')
    if (cell === null || scroller === null || scroller === undefined) return
    const c = cell.getBoundingClientRect()
    const s = scroller.getBoundingClientRect()
    if (c.right > s.right) scroller.scrollLeft += c.right - s.right
    else if (c.left < s.left) scroller.scrollLeft -= s.left - c.left
  }, [openColumn, runs.rows.length])
  const headers = [
    t('runs.table.start'),
    ...word.map((s, i) => t('runs.table.column', { n: i + 1, symbol: symbolLabel(s, alphabet) })),
  ]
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
            {runs.rows.map((row, r) => {
              const last = r === runs.rows.length - 1
              const position = rowPosition(program, word, row)
              const isOpen = last && !runs.done && position.outcome === undefined
              return (
                <tr key={r} className={isOpen ? 'follow-own-row' : undefined}>
                  <th scope="row">{r + 1}</th>
                  {headers.map((_, c) => {
                    const states = position.cells[c] ?? []
                    const text = states.map((s) => stateName(program, s)).join(' → ')
                    if (isOpen && c === openColumn)
                      return (
                        <td key={c} ref={openRef} className="follow-open">
                          ?
                        </td>
                      )
                    return <td key={c}>{text}</td>
                  })}
                  <td>{position.outcome === undefined ? '' : t(OUTCOME_TEXT[position.outcome])}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface ChoiceProps {
  readonly program: Automaton
  readonly entry: WordEntry
  readonly alphabet: readonly WordSymbol[]
  /** The number of the open row. */
  readonly row: number
  readonly position: RowPosition
  /** The level allows jumps (PD-079): every state can be a jump target to choose. */
  readonly jumps: boolean
  readonly choice: RunChoice | undefined
  readonly onChoose: (choice: RunChoice) => void
}

/** Where the open row goes next: every state is offered, so the rule has to be read off the automaton. */
function ChoiceField({ program, entry, alphabet, row, position, jumps, choice, onChoose }: ChoiceProps) {
  const name = useId()
  const readId = useId()
  const jumpId = useId()
  const symbol = entry.word[position.position]
  const state = stateName(program, position.state)
  const chip = (c: RunChoice, label: string) => (
    <label key={choiceKey(c)} className="check-chip">
      <input
        type="radio"
        name={name}
        checked={choice !== undefined && choiceKey(choice) === choiceKey(c)}
        onChange={() => {
          onChoose(c)
        }}
      />
      {label}
    </label>
  )
  return (
    <fieldset className="state-table-cell find-run-choice">
      <legend>
        {symbol === undefined
          ? t('findRun.whereEnd', { n: row, state })
          : t('findRun.where', { n: row, state, symbol: symbolLabel(symbol, alphabet) })}
      </legend>
      {symbol !== undefined && (
        <div className="find-run-group" role="group" aria-labelledby={readId}>
          <span id={readId}>{t('findRun.read', { symbol: symbolLabel(symbol, alphabet) })}</span>
          <div className="state-table-chips">
            {program.states.map((s) => chip({ kind: 'read', to: s.id }, s.name))}
          </div>
        </div>
      )}
      {jumps && (
        <div className="find-run-group" role="group" aria-labelledby={jumpId}>
          <span id={jumpId}>{t('findRun.jump')}</span>
          <div className="state-table-chips">
            {program.states.map((s) => chip({ kind: 'jump', to: s.id }, s.name))}
          </div>
        </div>
      )}
      <div className="state-table-chips">
        {symbol === undefined
          ? chip({ kind: 'end' }, t('findRun.end'))
          : chip({ kind: 'over' }, t('findRun.over'))}
      </div>
    </fieldset>
  )
}
