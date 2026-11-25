// URLs of the sprite files (bundled by Vite). Separate from the PixiJS renderer so the UI can show
// sprites as tool icons without loading PixiJS.
import blossomUrl from '../assets/sprites/blossom.svg?url'
import bonsaiUrl from '../assets/sprites/bonsai.svg?url'
import pandaEastUrl from '../assets/sprites/panda-east.svg?url'
import pandaNorthUrl from '../assets/sprites/panda-north.svg?url'
import pandaSouthUrl from '../assets/sprites/panda-south.svg?url'
import rockUrl from '../assets/sprites/rock.svg?url'
import type { SpriteId } from './sprites'

export const SPRITE_URLS: Readonly<Record<SpriteId, string>> = {
  'panda-north': pandaNorthUrl,
  'panda-east': pandaEastUrl,
  'panda-south': pandaSouthUrl,
  blossom: blossomUrl,
  rock: rockUrl,
  bonsai: bonsaiUrl,
}
