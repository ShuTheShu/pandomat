// The pattern of a pattern level where the program views would be (PD-081): the editor of
// „Muster schreiben“, the pattern of „Passt das Wort?“, or the two patterns of „Gleich oder
// verschieden?“. The lit tiles follow the run on screen.
import type { Level, WordSymbol } from '../../core/types'
import { t } from '../../i18n'
import type { ProgramEditorStoreApi, SimulationStoreApi } from '../../state/hooks'
import { distinguishNames } from '../learn/DistinguishPane'
import { PatternEditor } from './PatternEditor'
import { LitLine, PatternShown, useLitTiles } from './PatternShown'
import { useProgramEditor } from '../../state/hooks'
import { currentProgram } from '../../state/program-editor'

/** What a level does with patterns: the learner writes one, or one or two are shown. */
export type LevelPatterns =
  { readonly kind: 'write' } | { readonly kind: 'shown'; readonly patterns: readonly string[] }

export function levelPatterns(level: Level): LevelPatterns | undefined {
  if (level.acceptor?.writePattern !== undefined) return { kind: 'write' }
  const task = level.task
  if (task?.type === 'predict' && task.pattern !== undefined)
    return { kind: 'shown', patterns: [task.pattern] }
  if (task?.type === 'distinguish' && task.patterns !== undefined)
    return { kind: 'shown', patterns: task.patterns }
  return undefined
}

interface Props {
  readonly level: Level
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  /** „Gleich oder verschieden?“: the pattern whose run the world shows. */
  readonly side: 0 | 1
}

export function LevelPattern({ level, program, simulation, side }: Props) {
  const patterns = levelPatterns(level)
  const alphabet = level.acceptor?.alphabet ?? []
  if (patterns === undefined) return null
  if (patterns.kind === 'write')
    return <WritePattern store={program} simulation={simulation} alphabet={alphabet} />
  const [first, second] = patterns.patterns
  if (first === undefined) return null
  if (second === undefined)
    return <PatternShown pattern={first} alphabet={alphabet} simulation={simulation} />
  const names = distinguishNames(level)
  return (
    <div className="distinguish-programs">
      {[first, second].map((pattern, i) => (
        <section
          key={names[i]}
          className="distinguish-program"
          aria-labelledby={`distinguish-pattern-${String(i)}`}
        >
          <h3 id={`distinguish-pattern-${String(i)}`}>
            {t('pattern.namedHeading', { name: names[i] ?? '' })}
          </h3>
          <PatternShown pattern={pattern} alphabet={alphabet} {...(i === side ? { simulation } : {})} />
        </section>
      ))}
    </div>
  )
}

function WritePattern({
  store,
  simulation,
  alphabet,
}: {
  readonly store: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
  readonly alphabet: readonly WordSymbol[]
}) {
  const lit = useLitTiles(simulation)
  const pattern = useProgramEditor(store, (s) => currentProgram(s).pattern ?? '')
  return (
    <div className="pattern-shown">
      <PatternEditor store={store} alphabet={alphabet} lit={lit.tiles} />
      <LitLine pattern={pattern} lit={lit} />
    </div>
  )
}
