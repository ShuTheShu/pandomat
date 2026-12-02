// Import with review (security-and-recovery.md §4): after the file passed all checks, every level
// and project is listed with its status; conflicts keep the local version unless the user chooses
// otherwise, and replacing asks once more. Nothing is written before "Importieren".
import { useId, useState } from 'react'
import { t, tPlural, type MessageKey } from '../../i18n'
import type { AnyDocument, DocumentKind, ValidationMode } from '../../state/files'
import { levelLibrary, progress, projectLibrary, workspace } from '../../state/hooks'
import {
  applyImport,
  choicesFor,
  defaultChoices,
  planImport,
  type Choice,
  type ImportOutcome,
  type ImportPlan,
  type ImportSource,
  type ItemStatus,
} from '../../state/import-plan'
import { FileImportButton } from './FileImportButton'

const STATUS_LABELS = {
  new: 'import.status.new',
  identical: 'import.status.identical',
  conflict: 'import.status.conflict',
  builtIn: 'import.status.builtIn',
  levelProgram: 'import.status.levelProgram',
} as const satisfies Record<ItemStatus, MessageKey>

const CHOICE_LABELS = {
  add: 'import.choice.add',
  skip: 'import.choice.skip',
  copy: 'import.choice.copy',
  replace: 'import.choice.replace',
} as const satisfies Record<Choice, MessageKey>

/** Turns an imported document into the parts to merge; undefined for kinds handled elsewhere. */
export function importSource(doc: AnyDocument): ImportSource | undefined {
  switch (doc.kind) {
    case 'level':
      return { levels: [doc.document] }
    case 'pack':
      return { levels: doc.document.levels }
    case 'project':
      return { projects: [doc.document] }
    case 'backup':
      return {
        levels: doc.document.customLevels,
        projects: doc.document.projects,
        references: doc.document.referenceSolutions ?? [],
        progress: doc.document.progress,
      }
    case 'world':
      return undefined
  }
}

const targets = () => ({
  library: levelLibrary(),
  projects: projectLibrary(),
  progress: progress(),
  workspace: workspace(),
})

function ImportReview({
  plan,
  onApply,
  onCancel,
}: {
  plan: ImportPlan
  onApply: (choices: Record<string, Choice>) => void
  onCancel: () => void
}) {
  const [choices, setChoices] = useState(() => defaultChoices(plan))
  const headingId = useId()
  const p = plan.progress
  return (
    <section className="import-review" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('import.reviewHeading')}</h3>
      {plan.items.length > 0 && (
        <ul className="import-items">
          {plan.items.map((item) => {
            const options = choicesFor(item.status)
            const typeLabel = item.kind === 'level' ? t('import.kind.level') : t('import.kind.project')
            return (
              <li key={item.key} className={`import-item status-${item.status}`}>
                <fieldset>
                  <legend>
                    {typeLabel} {t('ui.quoted', { text: item.title })} –{' '}
                    <strong>{t(STATUS_LABELS[item.status])}</strong>
                  </legend>
                  <div className="import-choices">
                    {options.map((option) => (
                      <label key={option} className="check-chip">
                        <input
                          type="radio"
                          name={`${headingId}-${item.key}`}
                          checked={choices[item.key] === option}
                          onChange={() => {
                            setChoices({ ...choices, [item.key]: option })
                          }}
                        />
                        <span>{t(CHOICE_LABELS[option])}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </li>
            )
          })}
        </ul>
      )}
      {p.added + p.completed + p.unchanged > 0 && (
        <p>
          {t('import.progressSummary', { added: p.added, completed: p.completed, unchanged: p.unchanged })}
        </p>
      )}
      <div className="level-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            onApply(choices)
          }}
        >
          {t('import.apply')}
        </button>
        <button type="button" className="button" onClick={onCancel}>
          {t('import.cancel')}
        </button>
      </div>
    </section>
  )
}

interface Props {
  readonly label: string
  readonly expected: readonly DocumentKind[]
  readonly mode?: ValidationMode
  readonly disabled?: boolean
  /** Called after a successful import, e.g. to open the imported item. */
  readonly onImported?: (outcome: ImportOutcome, plan: ImportPlan) => void
}

export function ImportFlow({ label, expected, mode, disabled = false, onImported }: Props) {
  const [plan, setPlan] = useState<ImportPlan | undefined>(undefined)
  const [message, setMessage] = useState('')
  return (
    <div className="import-flow">
      <FileImportButton
        label={label}
        expected={expected}
        disabled={disabled}
        {...(mode === undefined ? {} : { mode })}
        onDocument={(doc) => {
          const source = importSource(doc)
          if (source === undefined) return
          setMessage('')
          setPlan(planImport(source, targets()))
        }}
      />
      {plan !== undefined && (
        <ImportReview
          plan={plan}
          onCancel={() => {
            setPlan(undefined)
            setMessage(t('import.cancelled'))
          }}
          onApply={(choices) => {
            const replacing = Object.values(choices).filter((c) => c === 'replace').length
            if (replacing > 0 && !window.confirm(tPlural('import.confirmReplace', replacing))) return
            const outcome = applyImport(plan, choices, targets())
            setPlan(undefined)
            setMessage(t('import.done', { ...outcome }))
            onImported?.(outcome, plan)
          }}
        />
      )}
      <p className="muted" role="status">
        {message}
      </p>
    </div>
  )
}
