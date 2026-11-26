// "Nochmal allein versuchen" (owner feedback 26.11.2026, ADR-048): whoever solved a level with much
// help – the demo, "Schritt für Schritt" or "Ich komme gar nicht weiter" more than once, or every tip
// – is encouraged to solve it again alone. The level stays completed; the program starts empty.
// It is an offer, never a must: the way to the next level stays first and primary (ADR-102).
import { neededMuchHelp } from '../../core/help'
import type { Level } from '../../core/types'
import { t } from '../../i18n'
import { retryLevelAlone, useLevelSession, type LevelSessionStoreApi } from '../../state/hooks'
import { Icon } from '../icons'

export function TryAlone({
  level,
  session,
  onRetry,
}: {
  readonly level: Level
  readonly session: LevelSessionStoreApi
  /** Shows the level with its new, empty session. */
  readonly onRetry: () => void
}) {
  const much = useLevelSession(session, (s) =>
    neededMuchHelp({ strong: s.strongHelp, hintsShown: s.hintsShown, hints: level.hints?.length ?? 0 }),
  )
  if (!much) return null
  // Clearly optional (tester feedback, ADR-102): a „Freiwillig“ label, a quiet button, and it stands
  // below the way on, which stays the primary button.
  return (
    <div className="try-alone">
      <p className="try-alone-label">
        <Icon name="flag" /> {t('learn.tryAlone.optional')}
      </p>
      <p>{t('learn.tryAlone.text')}</p>
      <p className="muted">{t('learn.tryAlone.note')}</p>
      <button
        type="button"
        className="tool-button"
        onClick={() => {
          void retryLevelAlone(level.id).then(onRetry)
        }}
      >
        {t('learn.tryAlone.button')}
      </button>
    </div>
  )
}
