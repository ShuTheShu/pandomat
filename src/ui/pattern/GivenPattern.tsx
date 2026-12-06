// The pattern to build an automaton for, read-only beside the task (PD-081, path 4 chapter 3).
import { useId } from 'react'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import { PatternShown } from './PatternShown'
import '../styles/task-types.css'

export function GivenPattern({ level }: { readonly level: Level }) {
  const headingId = useId()
  const pattern = level.acceptor?.givenPattern
  if (pattern === undefined || level.acceptor === undefined) return null
  return (
    <section className="given-automaton given-pattern" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('pattern.given.heading')}</h2>
      <p className="muted">{t('pattern.given.note')}</p>
      <PatternShown pattern={pattern} alphabet={level.acceptor.alphabet} />
    </section>
  )
}
