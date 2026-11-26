// The end of the demo below the world (tester feedback, ADR-102): the learner watched the panda's
// test run there, so „Jetzt selbst probieren“ appears there too instead of at the top of the page.
// It says that the learner now builds the same program alone (PD-035).
import { useEffect, useRef } from 'react'
import { t } from '../../i18n'
import { demo, navigationStore, useDemo } from '../../state/hooks'
import { Icon } from '../icons'

export function DemoDone({ levelId, wide }: { readonly levelId: string; readonly wide: boolean }) {
  const finished = useDemo((s) => s.levelId === levelId && s.finished)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = button.current
    if (!finished || el === null) return
    // Into view and focused once: the demo ended without the learner doing anything.
    el.scrollIntoView({ block: 'center' })
    el.focus({ preventScroll: true })
  }, [finished])
  if (!finished) return null
  return (
    <section className="demo-done" aria-labelledby="demo-done-heading">
      <h2 id="demo-done-heading" className="guide-done">
        <Icon name="check" /> {t('demo.done')}
      </h2>
      <button
        ref={button}
        type="button"
        className="button primary big-button"
        onClick={() => {
          demo().getState().stop()
          // Phones: the program is built in the table.
          if (!wide) navigationStore().getState().navigate({ area: 'level', levelId, view: 'table' })
        }}
      >
        <Icon name="arrowRight" />
        <span>{t('demo.yourTurn')}</span>
      </button>
    </section>
  )
}
