// "Lexikon": the technical terms stay (owner decision 26.11.2026) and are explained in child-friendly
// German. Levels introduce terms through learn-path.json (`concepts`); the help page lists all.
import type { SensorId } from '../core/types'
import data from './glossary.json'
import { localizeContent } from './localize'
import { contentOverlay } from './overlays'

export interface GlossaryTerm {
  readonly id: string
  readonly term: string
  readonly text: string
  /** A term for one sensor: the level that introduces it offers the sensor from then on. */
  readonly sensor?: SensorId
}

export const GLOSSARY: readonly GlossaryTerm[] = localizeContent(data, contentOverlay('glossary'))
  .terms as readonly GlossaryTerm[]

export function glossaryTerm(id: string): GlossaryTerm | undefined {
  return GLOSSARY.find((t) => t.id === id)
}
