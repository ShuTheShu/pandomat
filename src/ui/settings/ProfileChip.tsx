// The active profile in the header (PD-014): who is learning right now, and a way to switch. Shown
// once a second profile exists, so a single learner sees nothing new.
import { t } from '../../i18n'
import { useProfiles } from '../../state/hooks'
import { formatRoute } from '../../state/navigation'
import { profileName } from './ProfilesSection'

export function ProfileChip() {
  const count = useProfiles((s) => s.profiles.length)
  const name = useProfiles((s) => {
    const index = s.profiles.findIndex((p) => p.id === s.activeId)
    const active = s.profiles[index]
    return active === undefined ? '' : profileName(active, index)
  })
  if (count < 2) return null
  return (
    <p className="profile-chip">
      {t('profiles.chip', { name })}{' '}
      <a href={formatRoute({ area: 'settings' })}>{t('profiles.chipSwitch')}</a>
    </p>
  )
}
