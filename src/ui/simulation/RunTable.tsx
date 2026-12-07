// „Lauf-Tabelle“ (table of runs, PD-079, concept §4.5): one row per run, one column per symbol read.
// In „Selbst wählen“ the runs tried so far and how many there are; in „Alle Läufe“ every run up to
// the current step and, as the last row, the set of states of each column – the runs merged. An
// acceptor with one next state per symbol has one run: one row, no row of sets (PD-086). „Ganzer
// Lauf“ shows every column at once, marks the current one, and a column header goes to its step.
import { useId } from 'react'
import { readWord } from '../../core/acceptor'
import type { Automaton, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { allRuns, runToYes, runViewOf, triedRows, type RunTableRow } from '../../state/runs'
import { triedRunsFor, type Run, type TriedRunEntry } from '../../state/simulation'
import { symbolLabel } from '../program/acceptor-labels'
import { stateName } from '../program/labels'

interface Props {
  readonly run: Run
  readonly tried: readonly TriedRunEntry[]
  readonly alphabet: readonly WordSymbol[]
  /** „Ganzer Lauf“ (PD-086): every column at once; not in „Selbst wählen“. */
  readonly whole?: boolean
  readonly onWhole?: (whole: boolean) => void
  /** Goes to the step of a column (symbols read); with „Ganzer Lauf“ the headers are buttons. */
  readonly onColumn?: (column: number) => void
}

/** The text of one cell: the states of the run there, „zu Ende“ where it is over, ✓ at a Ja-end. */
export function cellText(a: Automaton, row: RunTableRow, column: number, last: number): string {
  if (row.overAt === column) return t('runs.table.over')
  const states = row.cells[column] ?? []
  const text = states.map((s) => stateName(a, s)).join(' → ')
  const end = states.at(-1)
  return column === last && row.accepted && end !== undefined ? t('runs.table.yes', { state: text }) : text
}

/** Rows cut to the first `step` columns; runs that agree so far are shown once. */
function prefixRows(rows: readonly RunTableRow[], step: number): RunTableRow[] {
  const seen = new Set<string>()
  const out: RunTableRow[] = []
  for (const row of rows) {
    const cells = row.cells.map((c, i) => (i <= step ? c : []))
    const over = row.overAt !== undefined && row.overAt <= step ? row.overAt : undefined
    const cut: RunTableRow = {
      cells,
      accepted: row.accepted && step >= row.cells.length - 1,
      ...(over === undefined ? {} : { overAt: over }),
    }
    const key = JSON.stringify([cut.cells, cut.overAt])
    if (seen.has(key)) continue
    seen.add(key)
    out.push(cut)
  }
  return out
}

export function RunTable({ run, tried, alphabet, whole = false, onWhole, onColumn }: Props) {
  const headingId = useId()
  const a = run.config.automaton
  // One next state per symbol (PD-086): the one run, shown like „Alle Läufe“ without the sets.
  const single = runViewOf(run.config) === undefined
  const view = runViewOf(run.config) ?? 'all'
  const canWhole = view === 'all' && onWhole !== undefined
  const showWhole = canWhole && whole
  const word = readWord(run.config.initialWorld) ?? []
  const all = allRuns(a, word)
  const last = word.length
  const columns = [
    t('runs.table.start'),
    ...word.map((s, i) => t('runs.table.column', { n: i + 1, symbol: symbolLabel(s, alphabet) })),
  ]
  const step = run.snapshot.step
  const triedList = triedRunsFor(tried, run)
  const rows =
    view === 'choose' ? triedRows(triedList, word) : showWhole ? all.rows : prefixRows(all.rows, step)
  // The run to Ja lights up in the table as in the graph (10.18).
  const lit = runToYes(run)
  const note =
    view === 'choose'
      ? t('runs.table.tried', { tried: triedList.length, total: all.count })
      : single
        ? t('runs.table.single', { step })
        : all.more
          ? t('runs.table.manyTotal', { total: all.count, step })
          : t('runs.table.all', { total: all.count, step })
  // At most 16 runs are listed (concept §4.5); the rest are counted below the table.
  const hidden = all.count - all.rows.length
  const rest =
    view === 'all' && hidden > 0
      ? all.more
        ? t('runs.table.many', { n: hidden })
        : t('runs.table.first', { n: hidden })
      : undefined
  return (
    <section className="run-table" aria-labelledby={headingId}>
      <div className="run-table-head">
        <h3 id={headingId}>{t('runs.table.heading')}</h3>
        <span className="muted">{note}</span>
        {canWhole && (
          <label className="check-chip run-table-whole">
            <input
              type="checkbox"
              checked={whole}
              onChange={(e) => {
                onWhole(e.target.checked)
              }}
            />
            {t('runs.table.whole')}
          </label>
        )}
      </div>
      {view === 'choose' && rows.length === 0 ? (
        <p className="muted">{t('runs.table.empty')}</p>
      ) : (
        // The table may be wider than a phone: it scrolls sideways and can be reached by keyboard.
        <div className="run-table-scroll" role="region" aria-label={t('runs.table.region')} tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">{t('runs.table.run')}</th>
                {columns.map((c, i) => (
                  <th
                    key={i}
                    scope="col"
                    className={showWhole && i === step ? 'is-current' : undefined}
                    {...(showWhole && i === step ? { 'aria-current': 'step' as const } : {})}
                  >
                    {showWhole && onColumn !== undefined ? (
                      <button
                        type="button"
                        className="run-table-go"
                        aria-label={t('runs.table.goTo', { column: c })}
                        onClick={() => {
                          onColumn(i)
                        }}
                      >
                        {c}
                      </button>
                    ) : (
                      c
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => {
                const isLit =
                  lit !== undefined && row.accepted && row.cells.flat().join(',') === lit.join(',')
                return (
                  <tr key={r} className={isLit ? 'is-lit' : row.accepted ? 'is-yes' : undefined}>
                    <th scope="row">{r + 1}</th>
                    {columns.map((_, i) => (
                      <td key={i} className={showWhole && i === step ? 'is-current' : undefined}>
                        {cellText(a, row, i, last)}
                      </td>
                    ))}
                  </tr>
                )
              })}
              {view === 'all' && !single && (
                <tr className="run-table-sets">
                  <th scope="row">{t('runs.table.sets')}</th>
                  {columns.map((_, i) => {
                    // After an empty set nothing more is read: those columns stay empty.
                    const set = i <= step || showWhole ? all.sets[i] : undefined
                    return (
                      <td key={i} className={showWhole && i === step ? 'is-current' : undefined}>
                        {set === undefined
                          ? ''
                          : set.length === 0
                            ? t('runs.table.noState')
                            : set.map((s) => stateName(a, s)).join(', ')}
                      </td>
                    )
                  })}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {rest !== undefined && <p className="muted run-table-rest">{rest}</p>}
    </section>
  )
}
