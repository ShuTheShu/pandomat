// "Geschafft!" the moment a level is completed (tester feedback, ADR-045): the button to the next
// level was overlooked below the world. The dialog opens only when the level becomes completed
// during this visit, never when an already completed level is opened again. "Hier bleiben" closes
// it; the summary below the world keeps the same links. The way on along the main path is the one
// primary button; a bonus level branching off here and „Nochmal allein versuchen“ follow as clearly
// optional offers (tester feedback, ADR-102).
// PD-063: the dialog waits ~600 ms after the run's last animation (at once
// with reduced motion), opens non-modally beside the world (a bottom sheet on phones) so the panda
// stays visible at its goal, and shows the happy panda in the chosen outfit with a small leaf burst
// and the progress on the learning path.
// PD-078: the level that finishes a path (every main level of it completed) gets a clear ending
// instead of „Weiter mit …“: the celebration of the path, a note on the next path without a button
// into it, and one way on – „Zur Startseite“.
// PD-090: the last main level of a chapter with a recap shows „Das kannst du jetzt“ below the title.
import { useEffect, useId, useRef, useState } from 'react'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import {
  useLevelEntryHref,
  useLevelLibrary,
  useMotion,
  useProgress,
  type LevelSessionStoreApi,
  type SimulationStoreApi,
} from '../../state/hooks'
import {
  branchesOf,
  chapterRecapAt,
  levelsOfPath,
  nextMainLevel,
  pathEntry,
  pathOf,
  type ChapterRecap as Recap,
} from '../../state/learn-path'
import { findLevel } from '../../state/level-library'
import { formatRoute } from '../../state/navigation'
import { statusOf } from '../../state/progress'
import { actionAnimationMs, type Speed } from '../../state/simulation'
import { Icon } from '../icons'
import { usePandaSprite } from '../panda-sprite'
import { useMediaQuery } from '../useMediaQuery'
import { pathProgress, type PathProgress } from './suggestion'
import { ChapterRecap } from './ChapterRecap'
import { TryAlone } from './TryAlone'

/** Pause after the panda's last movement before the dialog appears. */
export const CELEBRATION_PAUSE_MS = 600

/**
 * Time until the dialog opens: the rest of the last step's animation plus a short pause, so the
 * child first sees the panda arrive. With reduced motion there is no animation to wait for.
 */
export function celebrationDelayMs(
  sim: {
    readonly run: { readonly snapshot: { readonly step: number } } | undefined
    readonly animation: { readonly step: number; readonly frames: readonly unknown[] } | undefined
    readonly speed: Speed
  },
  reducedMotion: boolean,
): number {
  if (reducedMotion) return 0
  const last = sim.animation
  // Only an animation of the final step can still be playing (steps without actions have none).
  const actions =
    sim.run !== undefined && last?.step === sim.run.snapshot.step ? Math.max(0, last.frames.length - 1) : 0
  return actions * actionAnimationMs(sim.speed) + CELEBRATION_PAUSE_MS
}

/** Eight bamboo leaves fly out of the panda (CSS only, directions in levels.css; none with reduced motion). */
const LEAVES = [1, 2, 3, 4, 5, 6, 7, 8] as const

