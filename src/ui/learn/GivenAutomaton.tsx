// The automaton to convert, read-only beside the task (PD-079, concept §4.3): chapters 3 and 5 of
// path 3 show it below the task, with its own switch between table and graph.
import { useId, useState } from 'react'
import type { Level } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { createGivenAutomaton } from '../../state/given-automaton'
import { ruleViewsAt } from '../../state/learn-path'
import { ProgramPane } from '../program/ProgramPane'
import { StateTableView } from './StateTable'
import '../styles/task-types.css'

const VIEW_TEXT = {
  states: 'given.tableView',
  table: 'sandbox.view.table',
  graph: 'sandbox.view.graph',
} as const satisfies Record<GivenView, MessageKey>

type GivenView = 'states' | 'table' | 'graph'

export function GivenAutomaton({ level }: { readonly level: Level }) {
  const [stores] = useState(() => createGivenAutomaton(level))
  // With `givenTable` (PD-083) the filled state table comes first; the automaton stays one click away.
  const withTable = level.acceptor?.givenTable === true
  const [view, setView] = useState<GivenView>(withTable ? 'states' : 'table')
  const headingId = useId()
  if (stores === undefined) return null
  return (
    <section className="given-automaton" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('given.heading')}</h2>
      <p className="muted">
        {t(level.acceptor?.writePattern === undefined ? 'given.note' : 'given.notePattern')}
      </p>
      <div className="given-views" role="group" aria-label={t('given.views')}>
        {(withTable ? (['states', 'table', 'graph'] as const) : (['table', 'graph'] as const)).map((v) => (
          <button
            key={v}
            type="button"
            className="tool-button"
            aria-pressed={view === v}
            onClick={() => {
              setView(v)
            }}
          >
            {t(VIEW_TEXT[v])}
          </button>
        ))}
      </div>
      {view === 'states' && level.acceptor?.given !== undefined ? (
        <>
          <p>{t('given.tableNote')}</p>
          <StateTableView program={level.acceptor.given} alphabet={level.acceptor.alphabet} />
        </>
      ) : (
        <ProgramPane
          store={stores.program}
          simulation={stores.simulation}
          view={view === 'graph' ? 'graph' : 'table'}
          example
          views={ruleViewsAt(level.id)}
        />
      )}
    </section>
  )
}
