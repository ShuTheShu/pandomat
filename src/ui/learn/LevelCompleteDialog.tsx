// "Geschafft!" as a dialog the moment a level is completed (tester feedback, ADR-045): the button to
// the next level was overlooked below the world. The dialog opens only when the level becomes
// completed during this visit, never when an already completed level is opened again. "Hier
// bleiben" closes it; the summary below the world keeps the same links. The way on along the main
// path is the one primary button; a bonus level branching off here and „Nochmal allein versuchen“
// follow as clearly optional offers (tester feedback, ADR-102).
import { useEffect, useId, useRef, useState } from 'react'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import { useLevelEntryHref, useLevelLibrary, useProgress, type LevelSessionStoreApi } from '../../state/hooks'
import { branchesOf, nextMainLevel } from '../../state/learn-path'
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
  const builtInLevels = useLevelLibrary((s) => s.builtIn)
  const progress = useProgress((s) => s)
  // Bonus levels that branch off here and are not solved yet (ADR-035): suggested, never required.
  const branches = (builtIn ? branchesOf(level.id) : [])
    .map((branchId) => builtInLevels.find((l) => l.id === branchId))
    .filter((l): l is Level => l !== undefined && statusOf(progress, l.id, l.revision) !== 'completed')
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
          <div className="complete-dialog-actions">
            {next !== undefined ? (
              <>
                {branches.length > 0 && (
                  <p className="complete-path-label">
                    <Icon name="arrowRight" /> {t('learn.completeDialog.mainPath')}
                  </p>
                )}
                <a ref={nextRef} className="button primary big-button" href={entryHref(next)}>
                  <Icon name="arrowRight" />
                  <span>{t('learn.nextLevel', { title: next.metadata.title })}</span>
                </a>
              </>
            ) : (
              <a ref={nextRef} className="button primary big-button" href={formatRoute({ area: 'learn' })}>
                {t('learn.backToList')}
              </a>
            )}
            {branches.length > 0 && (
              <section className="complete-branch" aria-labelledby={`${id}-branch`}>
                <h3 id={`${id}-branch`}>
                  <Icon name="puzzle" /> {t('learn.completeDialog.branchTitle')}
                </h3>
                <p>
                  {branches.length === 1
                    ? t('learn.completeDialog.branchText')
                    : t('learn.completeDialog.branchTextMany')}
                </p>
                {branches.map((b) => (
                  <a key={b.id} className="button" href={entryHref(b)}>
                    <Icon name="puzzle" />
                    <span>{t('learn.tryOptional', { title: b.metadata.title })}</span>
                  </a>
                ))}
              </section>
            )}
            <TryAlone level={level} session={session} onRetry={onRetry} />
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
