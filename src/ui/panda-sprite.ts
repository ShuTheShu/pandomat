// Pictures of the panda in the UI follow the outfit of the active profile (PD-042).
import { useOutfit } from '../state/hooks'
import { spriteUrl } from '../render/sprite-urls'
import type { PandaSpriteId } from '../render/sprites'

/** Returns the URL of a panda sprite in the chosen outfit. */
export function usePandaSprite(): (id: PandaSpriteId) => string {
  const outfit = useOutfit((s) => s.outfit)
  return (id) => spriteUrl(id, outfit)
}
