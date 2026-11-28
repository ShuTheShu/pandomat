// The viewport that fits the measured diagram into its canvas (ADR-125, PD-061). Pure, so it can be
// tested without React Flow or a layout engine; ProgramGraph measures the bounds and applies it.

/** A rectangle in diagram units. */
export interface Bounds {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** React Flow's viewport: screen = diagram × zoom + (x, y). */
export interface Viewport {
  readonly x: number
  readonly y: number
  readonly zoom: number
}

/** Screen pixels around the content when the diagram is fitted. */
export const FIT_PADDING = 24
/**
 * PD-061: the diagram grows with the canvas (up to this zoom) and the first view never shrinks it
 * below a readable zoom; what does not fit is reached by moving the diagram or with „Ganzes Diagramm
 * zeigen“ („show the whole diagram“).
 */
export const FIT_MAX_ZOOM = 1.6
export const FIT_MIN_ZOOM = 0.65

/**
 * Fits `bounds` into a canvas of `canvas` pixels with `FIT_PADDING` around it, the zoom between
 * `minZoom` and `FIT_MAX_ZOOM`. Content that fits is centred; content larger than the canvas even at
 * `minZoom` starts at its top left corner, where the start state usually is. Undefined when there is
 * nothing to fit or no room.
 */
export function fitViewport(
  bounds: Bounds,
  canvas: { readonly width: number; readonly height: number },
  minZoom: number,
): Viewport | undefined {
  const roomX = canvas.width - 2 * FIT_PADDING
  const roomY = canvas.height - 2 * FIT_PADDING
  if (roomX <= 0 || roomY <= 0 || bounds.width <= 0 || bounds.height <= 0) return undefined
  const zoom = Math.max(minZoom, Math.min(FIT_MAX_ZOOM, roomX / bounds.width, roomY / bounds.height))
  const place = (start: number, extent: number, size: number, room: number) =>
    extent * zoom <= room ? (size - extent * zoom) / 2 - start * zoom : FIT_PADDING - start * zoom
  return {
    x: place(bounds.x, bounds.width, canvas.width, roomX),
    y: place(bounds.y, bounds.height, canvas.height, roomY),
    zoom,
  }
}
