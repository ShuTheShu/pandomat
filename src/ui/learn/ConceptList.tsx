// "Neu in diesem Level": technical terms stay and are explained in child-friendly words (owner
// decision 26.11.2026, ADR-035). The same explanations make up the "Lexikon" in the help.
import { glossaryTerm, type GlossaryTerm } from '../../state/learn-path'

export function ConceptList({
  ids,
  headingId,
}: {
  readonly ids: readonly string[]
  readonly headingId?: string
}) {
  const terms = ids.map(glossaryTerm).filter((x): x is GlossaryTerm => x !== undefined)
  if (terms.length === 0) return null
  return (
    <dl className="concept-list" aria-labelledby={headingId}>
      {terms.map((term) => (
        <div key={term.id} className="concept">
          <dt>{term.term}</dt>
          <dd>{term.text}</dd>
        </div>
      ))}
    </dl>
  )
}
