import { readdirSync, readFileSync } from 'fs'
import { join, relative } from 'path'

const srcDir = join(__dirname, '..')

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.spec\.tsx?$/.test(entry.name)
      ? [path]
      : []
  })

describe('regex lookbehind', () => {
  it('is not used, since Safari before 16.4 fails to parse it', () => {
    const offenders = sourceFiles(srcDir)
      .filter((file) => /\(\?<[=!]/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(srcDir, file))

    expect(offenders).toEqual([])
  })
})
