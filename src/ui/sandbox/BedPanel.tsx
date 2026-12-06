// Sandbox acceptor (PD-012, concept §3.5): the word to try, alphabet and level rule instead of the
// world editor. The bed is generated from the word; changing the stage keeps the automaton.
import { trapOfStage, wordWorld } from '../../core/acceptor'
import { LIMITS } from '../../core/limits'
import { ACCEPTOR_TRAPS, NONDETERMINISMS } from '../../core/types'
import { t } from '../../i18n'
import {
  useBed,
  useProgramEditor,
  type BedStoreApi,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { currentAutomaton, currentProgram } from '../../state/program-editor'
import type { SandboxKind } from '../../state/workspace'
import { Icon } from '../icons'
import { symbolLabel, TRAP_LABELS } from '../program/acceptor-labels'
import { stateName } from '../program/labels'
import { SimulationWorldPane } from '../simulation/SimulationWorldPane'
import { SymbolGlyph } from '../simulation/WordBar'
import '../styles/acceptor.css'

interface Props {
  readonly bed: BedStoreApi
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly foldDetails?: boolean
}

export function BedPanel({ bed, program, simulation, foldDetails = false }: Props) {
  const word = useBed(bed, (s) => s.word)
  const alphabet = useBed(bed, (s) => s.alphabet)
  const trap = useBed(bed, (s) => trapOfStage(s.stage))
  const nondeterminism = useBed(bed, (s) => s.nondeterminism)
  const automaton = useProgramEditor(program, currentAutomaton)
  // A pattern runs as an automaton with several next states (PD-081): kind and rule are fixed.
  const isPattern = useProgramEditor(program, (s) => currentProgram(s).pattern !== undefined)
  const b = () => bed.getState()
  return (
    <div className="bed-panel">
      <section className="editor-card bed-settings" aria-labelledby="bed-heading">
        <h2 id="bed-heading">{t('acceptor.sandbox.heading')}</h2>
        <div className="level-actions">
          <label className="field inline-field">
            <span>{t('acceptor.editor.alphabet')}</span>
            <select
              value={alphabet.includes('white') ? 'colours' : 'blossom'}
              onChange={(e) => {
                b().setAlphabet(e.target.value === 'colours' ? ['pink', 'white'] : ['pink'])
              }}
            >
              <option value="blossom">{t('acceptor.editor.alphabetBlossom')}</option>
              <option value="colours">{t('acceptor.editor.alphabetColours')}</option>
            </select>
          </label>
          {!isPattern && (
            <label className="field inline-field">
              <span>{t('acceptor.rule.kinds')}</span>
              <select
                value={nondeterminism ?? 'deterministic'}
                onChange={(e) => {
                  b().setNondeterminism(NONDETERMINISMS.find((x) => x === e.target.value))
                }}
              >
                <option value="deterministic">{t('acceptor.rule.deterministic')}</option>
                {NONDETERMINISMS.map((x) => (
                  <option key={x} value={x}>
                    {t(x === 'nextStates' ? 'acceptor.rule.nextStates' : 'acceptor.rule.jumps')}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!isPattern && (
            <label className="field inline-field">
              <span>{t('acceptor.rule.label')}</span>
              <select
                value={trap}
                disabled={nondeterminism !== undefined}
                aria-describedby={nondeterminism === undefined ? undefined : 'bed-trap-fixed'}
                onChange={(e) => {
                  const next = ACCEPTOR_TRAPS.find((x) => x === e.target.value)
                  if (next !== undefined) b().setTrap(next)
                }}
              >
                {ACCEPTOR_TRAPS.map((x) => (
                  <option key={x} value={x}>
                    {t(TRAP_LABELS[x])}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {nondeterminism !== undefined && !isPattern && (
          <p id="bed-trap-fixed" className="muted">
            {t('acceptor.rule.trapFixed')}
          </p>
        )}
        <div className="own-word-buttons" role="group" aria-label={t('acceptor.ownWord.symbols')}>
          {alphabet.map((symbol) => (
            <button
              key={symbol}
              type="button"
              className="tool-button"
              disabled={word.length >= LIMITS.wordLengthMax}
              onClick={() => {
                b().setWord([...word, symbol])
              }}
            >
              <SymbolGlyph symbol={symbol} />
              <span>{t('acceptor.ownWord.add', { symbol: symbolLabel(symbol, alphabet) })}</span>
            </button>
          ))}
          <button
            type="button"
            className="tool-button"
            disabled={word.length === 0}
            onClick={() => {
              b().setWord(word.slice(0, -1))
            }}
          >
            <Icon name="erase" />
            <span>{t('acceptor.ownWord.remove')}</span>
          </button>
          <button
            type="button"
            className="tool-button"
            disabled={word.length === 0}
            onClick={() => {
              b().setWord([])
            }}
          >
            <Icon name="trash" />
            <span>{t('acceptor.sandbox.clear')}</span>
          </button>
        </div>
      </section>
      <SimulationWorldPane
        simulation={simulation}
        baseWorld={wordWorld(word)}
        heading={t('acceptor.sandbox.bed')}
        foldDetails={foldDetails}
        acceptor={{ alphabet, stateName: (id) => stateName(automaton, id) }}
      />
    </div>
  )
}

/** "Neues Programm", "Neuer Akzeptor" or "Neues Muster" in the sandbox. */
export function NewSandboxButtons({ onNew }: { readonly onNew: (kind: SandboxKind) => void }) {
  return (
    <div className="level-actions sandbox-new">
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          onNew('mealy')
        }}
      >
        <Icon name="newWorld" />
        <span>{t('acceptor.sandbox.newMealy')}</span>
      </button>
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          onNew('acceptor')
        }}
      >
        <Icon name="word" />
        <span>{t('acceptor.sandbox.newAcceptor')}</span>
      </button>
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          onNew('pattern')
        }}
      >
        <Icon name="pencil" />
        <span>{t('acceptor.sandbox.newPattern')}</span>
      </button>
    </div>
  )
}
