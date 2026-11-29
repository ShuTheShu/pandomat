// Profiles and "Lernpfad zurücksetzen" (PD-014, ADR-042). Profiles are no accounts: no password,
// everyone at this device can open every profile. Destructive actions ask once more inline.
import { useState } from 'react'
import { t, type MessageKey } from '../../i18n'
import { profiles, resetLearningPath, useProfiles } from '../../state/hooks'
import { PROFILE_NAME_MAX, type ProfileInfo, type ProfileProblem } from '../../state/profiles'
import { Icon } from '../icons'

/** Display name; the first profile and recovered profiles may have no name yet. */
export function profileName(p: ProfileInfo, index: number): string {
  if (p.name !== '') return p.name
  return index === 0 ? t('profiles.defaultName') : t('profiles.unnamed', { n: index + 1 })
}

const PROBLEMS = {
  limit: 'profiles.problem.limit',
  name: 'profiles.problem.name',
  active: 'profiles.problem.active',
  unsaved: 'profiles.problem.unsaved',
  blocked: 'profiles.problem.blocked',
  failed: 'profiles.problem.failed',
  deleted: 'profiles.problem.failed',
} as const satisfies Record<ProfileProblem, MessageKey>

function ProfileRow({ profile, index, active }: { profile: ProfileInfo; index: number; active: boolean }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(profile.name)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const name = profileName(profile, index)
  const p = () => profiles().getState()
  return (
    <li className={`profile-row${active ? ' is-active' : ''}`}>
      {editing ? (
        <form
          className="profile-rename"
          onSubmit={(e) => {
            e.preventDefault()
            p().rename(profile.id, draft)
            if (p().problem === undefined) setEditing(false)
          }}
        >
          <label className="field inline-field">
            <span className="visually-hidden">{t('profiles.nameFor', { name })}</span>
            <input
              value={draft}
              maxLength={PROFILE_NAME_MAX}
              onChange={(e) => {
                setDraft(e.target.value)
              }}
            />
          </label>
          <button type="submit" className="button">
            {t('profiles.save')}
          </button>
          <button
            type="button"
            className="tool-button"
            onClick={() => {
              setEditing(false)
            }}
          >
            {t('profiles.cancel')}
          </button>
        </form>
      ) : (
        <span className="profile-name">
          <Icon name="flag" /> {name}
          {active && <span className="badge start-badge">{t('profiles.active')}</span>}
        </span>
      )}
      {!editing && (
        <span className="level-actions">
          {!active && (
            <button
              type="button"
              className="button primary"
              onClick={() => {
                void p().switchTo(profile.id)
              }}
            >
              {t('profiles.switchTo', { name })}
            </button>
          )}
          <button
            type="button"
            className="tool-button"
            onClick={() => {
              setDraft(profile.name)
              setEditing(true)
            }}
          >
            {t('profiles.rename', { name })}
          </button>
          {!active && index > 0 && !confirmDelete && (
            <button
              type="button"
              className="tool-button danger"
              onClick={() => {
                setConfirmDelete(true)
              }}
            >
              <Icon name="trash" />
              <span>{t('profiles.delete', { name })}</span>
            </button>
          )}
        </span>
      )}
      {confirmDelete && (
        <div className="confirm-box" role="alert">
          <p>{t('profiles.deleteConfirm', { name })}</p>
          <div className="level-actions">
            <button
              type="button"
              className="button danger"
              onClick={() => {
                setConfirmDelete(false)
                void p().remove(profile.id)
              }}
            >
              {t('profiles.deleteYes', { name })}
            </button>
            <button
              type="button"
              className="tool-button"
              onClick={() => {
                setConfirmDelete(false)
              }}
            >
              {t('profiles.cancel')}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

export function ProfilesSection() {
  const list = useProfiles((s) => s.profiles)
  const activeId = useProfiles((s) => s.activeId)
  const problem = useProfiles((s) => s.problem)
  const [newName, setNewName] = useState('')
  return (
    <section className="editor-card" aria-labelledby="profiles-heading" id="profiles">
      <h2 id="profiles-heading">{t('profiles.heading')}</h2>
      <p>{t('profiles.intro')}</p>
      <ul className="profile-list">
        {list.map((profile, index) => (
          <ProfileRow key={profile.id} profile={profile} index={index} active={profile.id === activeId} />
        ))}
      </ul>
      <form
        className="level-actions"
        onSubmit={(e) => {
          e.preventDefault()
          if (profiles().getState().create(newName) !== undefined) setNewName('')
        }}
      >
        <label className="field inline-field">
          <span>{t('profiles.newName')}</span>
          <input
            value={newName}
            maxLength={PROFILE_NAME_MAX}
            onChange={(e) => {
              setNewName(e.target.value)
            }}
          />
        </label>
        <button type="submit" className="button">
          <Icon name="plus" /> {t('profiles.create')}
        </button>
      </form>
      {problem !== undefined && (
        <p className="notice" role="alert">
          {t(PROBLEMS[problem])}
        </p>
      )}
      <p className="muted">{t('profiles.privacy')}</p>
    </section>
  )
}

/** "Lernpfad zurücksetzen" for the active profile, with a second confirmation. */
export function ResetSection({ activeName }: { readonly activeName: string }) {
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(false)
  return (
    <section className="editor-card" aria-labelledby="reset-heading">
      <h2 id="reset-heading">{t('reset.heading')}</h2>
      <p>{t('reset.intro', { name: activeName })}</p>
      <ul>
        <li>{t('reset.removes')}</li>
        <li>{t('reset.keeps')}</li>
      </ul>
      {done && (
        <p className="notice" role="status">
          {t('reset.done')}
        </p>
      )}
      {confirming ? (
        <div className="confirm-box" role="alert">
          <p>{t('reset.confirm', { name: activeName })}</p>
          <div className="level-actions">
            <button
              type="button"
              className="button danger"
              onClick={() => {
                setConfirming(false)
                void resetLearningPath().then(() => {
                  setDone(true)
                })
              }}
            >
              {t('reset.yes')}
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
      ) : (
        <button
          type="button"
          className="button"
          onClick={() => {
            setDone(false)
            setConfirming(true)
          }}
        >
          <Icon name="reset" /> {t('reset.button')}
        </button>
      )}
    </section>
  )
}
