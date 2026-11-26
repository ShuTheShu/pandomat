// URLs of the sprite files (bundled by Vite). Separate from the PixiJS renderer so the UI can show
// sprites as tool icons without loading PixiJS.
import blossomWhiteUrl from '../assets/sprites/blossom-white.svg?url'
import blossomUrl from '../assets/sprites/blossom.svg?url'
import bonsaiUrl from '../assets/sprites/bonsai.svg?url'
import pandaEastBendUrl from '../assets/sprites/panda-east-bend.svg?url'
import pandaEastHappyUrl from '../assets/sprites/panda-east-happy.svg?url'
import pandaEastStepAUrl from '../assets/sprites/panda-east-stepA.svg?url'
import pandaEastStepBUrl from '../assets/sprites/panda-east-stepB.svg?url'
import pandaEastUrl from '../assets/sprites/panda-east.svg?url'
import pandaNorthBendUrl from '../assets/sprites/panda-north-bend.svg?url'
import pandaNorthHappyUrl from '../assets/sprites/panda-north-happy.svg?url'
import pandaNorthStepAUrl from '../assets/sprites/panda-north-stepA.svg?url'
import pandaNorthStepBUrl from '../assets/sprites/panda-north-stepB.svg?url'
import pandaNorthUrl from '../assets/sprites/panda-north.svg?url'
import pandaSouthBendUrl from '../assets/sprites/panda-south-bend.svg?url'
import pandaSouthHappyUrl from '../assets/sprites/panda-south-happy.svg?url'
import pandaSouthStepAUrl from '../assets/sprites/panda-south-stepA.svg?url'
import pandaSouthStepBUrl from '../assets/sprites/panda-south-stepB.svg?url'
import pandaSouthUrl from '../assets/sprites/panda-south.svg?url'
import rockUrl from '../assets/sprites/rock.svg?url'
import type { SpriteId } from './sprites'

export const SPRITE_URLS: Readonly<Record<SpriteId, string>> = {
  'panda-north': pandaNorthUrl,
  'panda-north-stepA': pandaNorthStepAUrl,
  'panda-north-stepB': pandaNorthStepBUrl,
  'panda-north-bend': pandaNorthBendUrl,
  'panda-north-happy': pandaNorthHappyUrl,
  'panda-east': pandaEastUrl,
  'panda-east-stepA': pandaEastStepAUrl,
  'panda-east-stepB': pandaEastStepBUrl,
  'panda-east-bend': pandaEastBendUrl,
  'panda-east-happy': pandaEastHappyUrl,
  'panda-south': pandaSouthUrl,
  'panda-south-stepA': pandaSouthStepAUrl,
  'panda-south-stepB': pandaSouthStepBUrl,
  'panda-south-bend': pandaSouthBendUrl,
  'panda-south-happy': pandaSouthHappyUrl,
  blossom: blossomUrl,
  'blossom-white': blossomWhiteUrl,
  rock: rockUrl,
  bonsai: bonsaiUrl,
}
