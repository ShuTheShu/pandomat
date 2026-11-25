// Own line icons (24×24, currentColor). Always decorative: the button carries the accessible name.
import type { ReactNode } from 'react'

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
}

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
