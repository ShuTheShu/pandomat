// "Bewegung reduzieren" (PD-010): besides prefers-reduced-motion the app has its own switch in the
// settings. Stored as a device preference (like the onboarding flag), not as learning data.
import { createStore } from 'zustand/vanilla'
import { readFlag, writeFlag } from '../platform/preferences'

export const REDUCE_MOTION_FLAG = 'reduce-motion'

export interface MotionStore {
  readonly reduceMotion: boolean
  setReduceMotion(value: boolean): void
}

export function createMotionStore() {
  return createStore<MotionStore>()((set) => ({
    reduceMotion: readFlag(REDUCE_MOTION_FLAG, 'device'),
    setReduceMotion: (value) => {
      writeFlag(REDUCE_MOTION_FLAG, value, 'device')
      set({ reduceMotion: value })
    },
  }))
}
