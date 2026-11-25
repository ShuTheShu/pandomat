// "… importieren": file chooser + full import check (size before reading, then readDocument).
// Errors are shown as text next to the button; nothing is imported from a rejected file.
import { useId, useState, type ReactNode } from 'react'
import type { Diagnostic } from '../../core/diagnostics'
import { formatDiagnostic, t } from '../../i18n'
import { readImportFile, type AnyDocument, type DocumentKind, type ValidationMode } from '../../state/files'
import { Icon } from '../icons'

interface Props {
  readonly label: string
  readonly expected: readonly DocumentKind[]
  readonly mode?: ValidationMode
  readonly onDocument: (document: AnyDocument) => void
  readonly disabled?: boolean
  readonly className?: string
  readonly children?: ReactNode
}

export function FileImportButton({ label, expected, mode, onDocument, disabled = false, className }: Props) {
  const [errors, setErrors] = useState<readonly Diagnostic[]>([])
  const [fileName, setFileName] = useState('')
  const errorId = useId()
  const onFile = async (file: File) => {
    setFileName(file.name)
    const result = await readImportFile(file, expected, mode)
    if (!result.ok) {
      setErrors(result.diagnostics)
      return
    }
    setErrors([])
    onDocument(result.document)
  }
  return (
    <div className="file-import">
      <label className={`${className ?? 'tool-button'} file-button${disabled ? ' is-disabled' : ''}`}>
        <Icon name="upload" />
        <span>{label}</span>
        <input
          type="file"
          className="visually-hidden"
          accept=".json,application/json"
          disabled={disabled}
          aria-describedby={errors.length > 0 ? errorId : undefined}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file !== undefined) void onFile(file)
          }}
        />
      </label>
      {errors.length > 0 && (
        <div className="rejection" role="alert" id={errorId}>
          <p>
            <strong>{t('files.importFailed', { file: fileName })}</strong>
          </p>
          <ul>
            {errors.map((d, i) => (
              <li key={`${d.code}-${String(i)}`}>
                {formatDiagnostic(d).title}: {formatDiagnostic(d).detail}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="icon-button"
            aria-label={t('worldEditor.dismiss')}
            title={t('worldEditor.dismiss')}
            onClick={() => {
              setErrors([])
            }}
          >
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  )
}
