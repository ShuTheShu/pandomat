// Sandbox world editor (requirements §C): tools, panda rotation, undo/redo, grid, size, new world,
// canvas with zoom/pan, torus explanation, rejection messages and a full text alternative.
// Calm sandbox (PD-062): one picture palette, „Panda … drehen“, icon-only undo/redo, the garden
// commands always visible in one row and a screen-reader-only object list.
import { useState, type KeyboardEvent } from 'react'
import { formatDiagnostic, t, type MessageKey } from '../../i18n'
import { exportDocument, worldDocument } from '../../state/files'
import { useWorldEditor, type WorldEditorStoreApi } from '../../state/hooks'
import {
  currentWorld,
  redoAvailable,
  undoAvailable,
  WORLD_TOOLS,
  type WorldTool,
} from '../../state/world-editor'
import { SPRITE_URLS } from '../../render/sprite-urls'
import { Icon, type IconName } from '../icons'
import { FileImportButton } from '../files/FileImportButton'
import { SizeDialog, type SizeDialogMode } from './SizeDialog'
import { WorldDescription } from './WorldDescription'
import { WorldView } from './WorldView'
import '../styles/world-editor.css'

const TOOL_LABELS = {
  panda: 'worldEditor.tool.panda',
  rock: 'worldEditor.tool.rock',
  bonsai: 'worldEditor.tool.bonsai',
  blossom: 'worldEditor.tool.blossom',
  whiteBlossom: 'worldEditor.tool.whiteBlossom',
  erase: 'worldEditor.tool.erase',
  pan: 'worldEditor.tool.pan',
} as const satisfies Record<WorldTool, MessageKey>

const TOOL_IMAGES: Partial<Record<WorldTool, string>> = {
  panda: SPRITE_URLS['panda-south'],
  rock: SPRITE_URLS.rock,
  bonsai: SPRITE_URLS.bonsai,
  blossom: SPRITE_URLS.blossom,
  whiteBlossom: SPRITE_URLS['blossom-white'],
}

const TOOL_ICONS: Partial<Record<WorldTool, IconName>> = { erase: 'erase', pan: 'pan' }

function ToolIcon({ tool }: { readonly tool: WorldTool }) {
  const image = TOOL_IMAGES[tool]
  if (image !== undefined) return <img src={image} alt="" className="tool-image" />
  const icon = TOOL_ICONS[tool]
  return icon === undefined ? null : <Icon name={icon} />
}

function ActionButton(props: {
  readonly icon: IconName
  readonly label: MessageKey
  readonly onClick: () => void
  readonly disabled?: boolean
  readonly pressed?: boolean
  readonly iconOnly?: boolean
}) {
  return (
    <button
      type="button"
      className={`tool-button${props.iconOnly === true ? ' icon-only' : ''}`}
      onClick={props.onClick}
      title={t(props.label)}
      disabled={props.disabled}
      aria-pressed={props.pressed}
    >
      <Icon name={props.icon} />
      <span className={props.iconOnly === true ? 'visually-hidden' : undefined}>{t(props.label)}</span>
    </button>
  )
}

