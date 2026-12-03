// The level a garden belongs to (PD-068): every world view inside a level page or the level editor
// chooses its shapes and decoration for that level, so all test gardens of a level share them.
import { createContext } from 'react'

export const GardenSeedContext = createContext<string | undefined>(undefined)
