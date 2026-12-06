// The automaton to convert, read-only beside the task (PD-079, concept §4.3): chapters 3 and 5 of
// path 3 show it below the task, with its own switch between table and graph.
import { useId, useState } from 'react'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import { createGivenAutomaton } from '../../state/given-automaton'
import { ruleViewsAt } from '../../state/learn-path'
import { ProgramPane } from '../program/ProgramPane'
import '../styles/task-types.css'

export function GivenAutomaton({ level }: { readonly level: Level }) {
  const [stores] = useState(() => createGivenAutomaton(level))
  const [view, setView] = useState<'table' | 'graph'>('table')
  const headingId = useId()
  if (stores === undefined) return null
  return (
    <section className="given-automaton" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('given.heading')}</h2>
      <p className="muted">{t('given.note')}</p>
      <div className="given-views" role="group" aria-label={t('given.views')}>
        {(['table', 'graph'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className="tool-button"
            aria-pressed={view === v}
            onClick={() => {
              setView(v)
            }}
          >
            {t(v === 'table' ? 'sandbox.view.table' : 'sandbox.view.graph')}
          </button>
        ))}
      </div>
      <ProgramPane
        store={stores.program}
        simulation={stores.simulation}
        view={view}
        example
        views={ruleViewsAt(level.id)}
      />
    </section>
  )
}
