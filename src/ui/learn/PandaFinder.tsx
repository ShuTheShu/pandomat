// „Zu meinem Panda“ (PD-058): the path map is very long. When it opens it scrolls to the
// station where the panda waits, and a floating button brings the learner back there. With reduced
// motion (system or „Bewegung reduzieren“) it jumps instead of gliding.
import { useEffect, useState } from 'react'
import { t } from '../../i18n'
import { useMotion, useProgress } from '../../state/hooks'
import { Icon } from '../icons'
import { usePandaSprite } from '../panda-sprite'
import { useMediaQuery } from '../useMediaQuery'
import { hasStarted } from './suggestion'

const STATION = '.path-map .station.is-suggested'

function findStation(): HTMLElement | null {
  return document.querySelector<HTMLElement>(STATION)
}

function scrollToStation(el: HTMLElement, smooth: boolean): void {
  // jsdom has no scrollIntoView.
  if (typeof el.scrollIntoView !== 'function') return
  el.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' })
}

function fullyVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  return rect.top >= 0 && rect.bottom <= window.innerHeight
}

export function PandaFinder({ suggested }: { readonly suggested: string | undefined }) {
  const pandaSprite = usePandaSprite()
  const reduceMotion = useMotion((s) => s.reduceMotion)
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const smooth = !reduceMotion && !systemReduced
  const started = useProgress(hasStarted)
  // Where the station is while out of sight: the arrow on the button points there.
  const [away, setAway] = useState<'above' | 'below' | undefined>(undefined)

  // Once on opening: a returning learner sees the panda's station, not chapter 1. The frame waits
  // for the app, which puts every new page at the top first.
  useEffect(() => {
    if (!started) return
    const frame = requestAnimationFrame(() => {
      const el = findStation()
      if (el !== null && !fullyVisible(el)) scrollToStation(el, smooth)
    })
    return () => {
      cancelAnimationFrame(frame)
    }
    // Only when the page opens, not after every change of progress or motion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The button only shows while the panda's station is out of sight.
  useEffect(() => {
    const el = findStation()
    if (el === null || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry === undefined) return
      setAway(entry.isIntersecting ? undefined : entry.boundingClientRect.top < 0 ? 'above' : 'below')
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
    }
  }, [suggested])

  if (suggested === undefined) return null
  return (
    <button
      type="button"
      className={`panda-finder${away === undefined ? ' is-hidden' : ''}`}
      onClick={() => {
        const el = findStation()
        if (el === null) return
        scrollToStation(el, smooth)
        el.querySelector<HTMLElement>('a')?.focus({ preventScroll: true })
      }}
    >
      <img src={pandaSprite('panda-south-happy')} alt="" width="40" height="40" />
      {t('learn.findPanda')}
      <Icon name={away === 'above' ? 'arrowUp' : 'arrowDown'} />
    </button>
  )
}
