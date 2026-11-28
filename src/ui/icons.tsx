// Own line icons (24×24, currentColor). Always decorative: the button carries the accessible name.
import type { ReactNode } from 'react'
import type { ActionId } from '../core/types'

export type IconName =
  | 'erase'
  | 'pan'
  | 'rotateLeft'
  | 'rotateRight'
  | 'undo'
  | 'redo'
  | 'grid'
  | 'resize'
  | 'newWorld'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomFit'
  | 'close'
  | 'arrowUp'
  | 'arrowDown'
  | 'play'
  | 'pause'
  | 'stepForward'
  | 'stepBack'
  | 'stop'
  | 'reset'
  | 'plus'
  | 'trash'
  | 'upload'
  | 'download'
  | 'open'
  | 'history'
  | 'hint'
  | 'check'
  | 'cross'
  | 'pick'
  | 'place'
  | 'flag'
  | 'puzzle'
  | 'book'
  | 'split'
  | 'help'
  | 'arrange'
  | 'lock'
  | 'arrowRight'
  | 'arrowLeft'
  | 'pointer'
  | 'word'
  | 'magnifier'
  | 'wrench'
  | 'pencil'
  | 'scales'
  | 'more'
  | 'menu'
  | 'cloudCheck'
  | 'cloudSync'
  | 'cloudOff'

const PATHS: Readonly<Record<IconName, ReactNode>> = {
  erase: <path d="M4 15l8-8 7 7-6 6H8zM9 20h11M7.5 11.5l7 7" />,
  pan: (
    <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
  ),
  rotateLeft: <path d="M4 4v5h5M4.7 9A8 8 0 1 1 6.3 17.7M12 9v3l2 2" />,
  rotateRight: <path d="M20 4v5h-5M19.3 9A8 8 0 1 0 17.7 17.7M12 9v3l-2 2" />,
  undo: <path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10" transform="translate(0 -3)" />,
  redo: <path d="M15 7l5 5-5 5M20 12H9a5 5 0 000 10" transform="translate(0 -3)" />,
  grid: <path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16" />,
  resize: <path d="M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7" />,
  newWorld: <path d="M5 3h9l5 5v13H5zM14 3v5h5M12 11v7M8.5 14.5h7" />,
  zoomIn: <path d="M10.5 4a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6" />,
  zoomOut: <path d="M10.5 4a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.5 15.5L21 21M7.5 10.5h6" />,
  zoomFit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M8 8h8v8H8z" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  arrowDown: <path d="M12 5v14M6 13l6 6 6-6" />,
  play: <path d="M7 4l13 8-13 8z" />,
  pause: <path d="M7 4h3v16H7zM14 4h3v16h-3z" />,
  stepForward: <path d="M5 5l10 7-10 7zM18 5v14" />,
  stepBack: <path d="M19 5L9 12l10 7zM6 5v14" />,
  stop: <path d="M6 6h12v12H6z" />,
  reset: <path d="M4 4v6h6M4.6 10A8 8 0 1 1 6 16.9" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 15v5h16v-5" />,
  download: <path d="M12 4v12M7 11l5 5 5-5M4 15v5h16v-5" />,
  open: <path d="M3 6h7l2 2h9v11H3zM3 10h18" />,
  history: <path d="M4 4v5h5M4.6 9A8 8 0 1 1 4 12M12 8v4l3 2" />,
  hint: <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" />,
  check: <path d="M4 12.5l5 5L20 6.5" />,
  cross: <path d="M6 6l12 12M18 6L6 18" />,
  pick: <path d="M12 13V3M8 7l4-4 4 4M12 15.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM7 18h2.5M14.5 18H17" />,
  place: <path d="M12 3v10M8 9l4 4 4-4M12 15.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM7 18h2.5M14.5 18H17" />,
  flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  puzzle: <path d="M4 8h4a2 2 0 114 0h4v4a2 2 0 110 4v4h-4a2 2 0 10-4 0H4v-4a2 2 0 100-4z" />,
  split: <path d="M4 12h5M15 6h5M15 18h5M9 12l6-6M9 12l6 6M6 9.5L8.5 12 6 14.5" />,
  arrange: <path d="M3 5h6v4H3zM15 3h6v4h-6zM15 11h6v4h-6zM15 19h6v2h-6M9 7h3v13h3M12 13h3M12 5h3" />,
  help: <path d="M12 3a9 9 0 110 18 9 9 0 010-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17h.01" />,
  book: <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 21V5M8 7h7M8 11h7" />,
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  pointer: <path d="M9 3v11l2.5-2.5L14 17l2-1-2.5-5H17z" />,
  word: <path d="M3 8h4v8H3zM10 8h4v8h-4zM17 8h4v8h-4z" />,
  magnifier: <path d="M10.5 4a6.5 6.5 0 110 13 6.5 6.5 0 010-13zM15.5 15.5L21 21" />,
  wrench: (
    <path d="M14.5 4a4.5 4.5 0 00-4.2 6.1L4 16.4V20h3.6l6.3-6.3A4.5 4.5 0 0020 9.5l-3 1-2.5-2.5 1-3z" />
  ),
  pencil: <path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" />,
  scales: <path d="M12 4v16M8 20h8M5 7h14M5 7l-3 6a3 3 0 006 0zM19 7l-3 6a3 3 0 006 0z" />,
  more: (
    <g strokeWidth="3.2">
      <path d="M5 12h.01M12 12h.01M19 12h.01" />
    </g>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  cloudCheck: <path d="M7 19a4.5 4.5 0 01-.6-8.96A6 6 0 0117.7 8.6 4.5 4.5 0 0117 19zM9.5 14l2 2 3.5-3.5" />,
  cloudSync: (
    <path d="M7 19a4.5 4.5 0 01-.6-8.96A6 6 0 0117.7 8.6 4.5 4.5 0 0117 19zM12 17v-5M9.8 14.2L12 12l2.2 2.2" />
  ),
  cloudOff: (
    <path d="M7 19a4.5 4.5 0 01-.6-8.96A6 6 0 0117.7 8.6 4.5 4.5 0 0117 19zM10 12.5l4 4M14 12.5l-4 4" />
  ),
}

/** One icon per action, the same on the steering buttons and in the program (tester feedback #1, #5). */
export const ACTION_ICONS = {
  move: 'arrowUp',
  turnLeft: 'rotateLeft',
  turnRight: 'rotateRight',
  pickBlossom: 'pick',
  placeBlossom: 'place',
} as const satisfies Record<ActionId, IconName>

export function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  )
}
