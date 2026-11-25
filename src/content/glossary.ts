// "Lexikon": the technical terms stay (owner decision 26.11.2026) and are explained in child-friendly
// German. Levels introduce terms through learn-path.json (`concepts`); the help page lists all.
import data from './glossary.json'

export interface GlossaryTerm {
  readonly id: string
  readonly term: string
  readonly text: string
}

export const GLOSSARY: readonly GlossaryTerm[] = data.terms

export function glossaryTerm(id: string): GlossaryTerm | undefined {
  return GLOSSARY.find((t) => t.id === id)
}
