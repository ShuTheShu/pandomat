// A goal or error text relative to the garden; the coordinates only for screen readers (PD-055).
import type { PlacedText } from './criteria'

export function Placed({
  value,
  prefix,
}: {
  readonly value: PlacedText
  readonly prefix?: (text: string) => string
}) {
  return (
    <>
      {prefix === undefined ? value.text : prefix(value.text)}
      {value.where !== undefined && <span className="visually-hidden">{` ${value.where}`}</span>}
    </>
  )
}
