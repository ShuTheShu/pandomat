// "Level neu beginnen" (ADR-043): this level starts again as if it was never opened – program,
// results, revealed hints, the step-by-step guide and the progress of the level. Asks once more.
import { useState } from 'react'
import { t } from '../../i18n'
import { resetLevel } from '../../state/hooks'
import { Icon } from '../icons'

interface Props {
  readonly levelId: string
  readonly title: string
  /** Called once the level is reset and saved. */
  readonly onReset: () => void
}

export function LevelReset({ levelId, title, onReset }: Props) {
  const [confirming, setConfirming] = useState(false)
  if (!confirming) {
    return (
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          setConfirming(true)
        }}
      >
        <Icon name="reset" />
        <span>{t('levelReset.button')}</span>
      </button>
    )
  }
  return (
    <div className="confirm-box" role="alert">
      <p>{t('levelReset.confirm', { title })}</p>
      <div className="level-actions">
        <button
          type="button"
          className="button danger"
          onClick={() => {
            setConfirming(false)
            void resetLevel(levelId).then(onReset)
          }}
        >
          {t('levelReset.yes')}
        </button>
        <button
          type="button"
          className="tool-button"
          onClick={() => {
            setConfirming(false)
          }}
        >
          {t('profiles.cancel')}
        </button>
      </div>
    </div>
  )
}
