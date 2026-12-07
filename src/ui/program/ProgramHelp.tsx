// "So baust du ein Programm": what states and rules are, why and when to add them, and the steps
// in table and graph (owner feedback on 1.0.0-rc.1, ADR-038). Opens by itself only the first time,
// while the program has no rule yet; afterwards it starts folded (ADR-044). An X closes it. In
// levels the same text is the answer to "Wie baue ich ein Programm?" in "Hilfe" (ADR-048).
import { useEffect, useId, useState, type ReactNode } from 'react'
import type { AcceptorContext } from '../../core/acceptor'
import type { AcceptorTrap, Nondeterminism } from '../../core/types'
import { t, type MessageKey } from '../../i18n'
import { markProgramHelpSeen, programHelpSeen, type ProgramHelpKind } from '../../state/program-help'
import { Icon } from '../icons'

interface Props {
  /** Show the steps for the graph instead of the table. */
  readonly view: 'table' | 'graph'
  /** Open at first (no rule yet). Only the initial value counts, so the help never jumps shut. */
  readonly openAtStart: boolean
}

/** The folding frame of both helps: summary to open and close, an X while open. */
function HelpFrame(props: {
  readonly kind: ProgramHelpKind
  readonly openAtStart: boolean
  readonly summary: string
  readonly children: ReactNode
}) {
  const { kind } = props
  // Only the initial value counts, so the help never jumps shut while the learner reads it.
  const [open, setOpen] = useState(() => props.openAtStart && !programHelpSeen(kind))
  useEffect(() => {
    if (open) markProgramHelpSeen(kind)
  }, [open, kind])
  return (
    <details
      className="program-help"
      open={open}
      onToggle={(e) => {
        setOpen(e.currentTarget.open)
      }}
    >
      <summary>
        <Icon name="help" />
        <span>{props.summary}</span>
      </summary>
      <button
        type="button"
        className="mini-button program-help-close"
        aria-label={t('help.close')}
        title={t('help.close')}
        onClick={() => {
          setOpen(false)
        }}
      >
        <Icon name="close" />
      </button>
      <div className="program-help-body">{props.children}</div>
    </details>
  )
}

export function ProgramHelp({ view, openAtStart }: Props) {
  return (
    <HelpFrame kind="program" openAtStart={openAtStart} summary={t('help.summary')}>
      <ProgramHelpBody view={view} />
    </HelpFrame>
  )
}

/** The text of "So baust du ein Programm", without the folding frame. */
export function ProgramHelpBody({ view }: { readonly view: 'table' | 'graph' }) {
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
    <>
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
    </>
  )
}

/** What „Das gilt in dieser Aufgabe“ explains: the level rule, or several runs (PD-079). */
export type AcceptorRuleHelp = AcceptorTrap | Nondeterminism

export const ruleHelpOf = (context: AcceptorContext): AcceptorRuleHelp =>
  context.nondeterminism ?? context.trap

const TRAP_HELP = {
  required: 'acceptorHelp.trap.required',
  optional: 'acceptorHelp.trap.optional',
  nextStates: 'acceptorHelp.trap.nextStates',
  jumps: 'acceptorHelp.trap.jumps',
} as const satisfies Record<AcceptorRuleHelp, MessageKey>

/** "So baust du einen Akzeptor" (PD-012): what the acceptor does and what the level rule says (PD-076). */
export function AcceptorHelp({ view, trap, openAtStart }: Props & { readonly trap: AcceptorRuleHelp }) {
  return (
    <HelpFrame kind="acceptor" openAtStart={openAtStart} summary={t('acceptorHelp.summary')}>
      <AcceptorHelpBody view={view} trap={trap} />
    </HelpFrame>
  )
}

/** The text of "So baust du einen Akzeptor", without the folding frame. */
export function AcceptorHelpBody({
  view,
  trap,
}: {
  readonly view: 'table' | 'graph'
  readonly trap: AcceptorRuleHelp
}) {
  const id = useId()
  const steps =
    view === 'table'
      ? ([
          'acceptorHelp.stepState',
          'acceptorHelp.stepCells',
          'acceptorHelp.stepEnd',
          'acceptorHelp.stepTest',
        ] as const)
      : (['acceptorHelp.graphStepConnect', 'acceptorHelp.graphStepEdit', 'acceptorHelp.stepTest'] as const)
  return (
    <>
      <p>{t('acceptorHelp.intro')}</p>
      <div className="help-cards">
        <section className="help-card" aria-labelledby={`${id}-read`}>
          <h3 id={`${id}-read`}>{t('acceptorHelp.readHeading')}</h3>
          <p>{t('acceptorHelp.readWhat')}</p>
        </section>
        <section className="help-card" aria-labelledby={`${id}-rule`}>
          <h3 id={`${id}-rule`}>{t('acceptorHelp.ruleHeading')}</h3>
          <p>{t(TRAP_HELP[trap])}</p>
        </section>
      </div>
      <h3 className="help-steps-heading">{t(view === 'table' ? 'help.stepsTable' : 'help.stepsGraph')}</h3>
      <ol className="help-steps">
        {steps.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ol>
      <p className="muted">{t('help.glossaryLink')}</p>
    </>
  )
}
