// One help for a level (owner feedback 26.11.2026, PD-017, ADR-047): instead of "Tipp anzeigen" and
// "Was muss ich jetzt tun?" side by side, a single "Hilfe" asks what the learner needs. Which
// questions it offers depends on the level and the situation; this module decides that without
// knowing React or the stores.

/**
 * - `task`: "Was muss ich nochmal tun?" – the task in other words.
 * - `hint`: "Gib mir einen Tipp" – the staged hints of the level, one at a time.
 * - `stuck`: "Ich komme gar nicht weiter" – the next step of the guide, or the most concrete hint.
 * - `why`: "Warum klappt es nicht?" – after a test of the current program failed.
 * - `error`: "Erkläre den Fehler" – the program has errors, or its run ended with one.
 */
export type HelpTopic = 'task' | 'hint' | 'stuck' | 'why' | 'error'

export interface HelpSituation {
  /** Number of staged hints of the level. */
  readonly hints: number
  /** The level has a step-by-step guide (PD-013). */
  readonly guide: boolean
  /** The selected world failed with the current program: wrong result or step limit. */
  readonly failed: boolean
  /** The program has errors, or the run of the current program ended with an error. */
  readonly error: boolean
}

/** The questions offered now; the ones about the current situation come first. */
export function helpTopics(s: HelpSituation): HelpTopic[] {
  const topics: HelpTopic[] = []
  if (s.error) topics.push('error')
  if (s.failed && !s.error) topics.push('why')
  topics.push('task')
  if (s.hints > 0) topics.push('hint')
  if (stuckHelp(s) !== undefined) topics.push('stuck')
  return topics
}

/** Topics that belong to the situation rather than to the level (offered first, marked). */
export function situational(topic: HelpTopic): boolean {
  return topic === 'why' || topic === 'error'
}

/**
 * What "Ich komme gar nicht weiter" shows (owner decision): the next step of the guide where the
 * level has one, otherwise the most concrete (last) hint. Undefined when the level has neither.
 */
export function stuckHelp(s: Pick<HelpSituation, 'guide' | 'hints'>): 'guide' | 'lastHint' | undefined {
  if (s.guide) return 'guide'
  return s.hints > 0 ? 'lastHint' : undefined
}
