// „Mehr“ (⋯) next to „Level neu beginnen“. Quiet chrome (PD-059): whether a level is built
// in and the way to copy or edit it are adult concerns, so they wait behind one small button instead
// of filling the level header. A disclosure: Escape or a press outside closes it.
import { useCallback, useRef, useState } from 'react'
import { t } from '../../i18n'
import { levelLibrary, navigationStore } from '../../state/hooks'
import { formatRoute } from '../../state/navigation'
import { Icon } from '../icons'
import { useDismiss } from '../useDismiss'

interface Props {
  readonly levelId: string
  readonly builtIn: boolean
}

export function LevelMoreMenu({ levelId, builtIn }: Props) {
  const [open, setOpen] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpen(false)
  }, [])
  useDismiss(open, close, container, trigger)
  const panelId = `level-more-${levelId}`
  return (
    <div className="more-menu" ref={container}>
      <button
        ref={trigger}
        type="button"
        className="tool-button more-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('level.more')}
        title={t('level.more')}
        onClick={() => {
          setOpen((o) => !o)
        }}
      >
        <Icon name="more" />
      </button>
      <div id={panelId} className="more-panel" role="group" aria-label={t('level.more')} hidden={!open}>
        <p className="more-origin">
          <Icon name={builtIn ? 'lock' : 'pencil'} />
          <span>{builtIn ? t('level.builtIn') : t('level.custom')}</span>
        </p>
        <p className="more-hint">{builtIn ? t('level.builtInHint') : t('level.customHint')}</p>
        {builtIn ? (
          <button
            type="button"
            className="button"
            onClick={() => {
              const id = levelLibrary().getState().copyAsCustom(levelId)
              navigationStore().getState().navigate({ area: 'editLevel', levelId: id })
            }}
          >
            {t('level.copyAsCustom')}
          </button>
        ) : (
          <a className="button" href={formatRoute({ area: 'editLevel', levelId })}>
            {t('level.edit')}
          </a>
        )}
      </div>
    </div>
  )
}
