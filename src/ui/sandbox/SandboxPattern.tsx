// The sandbox kind „Muster“ (PD-081, concept §4.4): the pattern editor with its lit tiles, the list
// „Diese Wörter passen“ up to length 6 (a word is tried in the bed with one tap), and „Automat
// bauen“, which opens the block automaton of the pattern as a new acceptor project – only here,
// never in a level, where it would solve chapter 3.
import { useId, useMemo } from 'react'
import { FITTING_WORDS_LENGTH_MAX, fittingWords, parsePatternText } from '../../core/pattern'
import type { Word } from '../../core/types'
import { t } from '../../i18n'
import {
  useBed,
  useProgramEditor,
  workspace,
  type BedStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentProgram } from '../../state/program-editor'
import { Icon } from '../icons'
import { wordText } from '../program/acceptor-labels'
import { PatternEditor } from '../pattern/PatternEditor'
import { LitLine, PatternShown, useLitTiles } from '../pattern/PatternShown'
import { SymbolGlyph } from '../simulation/WordBar'
import '../styles/pattern.css'

/** At most this many fitting words are listed; the rest are counted. */
export const FITTING_WORDS_SHOWN = 24

interface Props {
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly bed: BedStoreApi
}

export function SandboxPattern({ program, simulation, bed }: Props) {
  const alphabet = useBed(bed, (s) => s.alphabet)
  const pattern = useProgramEditor(program, (s) => currentProgram(s).pattern ?? '')
  const lit = useLitTiles(simulation)
  const words = useMemo(() => {
    const parsed = parsePatternText(pattern, alphabet)
    return parsed.ok ? fittingWords(parsed.node, alphabet) : undefined
  }, [pattern, alphabet])
  const headingId = useId()
  const noteId = useId()
  const buildNoteId = useId()
  const n = FITTING_WORDS_LENGTH_MAX

  const quoted = (word: Word) =>
    word.length === 0 ? t('pattern.differs.emptyWord') : t('ui.quoted', { text: wordText(word, alphabet) })

  return (
    <div className="sandbox-pattern">
      <div className="pattern-shown">
        <PatternEditor store={program} alphabet={alphabet} lit={lit.tiles} />
        <LitLine pattern={pattern} lit={lit} />
      </div>
      <section className="pattern-fitting" aria-labelledby={headingId}>
        <h3 id={headingId}>{t('pattern.sandbox.fitting')}</h3>
        {words === undefined ? (
          <p className="muted">{t('pattern.sandbox.fittingNotReady')}</p>
        ) : words.length === 0 ? (
          <p className="muted">{t('pattern.sandbox.fittingNone', { n })}</p>
        ) : (
          <>
            <p id={noteId} className="muted">
              {t('pattern.sandbox.fittingNote', { n })}
            </p>
            <ul className="pattern-words" aria-describedby={noteId}>
              {words.slice(0, FITTING_WORDS_SHOWN).map((word) => (
                <li key={word.join(',')}>
                  <button
                    type="button"
                    className="pattern-word"
                    aria-label={t('pattern.sandbox.tryWord', { word: quoted(word) })}
                    onClick={() => {
                      bed.getState().setWord(word)
                    }}
                  >
                    {word.length === 0 ? (
                      <span className="pattern-word-empty">{t('pattern.differs.emptyWord')}</span>
                    ) : (
                      word.map((symbol, i) => <SymbolGlyph key={i} symbol={symbol} />)
                    )}
                  </button>
                </li>
              ))}
            </ul>
            {words.length > FITTING_WORDS_SHOWN && (
              <p className="muted">
                {t('pattern.sandbox.fittingMore', { n: words.length - FITTING_WORDS_SHOWN })}
              </p>
            )}
          </>
        )}
      </section>
      <div className="level-actions">
        <button
          type="button"
          className="tool-button"
          disabled={words === undefined}
          aria-describedby={buildNoteId}
          onClick={() => {
            workspace().automatonFromPattern()
          }}
        >
          <Icon name="wrench" />
          <span>{t('pattern.sandbox.build')}</span>
        </button>
        <p id={buildNoteId} className="muted">
          {t('pattern.sandbox.buildNote')}
        </p>
      </div>
    </div>
  )
}

/** The pattern beside the debugger on narrow screens: read-only, its tiles lit by the run. */
export function SandboxPatternShown({ program, simulation, bed }: Props) {
  const alphabet = useBed(bed, (s) => s.alphabet)
  const pattern = useProgramEditor(program, (s) => currentProgram(s).pattern ?? '')
  return <PatternShown pattern={pattern} alphabet={alphabet} simulation={simulation} />
}
