// Mouse wheel over the world or the state diagram scrolls the page; zooming needs Ctrl/⌘ (or a
// pinch, which browsers report as a wheel event with ctrlKey). A plain wheel shows a short hint
// instead of zooming (owner feedback on 1.0.0-rc.1, ADR-038).
import { useCallback, useEffect, useRef, useState } from 'react'
import { t } from '../i18n'

const HINT_MS = 1600

/** True when a wheel event asks for zoom: Ctrl/⌘ held or a trackpad pinch. */
export function isZoomWheel(e: Pick<WheelEvent, 'ctrlKey' | 'metaKey'>): boolean {
  return e.ctrlKey || e.metaKey
}

/** Visibility of the hint and a trigger that shows it for a moment. */
export function useWheelHint(): readonly [boolean, () => void] {
  const [visible, setVisible] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )
  const show = useCallback(() => {
    setVisible(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setVisible(false)
    }, HINT_MS)
  }, [])
  return [visible, show] as const
}

/** Purely visual: the zoom buttons next to it carry the accessible way to zoom. */
export function WheelHint({ visible }: { readonly visible: boolean }) {
  return (
    <p className={`wheel-hint${visible ? ' is-visible' : ''}`} aria-hidden="true">
      {t('ui.wheelHint')}
    </p>
  )
}
