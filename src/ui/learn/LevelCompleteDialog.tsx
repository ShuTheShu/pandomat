// "Geschafft!" as a dialog the moment a level is completed (tester feedback, ADR-045): the button to
// the next level was overlooked below the world. The dialog opens only when the level becomes
// completed during this visit, never when an already completed level is opened again. "Hier
// bleiben" closes it; the summary below the world keeps the same links.
import { useEffect, useId, useRef, useState } from 'react'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import { useLevelEntryHref, useLevelLibrary, useProgress, type LevelSessionStoreApi } from '../../state/hooks'
import { nextMainLevel } from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { statusOf } from '../../state/progress'
import { Icon } from '../icons'
import { TryAlone } from './TryAlone'

/** Time for the panda's last step before the dialog covers the world. */
const OPEN_DELAY_MS = 900

export function LevelCompleteDialog({
  level,
  builtIn,
  session,
  onRetry,
}: {
  readonly level: Level
  readonly builtIn: boolean
  readonly session: LevelSessionStoreApi
  /** "Nochmal allein versuchen" (ADR-048): the level with a new, empty session. */
  readonly onRetry: () => void
}) {
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const nextRef = useRef<HTMLAnchorElement>(null)
  const completed = useProgress((s) => statusOf(s, level.id, level.revision) === 'completed')
  const [completedAtStart] = useState(completed)
  const [open, setOpen] = useState(false)
  const nextId = builtIn ? nextMainLevel(level.id) : undefined
  const next = useLevelLibrary((s) => (nextId === undefined ? undefined : findLevel(s, nextId)?.level))
  const entryHref = useLevelEntryHref()

  useEffect(() => {
    // Only along the learning path: own levels have no next level, and their authors keep working.
    if (!builtIn || !completed || completedAtStart) return
    const timer = setTimeout(() => {
      setOpen(true)
    }, OPEN_DELAY_MS)
    return () => {
      clearTimeout(timer)
    }
  }, [builtIn, completed, completedAtStart])

  useEffect(() => {
    const dialog = ref.current
    if (dialog === null || typeof dialog.showModal !== 'function') return
    if (open && !dialog.open) {
      dialog.showModal()
      // React ignores autoFocus on links, and showModal() would focus the first control, which can
      // be "Nochmal allein versuchen": Enter would empty the solved program. Focus the way on.
      nextRef.current?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="complete-dialog"
      aria-labelledby={`${id}-title`}
      onClose={() => {
        setOpen(false)
      }}
    >
      {open && (
        <>
          <span className="celebration-icon" aria-hidden="true">
            <Icon name="check" />
          </span>
          <h2 id={`${id}-title`}>{t('learn.completeDialog.title')}</h2>
          <p>{t('learn.completeDialog.text', { title: level.metadata.title })}</p>
          <TryAlone level={level} session={session} onRetry={onRetry} />
          <div className="complete-dialog-actions">
            {next !== undefined ? (
              <a ref={nextRef} className="button primary big-button" href={entryHref(next)}>
                <Icon name="arrowRight" />
                <span>{t('learn.nextLevel', { title: next.metadata.title })}</span>
              </a>
            ) : (
              <a ref={nextRef} className="button primary big-button" href={formatRoute({ area: 'learn' })}>
                {t('learn.backToList')}
              </a>
            )}
            <button
              type="button"
              className="button"
              onClick={() => {
                setOpen(false)
              }}
            >
              {t('learn.completeDialog.stay')}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}
