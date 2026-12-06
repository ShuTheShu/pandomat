// „Muster schreiben“ (PD-081, concept §4.2): the learner's pattern as a row of tiles with a cursor,
// and a palette of large buttons below it. The keyboard types the same tokens (B, L, W, |, *, ( and )),
// arrows move the cursor, Backspace and Delete remove a token. Errors stand in words below the row,
// while typing, without blocking; the faulty token is marked.
import { useId, useState, type KeyboardEvent } from 'react'
import { parsePattern, patternText, patternTokens, type PatternToken } from '../../core/pattern'
import type { WordSymbol } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { useProgramEditor, type ProgramEditorStoreApi } from '../../state/hooks'
import { currentProgram, programRedoAvailable, programUndoAvailable } from '../../state/program-editor'
import { Icon } from '../icons'
import { symbolLabel } from '../program/acceptor-labels'
import { SymbolGlyph } from '../simulation/WordBar'
import { patternErrorMessage } from './pattern-text'
import { PatternTiles, patternSpoken } from './PatternTiles'
import '../styles/pattern.css'

const OPERATORS = [
  { token: '|', label: 'pattern.editor.or' },
  { token: '*', label: 'pattern.editor.star' },
  { token: '(', label: 'pattern.editor.open' },
  { token: ')', label: 'pattern.editor.close' },
] as const satisfies readonly { token: PatternToken; label: MessageKey }[]

interface Props {
  readonly store: ProgramEditorStoreApi
  readonly alphabet: readonly WordSymbol[]
  /** While the panda reads the pattern: the lit tiles (PD-081). */
  readonly lit?: ReadonlySet<number>
}

export function PatternEditor({ store, alphabet, lit }: Props) {
  const text = useProgramEditor(store, (s) => currentProgram(s).pattern ?? '')
  const canUndo = useProgramEditor(store, programUndoAvailable)
  const canRedo = useProgramEditor(store, programRedoAvailable)
  const tokens = patternTokens(text) ?? []
  // The cursor stands before a token; it follows edits and is kept inside the row.
  const [cursorState, setCursor] = useState(tokens.length)
  const cursor = Math.min(cursorState, tokens.length)
  const errorId = useId()
  const keysId = useId()
  const parsed = parsePattern(tokens, alphabet)
  const error = parsed.ok || tokens.length === 0 ? undefined : parsed.error

  const write = (next: readonly PatternToken[], nextCursor: number) => {
    store.getState().setPattern(patternText(next))
    setCursor(nextCursor)
  }
  const insert = (token: PatternToken) => {
    write([...tokens.slice(0, cursor), token, ...tokens.slice(cursor)], cursor + 1)
  }
  const removeBefore = () => {
    if (cursor > 0) write([...tokens.slice(0, cursor - 1), ...tokens.slice(cursor)], cursor - 1)
  }
  const removeAfter = () => {
    if (cursor < tokens.length) write([...tokens.slice(0, cursor), ...tokens.slice(cursor + 1)], cursor)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const typed = e.key.length === 1 ? patternTokens(e.key)?.[0] : undefined
    if (typed !== undefined && (!/^[A-Za-z]$/.test(e.key) || alphabet.includes(typed as WordSymbol))) {
      insert(typed)
    } else if (e.key === 'Backspace') removeBefore()
    else if (e.key === 'Delete') removeAfter()
    else if (e.key === 'ArrowLeft') setCursor(Math.max(0, cursor - 1))
    else if (e.key === 'ArrowRight') setCursor(Math.min(tokens.length, cursor + 1))
    else if (e.key === 'Home') setCursor(0)
    else if (e.key === 'End') setCursor(tokens.length)
    else return
    e.preventDefault()
  }

  return (
    <div className="pattern-editor">
      <div
        className={`pattern-row${error === undefined ? '' : ' has-error'}`}
        role="textbox"
        tabIndex={0}
        aria-label={t('pattern.editor.row', { n: cursor, total: tokens.length })}
        aria-describedby={`${keysId}${error === undefined ? '' : ` ${errorId}`}`}
        aria-invalid={error !== undefined}
        onKeyDown={onKeyDown}
      >
        <span className="visually-hidden">
          {t('pattern.spoken', { tokens: patternSpoken(tokens, alphabet) })}
        </span>
        <PatternTiles
          tokens={tokens}
          alphabet={alphabet}
          cursor={cursor}
          numbered
          {...(lit === undefined ? {} : { lit })}
          {...(error === undefined || error.code === 'empty' ? {} : { errorAt: error.at })}
        />
      </div>
      <p id={keysId} className="pattern-keys muted">
        {t(alphabet.includes('white') ? 'pattern.editor.keysColours' : 'pattern.editor.keys')}
      </p>
      {error !== undefined && (
        <p id={errorId} className="pattern-error" role="status">
          {patternErrorMessage(error.code)}
        </p>
      )}
      <div className="pattern-palette" role="group" aria-label={t('pattern.editor.palette')}>
        {alphabet.map((symbol) => (
          <button
            key={symbol}
            type="button"
            className="pattern-key is-symbol"
            onClick={() => {
              insert(symbol)
            }}
          >
            <SymbolGlyph symbol={symbol} />
            <span>{symbolLabel(symbol, alphabet)}</span>
          </button>
        ))}
        {OPERATORS.map(({ token, label }) => (
          <button
            key={token}
            type="button"
            className="pattern-key is-operator"
            onClick={() => {
              insert(token)
            }}
          >
            <span className="pattern-glyph" aria-hidden="true">
              {token}
            </span>
            <span>{t(label)}</span>
          </button>
        ))}
      </div>
      <div className="pattern-tools" role="group" aria-label={t('pattern.editor.heading')}>
        <button
          type="button"
          className="tool-button"
          aria-label={t('pattern.editor.left')}
          title={t('pattern.editor.left')}
          disabled={cursor === 0}
          onClick={() => {
            setCursor(cursor - 1)
          }}
        >
          <span aria-hidden="true">◀</span>
        </button>
        <button
          type="button"
          className="tool-button"
          aria-label={t('pattern.editor.right')}
          title={t('pattern.editor.right')}
          disabled={cursor === tokens.length}
          onClick={() => {
            setCursor(cursor + 1)
          }}
        >
          <span aria-hidden="true">▶</span>
        </button>
        <button type="button" className="tool-button" disabled={cursor === 0} onClick={removeBefore}>
          <Icon name="trash" />
          <span>{t('pattern.editor.delete')}</span>
        </button>
        <button
          type="button"
          className="tool-button"
          disabled={!canUndo}
          onClick={() => {
            store.getState().undo()
          }}
        >
          <Icon name="undo" />
          <span>{t('worldEditor.undo')}</span>
        </button>
        <button
          type="button"
          className="tool-button"
          disabled={!canRedo}
          onClick={() => {
            store.getState().redo()
          }}
        >
          <Icon name="redo" />
          <span>{t('worldEditor.redo')}</span>
        </button>
      </div>
    </div>
  )
}
