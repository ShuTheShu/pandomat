// „Das kannst du jetzt“ (PD-090): what a chapter taught, in two sentences and a small example. It
// stands in the completion dialog of the chapter's last main level and, once the chapter is done,
// under the chapter in the Lernbuch.
import { useId } from 'react'
import { t } from '../../i18n'
import type { ChapterRecap as Recap } from '../../state/learn-path'
import { Icon } from '../icons'
import '../styles/chapter-recap.css'

export function ChapterRecap({
  recap,
  headingLevel,
}: {
  readonly recap: Recap
  /** h3 in the completion dialog, h4 under a chapter of the Lernbuch. */
  readonly headingLevel: 3 | 4
}) {
  const id = useId()
  const Heading = headingLevel === 3 ? 'h3' : 'h4'
  return (
    <section className="chapter-recap" aria-labelledby={id}>
      <Heading id={id}>
        <Icon name="check" /> {t('learn.recap.heading')}
      </Heading>
      <p>{recap.text}</p>
      <p className="chapter-recap-example">
        <strong>{t('learn.recap.example')}</strong> {recap.example}
      </p>
    </section>
  )
}
