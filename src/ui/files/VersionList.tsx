// "Frühere Version wiederherstellen" (security-and-recovery.md): the last five stored versions of a
// project or custom level, newest first.
import { useEffect, useId, useState } from 'react'
import type { Level } from '../../core/types'
import { formatDateTime, t } from '../../i18n'
import {
  canKeepVersions,
  loadVersions,
  type ProjectDocument,
  type StoredVersion,
  type VersionedKind,
} from '../../state/files'

interface Props {
  readonly kind: VersionedKind
  readonly id: string
  readonly onRestore: (document: ProjectDocument | Level) => void
}

export function VersionList({ kind, id, onRestore }: Props) {
  const [versions, setVersions] = useState<readonly StoredVersion[] | undefined>(undefined)
  const headingId = useId()
  useEffect(() => {
    let cancelled = false
    void loadVersions(kind, id).then((list) => {
      if (!cancelled && list !== undefined) setVersions(list)
    })
    return () => {
      cancelled = true
    }
  }, [kind, id])
  return (
    <section className="version-list" aria-labelledby={headingId}>
      <h4 id={headingId}>{t('versions.heading')}</h4>
      {versions === undefined ? (
        <p className="muted">{!canKeepVersions() ? t('versions.unavailable') : t('versions.loading')}</p>
      ) : versions.length === 0 ? (
        <p className="muted">{t('versions.none')}</p>
      ) : (
        <ul>
          {versions.map((v) => (
            <li key={v.id ?? v.savedAt}>
              <span>{formatDateTime(v.savedAt)}</span>
              <button
                type="button"
                className="tool-button"
                onClick={() => {
                  if (window.confirm(t('versions.confirm', { time: formatDateTime(v.savedAt) })))
                    onRestore(v.document)
                }}
              >
                {t('versions.restore', { time: formatDateTime(v.savedAt) })}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
