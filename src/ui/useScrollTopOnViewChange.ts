// Narrow layouts show one view per page: a new view starts at the top instead of keeping the
// scroll position of the previous, possibly much longer view (ADR-038). Otherwise controls could
// end up under the sticky view tabs.
import { useEffect } from 'react'

export function useScrollTopOnViewChange(view: string, enabled: boolean): void {
  useEffect(() => {
    if (enabled) document.documentElement.scrollTop = 0
  }, [view, enabled])
}
