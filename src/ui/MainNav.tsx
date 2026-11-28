// Main navigation. Quiet chrome (PD-059): on phones the links hide behind a „Menü“ button,
// so the level view starts higher on the screen; on wide screens they stay in one row.
import { useCallback, useRef, useState } from 'react'
import { t, type MessageKey } from '../i18n'
import { formatRoute, type Route } from '../state/navigation'
import { Icon } from './icons'
import { useDismiss } from './useDismiss'

export interface NavItem<A extends string> {
  readonly area: A
  readonly route: Route
  readonly label: MessageKey
}

interface Props<A extends string> {
  readonly items: readonly NavItem<A>[]
  readonly current: A
  /** Changes with every page; the open menu closes when the page changes. */
  readonly pageKey: string
}

export function MainNav<A extends string>({ items, current, pageKey }: Props<A>) {
  // The page on which the menu was opened: a new page closes it without an effect.
  const [openOn, setOpenOn] = useState<string | undefined>(undefined)
  const open = openOn === pageKey
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpenOn(undefined)
  }, [])
  useDismiss(open, close, container, trigger)
  return (
    <div className="main-nav-wrap" ref={container}>
      <button
        ref={trigger}
        type="button"
        className="tool-button nav-toggle"
        aria-expanded={open}
        aria-controls="main-nav-list"
        onClick={() => {
          setOpenOn(open ? undefined : pageKey)
        }}
      >
        <Icon name={open ? 'close' : 'menu'} />
        <span>{t('app.menu')}</span>
      </button>
      <nav aria-label={t('app.mainNavigation')} className={open ? 'is-open' : undefined}>
        <ul className="main-nav" id="main-nav-list">
          {items.map((item) => (
            <li key={item.area}>
              <a
                href={formatRoute(item.route)}
                aria-current={item.area === current ? 'page' : undefined}
                onClick={close}
              >
                {t(item.label)}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
