// Patterns in „Level erstellen“ (PD-081, concept §4.4): the author types a pattern in letters, sees
// it as tiles and in words while typing, and it is taken over on Enter or when leaving the field –
// only once it is finished; until then the error stands below in words.
import { useId, useState } from 'react'
import { patternText, patternTokens } from '../../core/pattern'
import type { WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { patternErrorText } from '../pattern/pattern-text'
import { PatternTiles, patternSpoken } from '../pattern/PatternTiles'

interface Props {
  readonly label: string
  readonly value: string
  readonly alphabet: readonly WordSymbol[]
  readonly onCommit: (text: string) => void
}

export function PatternField({ label, value, alphabet, onCommit }: Props) {
  const [draft, setDraft] = useState({ text: value, source: value })
  if (draft.source !== value) setDraft({ text: value, source: value })
  const lettersId = useId()
  const errorId = useId()
  const parsedTokens = patternTokens(draft.text)
  const tokens = parsedTokens ?? []
  // Stored without spaces, letters in upper case.
  const text = patternText(tokens)
  const error =
    parsedTokens === undefined ? t('levelEditor.pattern.unknown') : patternErrorText(text, alphabet)
  const commit = () => {
    if (error === undefined && text !== value) onCommit(text)
  }
  return (
    <div className="field pattern-field">
      <label>
        <span>{label}</span>
        <input
          value={draft.text}
          maxLength={80}
          spellCheck={false}
          autoCapitalize="characters"
          aria-invalid={error !== undefined}
          aria-describedby={`${lettersId}${error === undefined ? '' : ` ${errorId}`}`}
          onChange={(e) => {
            setDraft({ text: e.target.value, source: value })
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
          }}
        />
      </label>
      <p id={lettersId} className="muted">
        {t(alphabet.includes('white') ? 'levelEditor.pattern.lettersColours' : 'levelEditor.pattern.letters')}
      </p>
      <p className="pattern-line">
        <span className="visually-hidden">
          {t('pattern.spoken', { tokens: patternSpoken(tokens, alphabet) })}
        </span>
        <PatternTiles tokens={tokens} alphabet={alphabet} />
      </p>
      {error !== undefined && (
        <p id={errorId} className="pattern-error" role="status">
          {error}
        </p>
      )}
    </div>
  )
}
