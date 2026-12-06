// Word bar above a bed (PD-012, concept §5.6): the read part dimmed, the current symbol marked as the
// read head, the rest normal, wrapped for long words. A live region tells the reading position.
import type { Word, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { symbolLabel, wordText } from '../program/acceptor-labels'

export function SymbolGlyph({ symbol }: { readonly symbol: WordSymbol }) {
  if (symbol === 'none') return <span className="symbol-glyph is-empty" aria-hidden="true" />
  return (
    <img
      className="symbol-glyph"
      src={symbol === 'white' ? SPRITE_URLS['blossom-white'] : SPRITE_URLS.blossom}
      alt=""
      aria-hidden="true"
      width={22}
      height={22}
    />
  )
}

/** A word as a row of small symbols (word list, word editor). */
export function WordGlyphs({
  word,
  alphabet,
}: {
  readonly word: Word
  readonly alphabet: readonly WordSymbol[]
}) {
  return (
    <span className="word-glyphs" title={wordText(word, alphabet)}>
      {word.length === 0 ? (
        // The hidden text below names the word for screen readers; this is its visible label.
        <span className="word-empty" aria-hidden="true">
          {t('acceptor.emptyWordShort')}
        </span>
      ) : (
        word.map((s, i) => <SymbolGlyph key={i} symbol={s} />)
      )}
      <span className="visually-hidden">{wordText(word, alphabet)}</span>
    </span>
  )
}

interface Props {
  readonly word: Word
  readonly alphabet: readonly WordSymbol[]
  /** Number of symbols read so far (the panda's column on the bed). */
  readonly read: number
  readonly stateName?: string | undefined
  /** Several runs (PD-079): „Zustände: A, C“ or „Zustand: A · Lauf: A, B“, shown under the word. */
  readonly stateLine?: string | undefined
}

/** The reading position for screen readers; before a run there is no state to name yet. */
function statusText(
  word: Word,
  alphabet: readonly WordSymbol[],
  read: number,
  stateName: string | undefined,
  stateLine: string | undefined,
): string {
  const values = { word: wordText(word, alphabet), read: Math.min(read, word.length), total: word.length }
  if (stateLine !== undefined) return t('acceptor.wordBar.statusRuns', { ...values, line: stateLine })
  if (stateName === undefined) return t('acceptor.wordBar.statusIdle', values)
  return t('acceptor.wordBar.status', { ...values, state: stateName })
}

export function WordBar({ word, alphabet, read, stateName, stateLine }: Props) {
  const done = read >= word.length
  return (
    <div className="word-bar">
      <p className="word-bar-label">{t('acceptor.wordBar.label')}</p>
      <ol className="word-symbols" aria-hidden="true">
        {word.map((symbol, i) => (
          <li
            key={i}
            className={`word-symbol${i < read ? ' is-read' : ''}${i === read ? ' is-head' : ''}`}
            title={symbolLabel(symbol, alphabet)}
          >
            <SymbolGlyph symbol={symbol} />
          </li>
        ))}
        <li className={`word-symbol word-end${done ? ' is-head' : ''}`}>
          {/* The flag of the end-of-word cell in the garden (PD-072). */}
          <img className="word-end-flag" src={SPRITE_URLS['end-flag']} alt="" width={12} height={20} />
          {t('acceptor.wordBar.end')}
        </li>
      </ol>
      {stateLine !== undefined && (
        <p className="word-bar-state" aria-hidden="true">
          {stateLine}
        </p>
      )}
      <p className="visually-hidden" aria-live="polite">
        {statusText(word, alphabet, read, stateName, stateLine)}
      </p>
    </div>
  )
}
