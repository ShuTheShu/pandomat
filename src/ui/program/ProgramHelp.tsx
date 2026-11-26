// "So baust du ein Programm": what states and rules are, why and when to add them, and the steps
// in table and graph (owner feedback on 1.0.0-rc.1, ADR-038). Opens by itself while the program
// has no rule yet; afterwards it stays folded until the learner opens it.
import { useId, useState } from 'react'
import { t } from '../../i18n'
import { Icon } from '../icons'

interface Props {
  /** Show the steps for the graph instead of the table. */
  readonly view: 'table' | 'graph'
  /** Open at first (no rule yet). Only the initial value counts, so the help never jumps shut. */
  readonly openAtStart: boolean
}

export function ProgramHelp({ view, openAtStart }: Props) {
  const [initiallyOpen] = useState(openAtStart)
  const id = useId()
  const steps =
    view === 'table'
      ? ([
          'help.stepSensors',
          'help.stepAddRule',
          'help.stepConditions',
          'help.stepAction',
          'help.stepTarget',
          'help.stepTest',
        ] as const)
      : (['help.graphStepSelect', 'help.graphStepConnect', 'help.graphStepEdit', 'help.stepTest'] as const)
  return (
    <details className="program-help" open={initiallyOpen}>
      <summary>
        <Icon name="help" />
        <span>{t('help.summary')}</span>
      </summary>
      <div className="program-help-body">
        <p>{t('help.intro')}</p>
        <div className="help-cards">
          <section className="help-card" aria-labelledby={`${id}-state`}>
            <h3 id={`${id}-state`}>{t('help.stateHeading')}</h3>
            <p>{t('help.stateWhat')}</p>
            <p>
              <strong>{t('help.whenNewState')}</strong> {t('help.stateWhy')}
            </p>
            <p className="muted">{t('help.stateHow')}</p>
          </section>
          <section className="help-card" aria-labelledby={`${id}-rule`}>
            <h3 id={`${id}-rule`}>{t('help.ruleHeading')}</h3>
            <p>{t('help.ruleWhat')}</p>
            {/* An example rule read as a sentence: Wenn … dann … weiter mit … */}
            <p className="rule-sentence">
              <span className="rule-part is-if">
                <span className="rule-word">{t('help.if')}</span> {t('help.exampleCondition')}
              </span>
              <span className="rule-part is-then">
                <span className="rule-word">{t('help.then')}</span> {t('help.exampleAction')}
              </span>
              <span className="rule-part is-next">
                <span className="rule-word">{t('help.next')}</span> {t('help.exampleTarget')}
              </span>
            </p>
            <p>
              <strong>{t('help.whenNewRule')}</strong> {t('help.ruleWhy')}
            </p>
          </section>
        </div>
        <h3 className="help-steps-heading">{t(view === 'table' ? 'help.stepsTable' : 'help.stepsGraph')}</h3>
        <ol className="help-steps">
          {steps.map((key) => (
            <li key={key}>{t(key)}</li>
          ))}
        </ol>
        <p className="muted">{t('help.glossaryLink')}</p>
      </div>
    </details>
  )
}
