// URLs of the sprite files (bundled by Vite). Separate from the PixiJS renderer so the UI can show
// sprites as tool icons without loading PixiJS.
import type { PandaOutfit } from '../core/outfits'
import { SPRITE_FILES, spriteFileFor, type SpriteId } from './sprites'

const FILES = import.meta.glob<string>('../assets/sprites/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
})

/** URL of any file in src/assets/sprites (without extension). */
export function urlOf(file: string): string {
  const url = FILES[`../assets/sprites/${file}.svg`]
  if (url === undefined) throw new Error(`missing sprite file: ${file}.svg`)
  return url
}

/** URL of a sprite in an outfit (PD-042); objects look the same in every outfit. */
export function spriteUrl(id: SpriteId, outfit: PandaOutfit = 'classic'): string {
  return urlOf(spriteFileFor(id, outfit))
}

/** Sprite URLs of the classic panda and the objects. */
export const SPRITE_URLS: Readonly<Record<SpriteId, string>> = Object.fromEntries(
  (Object.keys(SPRITE_FILES) as SpriteId[]).map((id) => [id, spriteUrl(id)]),
) as Record<SpriteId, string>