/** Editable world of the sandbox (requirements §C). */
export function WorldEditorPane({ store }: { readonly store: WorldEditorStoreApi }) {
  const world = useWorldEditor(store, currentWorld)
  const tool = useWorldEditor(store, (s) => s.tool)
  const gridVisible = useWorldEditor(store, (s) => s.gridVisible)
  const rejection = useWorldEditor(store, (s) => s.rejection)
  const cursor = useWorldEditor(store, (s) => s.cursor)
  const canUndo = useWorldEditor(store, undoAvailable)
  const canRedo = useWorldEditor(store, redoAvailable)
  const [dialog, setDialog] = useState<SizeDialogMode | undefined>(undefined)
  const actions = store.getState()

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return
    const key = e.key.toLowerCase()
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault()
      actions.undo()
    } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
      e.preventDefault()
      actions.redo()
    }
  }

  return (
    <section className="world-editor" aria-labelledby="world-editor-heading" onKeyDown={onKeyDown}>
      <h2 id="world-editor-heading">{t('worldEditor.heading')}</h2>
      <div className="world-toolbar">
        <fieldset className="tool-group tool-palette">
          <legend>{t('worldEditor.tools')}</legend>
          {WORLD_TOOLS.map((id) => (
            <label
              key={id}
              className={`tool-option palette-tile${tool === id ? ' selected' : ''}`}
              title={t(TOOL_LABELS[id])}
            >
              <input
                type="radio"
                name="world-tool"
                value={id}
                checked={tool === id}
                onChange={() => {
                  actions.selectTool(id)
                }}
              />
              <ToolIcon tool={id} />
              <span className="palette-caption">{t(TOOL_LABELS[id])}</span>
            </label>
          ))}
        </fieldset>
        <div className="world-toolbar-row">
          <div className="tool-group panda-turn" role="group" aria-label={t('worldEditor.pandaGroup')}>
            {/* On phones the turn buttons are icons only; the panda face tells them from undo/redo. */}
            <img src={SPRITE_URLS['panda-south']} alt="" className="panda-turn-face" />
            <ActionButton
              icon="rotateLeft"
              label="worldEditor.rotateLeft"
              onClick={() => {
                actions.rotate('left')
              }}
            />
            <ActionButton
              icon="rotateRight"
              label="worldEditor.rotateRight"
              onClick={() => {
                actions.rotate('right')
              }}
            />
          </div>
          <div className="tool-group quiet-group" role="group" aria-label={t('worldEditor.editGroup')}>
            <ActionButton
              icon="undo"
              label="worldEditor.undo"
              iconOnly
              onClick={() => {
                actions.undo()
              }}
              disabled={!canUndo}
            />
            <ActionButton
              icon="redo"
              label="worldEditor.redo"
              iconOnly
              onClick={() => {
                actions.redo()
              }}
              disabled={!canRedo}
            />
          </div>
          {/* Always visible, so a child sees that the garden can change its size (owner feedback on
              the UX round: a „Garten ⋯“ menu hid it). */}
          <div className="tool-group garden-group" role="group" aria-label={t('worldEditor.worldGroup')}>
            <ActionButton
              icon="grid"
              label="worldEditor.grid"
              onClick={() => {
                actions.toggleGrid()
              }}
              pressed={gridVisible}
            />
            <ActionButton
              icon="resize"
              label="worldEditor.resize"
              onClick={() => {
                setDialog('resize')
              }}
            />
            <ActionButton
              icon="newWorld"
              label="worldEditor.newWorld"
              onClick={() => {
                setDialog('new')
              }}
            />
            <ActionButton
              icon="download"
              label="worldEditor.exportWorld"
              onClick={() => {
                void exportDocument(worldDocument(world), t('worldEditor.exportFileTitle'))
              }}
            />
            <FileImportButton
              label={t('worldEditor.importWorld')}
              expected={['world']}
              onDocument={(doc) => {
                if (doc.kind === 'world') actions.replaceWorld(doc.document.world)
              }}
            />
          </div>
        </div>
      </div>
      <div className="world-editor-body">
        <WorldView
          world={world}
          gridVisible={gridVisible}
          cursor={cursor}
          label={t('worldEditor.viewLabel', { width: world.width, height: world.height })}
          onCursorChange={(cell) => {
            actions.setCursor(cell)
          }}
          editing={{
            panTool: tool === 'pan',
            apply: (cell, gesture) => {
              actions.applyTool(cell, gesture)
            },
          }}
        />
        <aside className="world-side">
          {rejection !== undefined && (
            <div className="rejection" role="alert">
              <p>
                <strong>{formatDiagnostic(rejection).title}</strong>
              </p>
              <p>{formatDiagnostic(rejection).detail}</p>
              <button
                type="button"
                className="icon-button"
                aria-label={t('worldEditor.dismiss')}
                title={t('worldEditor.dismiss')}
                onClick={() => {
                  actions.dismissRejection()
                }}
              >
                <Icon name="close" />
              </button>
            </div>
          )}
          <p className="torus-hint">{t('worldEditor.torusHint')}</p>
          {/* Read by screen readers only: a visible list was opened by accident (owner feedback). */}
          <div className="visually-hidden">
            <WorldDescription world={world} />
          </div>
        </aside>
      </div>
      <SizeDialog
        store={store}
        mode={dialog}
        onClose={() => {
          setDialog(undefined)
        }}
      />
    </section>
  )
}
