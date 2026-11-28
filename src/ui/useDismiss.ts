import { useEffect, type RefObject } from 'react'

/**
 * Closes an open popup (menu, disclosure panel) on Escape or on a pointer press outside `container`.
 * Escape gives the focus back to `trigger`, so keyboard users stay where they were.
 */
export function useDismiss(
  open: boolean,
  close: () => void,
  container: RefObject<HTMLElement | null>,
  trigger: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      close()
      trigger.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && container.current?.contains(target) === true) return
      close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, close, container, trigger])
}
