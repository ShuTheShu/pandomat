// Guided introduction (PD-009, ADR-035): first rule -> run and single step.
import { t, type MessageKey } from '../../i18n'
import {
  onboarding,
  useProgramEditor,
  useSimulation,
  type ProgramEditorStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import { completedSteps, ONBOARDING_STEPS, type OnboardingStep } from '../../state/onboarding'
import { currentAutomaton } from '../../state/program-editor'

const STEP_TEXT = {
  rule: 'onboarding.rule',
  run: 'onboarding.run',
} as const satisfies Record<OnboardingStep, MessageKey>

export function OnboardingGuide({
  program,
  simulation,
}: {
  readonly program: ProgramEditorStoreApi
  readonly simulation: SimulationStoreApi
}) {
  const automaton = useProgramEditor(program, currentAutomaton)
  const stepsExecuted = useSimulation(simulation, (s) => s.run?.history.length ?? 0)
  const done = completedSteps({ automaton, stepsExecuted })
  const allDone = ONBOARDING_STEPS.every((step) => done[step])
  return (
    <section className="onboarding" aria-labelledby="onboarding-heading">
      <h2 id="onboarding-heading">{t('onboarding.heading')}</h2>
      <ol>
        {ONBOARDING_STEPS.map((step) => (
          <li key={step} className={done[step] ? 'is-done' : ''}>
            <span className="onboarding-state">
              {done[step] ? t('onboarding.done') : t('onboarding.open')}
            </span>{' '}
            {t(STEP_TEXT[step])}
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={allDone ? 'button primary' : 'button'}
        onClick={() => {
          onboarding().getState().finish()
        }}
      >
        {allDone ? t('onboarding.finish') : t('onboarding.skip')}
      </button>
    </section>
  )
}
