// Resize / new world dialog with a preview of every effect (game-semantics §8).
import { useEffect, useId, useRef, useState } from 'react'
import { LIMITS } from '../../core/limits'
import { formatDiagnostic, t, tPlural } from '../../i18n'
import type { WorldEditorStoreApi } from '../../state/hooks'
import { currentWorld, previewResize } from '../../state/world-editor'

export type SizeDialogMode = 'resize' | 'new'

interface Props {
  readonly store: WorldEditorStoreApi
  readonly mode: SizeDialogMode | undefined
  readonly onClose: () => void
}

export function SizeDialog({ store, mode, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [width, setWidth] = useState(8)
  const [height, setHeight] = useState(8)
  const titleId = useId()
  const previewId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog === null) return
    if (mode !== undefined && !dialog.open) {
      const world = currentWorld(store.getState())
      setWidth(world.width)
      setHeight(world.height)
      dialog.showModal()
    } else if (mode === undefined && dialog.open) {
      dialog.close()
    }
  }, [mode, store])

  const preview = mode === undefined ? undefined : previewResize(store.getState(), width, height)
  const invalid = preview !== undefined && 'code' in preview
  // An empty field is not a size yet: the help line says what is allowed, without "NaN × 5".
  const incomplete = Number.isNaN(width) || Number.isNaN(height)

  const apply = () => {
    if (invalid || mode === undefined) return
    if (mode === 'resize') store.getState().resize(width, height)
    else store.getState().newWorld(width, height)
    onClose()
  }

  const number = (value: string) => (value === '' ? Number.NaN : Number(value))

  return (
    <dialog ref={dialogRef} className="size-dialog" aria-labelledby={titleId} onClose={onClose}>
      <form
        method="dialog"
        onSubmit={(e) => {
          e.preventDefault()
          apply()
        }}
      >
        <h3 id={titleId}>
          {mode === 'new' ? t('worldEditor.dialog.newTitle') : t('worldEditor.dialog.resizeTitle')}
        </h3>
        <div className="size-fields">
          <label>
            {t('worldEditor.dialog.width')}
            <input
              type="number"
              min={LIMITS.worldMinSize}
              max={LIMITS.worldMaxSize}
              required
              value={Number.isNaN(width) ? '' : width}
              aria-describedby={previewId}
              onChange={(e) => {
                setWidth(number(e.target.value))
              }}
            />
          </label>
          <label>
            {t('worldEditor.dialog.height')}
            <input
              type="number"
              min={LIMITS.worldMinSize}
              max={LIMITS.worldMaxSize}
              required
              value={Number.isNaN(height) ? '' : height}
              aria-describedby={previewId}
              onChange={(e) => {
                setHeight(number(e.target.value))
              }}
            />
          </label>
        </div>
        <div id={previewId} className="size-preview" aria-live="polite">
          <p>{t('worldEditor.dialog.sizeHelp', { min: LIMITS.worldMinSize, max: LIMITS.worldMaxSize })}</p>
          {preview !== undefined && 'code' in preview && !incomplete && (
            <p className="error-text">{formatDiagnostic(preview).detail}</p>
          )}
          {mode === 'new' && <p>{t('worldEditor.dialog.newWarning')}</p>}
          {mode === 'resize' && preview !== undefined && 'removed' in preview && (
            <>
              <p>{tPlural('worldEditor.dialog.removed', preview.removed.length)}</p>
              {preview.pandaMovedTo !== undefined && (
                <p>
                  {t('worldEditor.dialog.pandaMoved', {
                    x: preview.pandaMovedTo.x,
                    y: preview.pandaMovedTo.y,
                  })}
                </p>
              )}
            </>
          )}
        </div>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>
            {t('worldEditor.dialog.cancel')}
          </button>
          <button type="submit" className="button primary" disabled={invalid}>
            {t('worldEditor.dialog.apply')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
