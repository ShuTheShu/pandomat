// Text field that edits a draft and commits on blur or Enter (one store update per edit, not per key).
import { useState } from 'react'

interface Props {
  readonly label: string
  readonly value: string
  readonly onCommit: (value: string) => void
  readonly multiline?: boolean
  readonly maxLength?: number
  readonly rows?: number
}

export function DraftField({ label, value, onCommit, multiline = false, maxLength, rows = 4 }: Props) {
  const [draft, setDraft] = useState({ text: value, source: value })
  if (draft.source !== value) setDraft({ text: value, source: value })
  const commit = () => {
    if (draft.text !== value) onCommit(draft.text)
  }
  const common = {
    value: draft.text,
    maxLength,
    onChange: (e: { target: { value: string } }) => {
      setDraft({ text: e.target.value, source: value })
    },
    onBlur: commit,
  }
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? (
        <textarea {...common} rows={rows} />
      ) : (
        <input
          {...common}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
          }}
        />
      )}
    </label>
  )
}
