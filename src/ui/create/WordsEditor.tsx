// Level editor for acceptor levels (PD-012, concept §5.6): alphabet, kind of automaton and start view of
// the runs (PD-079), level rule (PD-076), language notation and the example words with their expected
// verdicts. The beds are generated from the words, so no
// world editor is needed.
import { useState } from 'react'
import { LIMITS } from '../../core/limits'
import {
  addWord,
  addWordsUpTo,
  removeWord,
  setAlphabet,
  setLanguageNotation,
  setMainWord,
  setNondeterminism,
  setRunView,
  setTrap,
  setWordExpected,
  derivedVerdicts,
  type LevelEdit,
} from '../../core/level-commands'
import { trapOfStage } from '../../core/acceptor'
import { needsSeveralRuns } from '../../core/nfa'
import {
  ACCEPTOR_TRAPS,
  NONDETERMINISMS,
  RUN_VIEWS,
  type Level,
  type Verdict,
  type WordSymbol,
} from '../../core/types'
import { t } from '../../i18n'
import { Icon } from '../icons'
import { symbolLabel, TRAP_LABELS, verdictLabel } from '../program/acceptor-labels'
import { SymbolGlyph, WordGlyphs } from '../simulation/WordBar'
import { DraftField } from './DraftField'
import '../styles/acceptor.css'

function nextWordId(taken: readonly string[]): string {
  for (let n = 1; ; n++) {
    const id = `w${String(n)}`
    if (!taken.includes(id)) return id
  }
}

interface Props {
  readonly level: Level
  readonly edit: (fn: (level: Level) => LevelEdit) => void
}

const okEdit =
  (fn: (level: Level) => Level) =>
  (level: Level): LevelEdit => ({ ok: true, level: fn(level) })

