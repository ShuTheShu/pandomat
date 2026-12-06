// A pattern shown read-only (PD-081): „Passt das Wort?“, „Gleich oder verschieden?“ and the given
// pattern beside a build task. With a simulation, the tiles the last symbol may have been light up
// while the panda reads – the set of states of the position automaton, shown on the pattern.
import { litTiles, patternTokens } from '../../core/pattern'
import type { WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import { useSimulation, type SimulationStoreApi } from '../../state/hooks'
import { PatternTiles, patternSpoken, tileNumbers } from './PatternTiles'
import '../styles/pattern.css'

export interface LitTiles {
  /** Token indices of the lit tiles. */
  readonly tiles: ReadonlySet<number>
  /** A run is shown: only then does „nothing lit“ mean something. */
  readonly running: boolean
}

/** The lit tiles of the run on screen (the current set of states, or the one state of a chosen run). */
export function useLitTiles(simulation: SimulationStoreApi): LitTiles {
  // A string keeps the selection stable between renders; a new Set would render forever.
  const key = useSimulation(simulation, (s) => {
    const snapshot = s.run?.snapshot
    if (snapshot === undefined) return undefined
    return (snapshot.stateIds ?? [snapshot.stateId]).join(' ')
  })
  return {
    tiles: new Set(key === undefined ? [] : litTiles(key.split(' '))),
    running: key !== undefined,
  }
}

/** „Leuchtet: Stelle 1, Stelle 3“ below the tiles, while a run is shown. */
export function LitLine({ pattern, lit }: { readonly pattern: string; readonly lit: LitTiles }) {
  if (!lit.running) return null
  const numbers = tileNumbers(patternTokens(pattern) ?? [])
  const names = [...lit.tiles]
    .map((i) => numbers.get(i))
    .filter((n) => n !== undefined)
    .sort((a, b) => a - b)
    .map((n) => t('pattern.tileNumber', { n }))
  return (
    <p className="pattern-lit muted" role="status">
      {names.length === 0 ? t('pattern.litNone') : t('pattern.lit', { tiles: names.join(', ') })}
    </p>
  )
}

interface Props {
  readonly pattern: string
  readonly alphabet: readonly WordSymbol[]
  /** The run whose states light the tiles; none for a pattern that is not run (the given pattern). */
  readonly simulation?: SimulationStoreApi
}

export function PatternShown({ pattern, alphabet, simulation }: Props) {
  if (simulation !== undefined)
    return <LitPattern pattern={pattern} alphabet={alphabet} simulation={simulation} />
  return <PatternLine pattern={pattern} alphabet={alphabet} />
}

function LitPattern({ pattern, alphabet, simulation }: Props & { readonly simulation: SimulationStoreApi }) {
  const lit = useLitTiles(simulation)
  return (
    <div className="pattern-shown">
      <PatternLine pattern={pattern} alphabet={alphabet} lit={lit.tiles} />
      <LitLine pattern={pattern} lit={lit} />
    </div>
  )
}

function PatternLine({
  pattern,
  alphabet,
  lit,
}: Omit<Props, 'simulation'> & { readonly lit?: ReadonlySet<number> }) {
  const tokens = patternTokens(pattern) ?? []
  return (
    <p className="pattern-line">
      <span className="visually-hidden">
        {t('pattern.spoken', { tokens: patternSpoken(tokens, alphabet) })}
      </span>
      <PatternTiles tokens={tokens} alphabet={alphabet} numbered {...(lit === undefined ? {} : { lit })} />
    </p>
  )
}