export function LevelCompleteDialog({
  level,
  builtIn,
  session,
  simulation,
  onRetry,
}: {
  readonly level: Level
  readonly builtIn: boolean
  readonly session: LevelSessionStoreApi
  /** The run that completed the level: the dialog waits for its last animation. */
  readonly simulation: SimulationStoreApi
  /** "Nochmal allein versuchen" (ADR-048): the level with a new, empty session. */
  readonly onRetry: () => void
}) {
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const nextRef = useRef<HTMLAnchorElement>(null)
  const returnFocusRef = useRef<Element | null>(null)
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
  const paths = pathProgress(builtInLevels, progress)
  const path = builtIn ? pathOf(level.id) : undefined
  const here = paths.find((p) => p.path.id === path?.id)
  const done = here?.done ?? 0
  const total = here?.total ?? 0
  // This level finished its path: every main level of the path is completed now (PD-078).
  const pathFinished = here?.complete === true && pathEntry(level.id)?.optional !== true
  const recap = builtIn ? chapterRecapAt(level.id)?.recap : undefined
  const entryHref = useLevelEntryHref()
  const sprite = usePandaSprite()
  const reduceMotionSetting = useMotion((s) => s.reduceMotion)
  const reduceMotionSystem = useMediaQuery('(prefers-reduced-motion: reduce)')
  const reducedMotion = reduceMotionSetting || reduceMotionSystem
  const narrow = !useMediaQuery('(min-width: 1024px)')

  useEffect(() => {
    // Only along the learning path: own levels have no next level, and their authors keep working.
    if (!builtIn || !completed || completedAtStart) return
    const timer = setTimeout(
      () => {
        setOpen(true)
      },
      celebrationDelayMs(simulation.getState(), reducedMotion),
    )
    return () => {
      clearTimeout(timer)
    }
  }, [builtIn, completed, completedAtStart, simulation, reducedMotion])

  useEffect(() => {
    const dialog = ref.current
    if (dialog === null || typeof dialog.show !== 'function') return
    if (open && !dialog.open) {
      returnFocusRef.current = document.activeElement
      // Non-modal: the world with the panda at its goal stays visible and nothing is dimmed.
      dialog.show()
      // React ignores autoFocus on links, and show() would focus the first control, which can be
      // "Nochmal allein versuchen": Enter would empty the solved program. Focus the way on.
      nextRef.current?.focus()
      // On phones the panel is a bottom sheet: bring the world above it into view.
      if (narrow) document.querySelector('.level-stage .world-view')?.scrollIntoView({ block: 'start' })
    }
    if (!open && dialog.open) {
      dialog.close()
      const back = returnFocusRef.current
      if (back instanceof HTMLElement && back.isConnected) back.focus()
    }
  }, [open, narrow])

  return (
    <dialog
      ref={ref}
      className="complete-dialog is-panel"
      aria-labelledby={`${id}-title`}
      onClose={() => {
        setOpen(false)
      }}
      onKeyDown={(e) => {
        // A non-modal dialog does not close on Escape by itself.
        if (e.key === 'Escape') {
          e.stopPropagation()
          setOpen(false)
        }
      }}
    >
      {open && (
        <>
          <div className="celebration-hero" aria-hidden="true">
            {!reducedMotion && (
              <span className="leaf-burst">
                {LEAVES.map((leaf) => (
                  <span key={leaf} className="leaf" />
                ))}
              </span>
            )}
            <img className="celebration-panda" src={sprite('panda-south-happy')} alt="" />
          </div>
          {pathFinished ? (
            <PathFinished
              id={id}
              entry={here}
              recap={recap}
              next={paths[here.number]}
              levels={builtInLevels}
              homeRef={nextRef}
              onStay={() => {
                setOpen(false)
              }}
            />
          ) : (
            <>
              <div className="celebration-text">
                <h2 id={`${id}-title`}>{t('learn.completeDialog.title')}</h2>
                <p>{t('learn.completeDialog.text', { title: level.metadata.title })}</p>
              </div>
              {recap !== undefined && <ChapterRecap recap={recap} headingLevel={3} />}
              <div className="celebration-progress">
                <p>{t('learn.completeDialog.progress', { done, total, path: here?.number ?? '' })}</p>
                <span className="path-bar" aria-hidden="true">
                  <span
                    className="path-bar-fill"
                    style={{ width: `${String(total === 0 ? 0 : Math.round((done / total) * 100))}%` }}
                  />
                </span>
              </div>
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
                  <a
                    ref={nextRef}
                    className="button primary big-button"
                    href={formatRoute({ area: 'learn' })}
                  >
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
        </>
      )}
    </dialog>
  )
}

/**
 * The end of a path (PD-078): what was done, a note on the next path while it is new, the „Knobel“
 * levels that stay on the map, and „Zur Startseite“ – no way straight into the next path.
 */
function PathFinished({
  id,
  entry,
  recap,
  next,
  levels,
  homeRef,
  onStay,
}: {
  readonly id: string
  readonly entry: PathProgress
  /** „Das kannst du jetzt“ of the last chapter (PD-090). */
  readonly recap: Recap | undefined
  /** The path after this one, if any. */
  readonly next: PathProgress | undefined
  readonly levels: readonly Level[]
  readonly homeRef: React.RefObject<HTMLAnchorElement | null>
  readonly onStay: () => void
}) {
  const { path, number } = entry
  const main = levelsOfPath(path, true)
  const last = levels.find((l) => l.id === main.at(-1))
  // Every main level is done, so whatever is left open are „Knobel“ levels.
  const knobelOpen = entry.done < entry.total
  return (
    <>
      <div className="celebration-text">
        <p className="path-done-eyebrow">{t('learn.pathDone.eyebrow', { n: number, title: path.title })}</p>
        <h2 id={`${id}-title`}>{path.done.title}</h2>
        <p>{path.done.text}</p>
      </div>
      {recap !== undefined && <ChapterRecap recap={recap} headingLevel={3} />}
      <ul className="path-done-facts">
        <li>{t('learn.pathDone.chapters', { n: path.chapters.length })}</li>
        <li>{t('learn.pathDone.levels', { n: main.length })}</li>
        {last !== undefined && <li>{t('learn.pathDone.solved', { title: last.metadata.title })}</li>}
      </ul>
      <div className="complete-dialog-actions">
        {next !== undefined && !next.started && !next.complete && (
          <section className="path-done-next" aria-labelledby={`${id}-next`}>
            <Icon name="hint" />
            <div>
              <h3 id={`${id}-next`}>
                {t('learn.pathDone.nextTitle', { n: next.number, title: next.path.title })}
              </h3>
              <p>
                {next.path.intro} {t('learn.pathDone.nextWhere')}
              </p>
            </div>
          </section>
        )}
        {knobelOpen && <p className="path-done-knobel">{t('learn.pathDone.knobel', { n: number })}</p>}
        <a ref={homeRef} className="button primary big-button" href={formatRoute({ area: 'home' })}>
          {t('learn.pathDone.home')}
        </a>
        <button type="button" className="button" onClick={onStay}>
          {t('learn.completeDialog.stay')}
        </button>
      </div>
    </>
  )
}