export function WordsEditor({ level, edit }: Props) {
  const spec = level.acceptor
  const [draft, setDraft] = useState<WordSymbol[]>([])
  const [length, setLength] = useState(3)
  if (spec === undefined) return null
  const colours = spec.alphabet.includes('white')
  const maxGenerate = colours ? 3 : 5
  // „Mitlaufen“ (PD-085) and „Finde alle Läufe“ (PD-088): every word says what the given program says.
  const derived = derivedVerdicts(level) !== undefined
  const add = (expected: Verdict) => {
    edit((l) => addWord(l, nextWordId(l.acceptor?.words.map((w) => w.id) ?? []), draft, expected))
    setDraft([])
  }
  return (
    <section className="editor-card words-editor" aria-labelledby="words-edit-heading">
      <h2 id="words-edit-heading">{t('acceptor.editor.heading')}</h2>
      <label className="field">
        <span>{t('acceptor.editor.alphabet')}</span>
        <select
          value={colours ? 'colours' : 'blossom'}
          onChange={(e) => {
            const next: WordSymbol[] = e.target.value === 'colours' ? ['pink', 'white'] : ['pink']
            edit(okEdit((l) => setAlphabet(l, next)))
          }}
        >
          <option value="blossom">{t('acceptor.editor.alphabetBlossom')}</option>
          <option value="colours">{t('acceptor.editor.alphabetColours')}</option>
        </select>
      </label>
      <label className="field">
        <span>{t('acceptor.rule.kinds')}</span>
        <select
          value={spec.nondeterminism ?? 'deterministic'}
          onChange={(e) => {
            const next = NONDETERMINISMS.find((x) => x === e.target.value)
            edit(okEdit((l) => setNondeterminism(l, next)))
          }}
        >
          {/* „Lauf finden“ always has several runs (PD-079), a table of an NFA too (PD-087). */}
          <option
            value="deterministic"
            disabled={
              level.task?.type === 'findRun' ||
              (level.task?.type === 'stateTable' && needsSeveralRuns(level.task.program))
            }
          >
            {t('acceptor.rule.deterministic')}
          </option>
          {NONDETERMINISMS.map((x) => (
            <option key={x} value={x}>
              {t(x === 'nextStates' ? 'acceptor.rule.nextStates' : 'acceptor.rule.jumps')}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t('acceptor.rule.label')}</span>
        <select
          value={trapOfStage(spec.stage)}
          disabled={spec.nondeterminism !== undefined}
          aria-describedby={spec.nondeterminism === undefined ? undefined : 'words-trap-fixed'}
          onChange={(e) => {
            const trap = ACCEPTOR_TRAPS.find((x) => x === e.target.value)
            if (trap !== undefined) edit(okEdit((l) => setTrap(l, trap)))
          }}
        >
          {ACCEPTOR_TRAPS.map((trap) => (
            <option key={trap} value={trap}>
              {t(TRAP_LABELS[trap])}
            </option>
          ))}
        </select>
      </label>
      {spec.nondeterminism !== undefined && (
        <>
          <p id="words-trap-fixed" className="muted">
            {t('acceptor.rule.trapFixed')}
          </p>
          <label className="field">
            <span>{t('acceptor.editor.runView')}</span>
            <select
              value={spec.runView ?? 'all'}
              onChange={(e) => {
                const view = RUN_VIEWS.find((x) => x === e.target.value)
                if (view !== undefined) edit(okEdit((l) => setRunView(l, view)))
              }}
            >
              {RUN_VIEWS.map((x) => (
                <option key={x} value={x}>
                  {t(x === 'all' ? 'runs.view.all' : 'runs.view.choose')}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <DraftField
        label={t('acceptor.editor.notation')}
        value={level.metadata.languageNotation ?? ''}
        maxLength={LIMITS.languageNotationMaxLength}
        onCommit={(text) => {
          edit((l) => setLanguageNotation(l, text))
        }}
      />

      {/* A state table has no example words (PD-083): the table replaces them. */}
      {level.task?.type !== 'stateTable' && (
        <>
          <h3>{t('acceptor.editor.wordsHeading', { count: spec.words.length, max: LIMITS.wordsMax })}</h3>
          <ul className="word-edit-list">
            {spec.words.map((entry, i) => (
              <li key={entry.id}>
                <WordGlyphs word={entry.word} alphabet={spec.alphabet} />
                {/* „Mitlaufen“ (PD-085): the given program decides the verdict. */}
                {derived ? (
                  <span className={`word-expected is-${entry.expected}`}>
                    {t('acceptor.words.expected', { verdict: verdictLabel(entry.expected) })}
                  </span>
                ) : (
                  <label className="field inline-field">
                    <span className="visually-hidden">{t('acceptor.editor.expectedFor', { n: i + 1 })}</span>
                    <select
                      value={entry.expected}
                      onChange={(e) => {
                        const expected: Verdict = e.target.value === 'accept' ? 'accept' : 'reject'
                        edit(okEdit((l) => setWordExpected(l, entry.id, expected)))
                      }}
                    >
                      <option value="accept">
                        {t('acceptor.words.expected', { verdict: verdictLabel('accept') })}
                      </option>
                      <option value="reject">
                        {t('acceptor.words.expected', { verdict: verdictLabel('reject') })}
                      </option>
                    </select>
                  </label>
                )}
                {i === 0 ? (
                  <span className="badge start-badge">{t('acceptor.editor.mainWord')}</span>
                ) : (
                  <button
                    type="button"
                    className="tool-button"
                    onClick={() => {
                      edit(okEdit((l) => setMainWord(l, entry.id)))
                    }}
                  >
                    {t('acceptor.editor.makeMain', { n: i + 1 })}
                  </button>
                )}
                <button
                  type="button"
                  className="mini-button"
                  disabled={spec.words.length === 1}
                  aria-label={t('acceptor.editor.remove', { n: i + 1 })}
                  title={t('acceptor.editor.remove', { n: i + 1 })}
                  onClick={() => {
                    edit(okEdit((l) => removeWord(l, entry.id)))
                  }}
                >
                  <Icon name="trash" />
                </button>
              </li>
            ))}
          </ul>

          <h3>{t('acceptor.editor.newWord')}</h3>
          <div className="own-word-row">
            <WordGlyphs word={draft} alphabet={spec.alphabet} />
          </div>
          <div className="own-word-buttons" role="group" aria-label={t('acceptor.ownWord.symbols')}>
            {spec.alphabet.map((symbol) => (
              <button
                key={symbol}
                type="button"
                className="tool-button"
                disabled={draft.length >= LIMITS.wordLengthMax}
                onClick={() => {
                  setDraft([...draft, symbol])
                }}
              >
                <SymbolGlyph symbol={symbol} />
                <span>{t('acceptor.ownWord.add', { symbol: symbolLabel(symbol, spec.alphabet) })}</span>
              </button>
            ))}
            <button
              type="button"
              className="tool-button"
              disabled={draft.length === 0}
              onClick={() => {
                setDraft(draft.slice(0, -1))
              }}
            >
              <Icon name="erase" />
              <span>{t('acceptor.ownWord.remove')}</span>
            </button>
          </div>
          <div className="level-actions">
            {derived ? (
              <button
                type="button"
                className="button"
                onClick={() => {
                  add('accept')
                }}
              >
                {t('acceptor.editor.addWord')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    add('accept')
                  }}
                >
                  {t('acceptor.editor.addYes')}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    add('reject')
                  }}
                >
                  {t('acceptor.editor.addNo')}
                </button>
              </>
            )}
          </div>

          <div className="level-actions">
            <label className="field inline-field">
              <span>{t('acceptor.editor.upTo')}</span>
              <select
                value={Math.min(length, maxGenerate)}
                onChange={(e) => {
                  setLength(Number(e.target.value))
                }}
              >
                {Array.from({ length: maxGenerate }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="tool-button"
              onClick={() => {
                edit(okEdit((l) => addWordsUpTo(l, Math.min(length, maxGenerate), nextWordId)))
              }}
            >
              <Icon name="plus" />
              <span>{t('acceptor.editor.generate')}</span>
            </button>
          </div>
          <p className="muted">{t('acceptor.editor.generateHint')}</p>
        </>
      )}
    </section>
  )
}
