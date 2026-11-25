import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** Production TypeScript sources below `dir` (tests excluded), as relative paths. */
export function listSourceFiles(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) return listSourceFiles(path)
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
    })
}
