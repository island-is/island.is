#!/usr/bin/env node
// Resolve CODEOWNERS for a list of paths the way GitHub does (last matching
// pattern wins) and print the paths owned by any of the given teams.
//
// Usage:
//   git show origin/<base>:.github/CODEOWNERS > /tmp/codeowners
//   <paths, one per line> | node owned-files.mjs /tmp/codeowners @island-is/core @island-is/aranja
//
// Output: "MINE <n>" with one owned path per line, then "OTHER" with a count
// per owner set for the rest.
import { readFileSync } from 'node:fs'

const [codeownersPath, ...teams] = process.argv.slice(2)
if (!codeownersPath || teams.length === 0) {
  console.error(
    'usage: owned-files.mjs <codeowners-file> <@org/team>... < paths',
  )
  process.exit(1)
}

const toRegExp = (pattern) => {
  const anchored = pattern.startsWith('/')
  let p = anchored ? pattern.slice(1) : pattern
  const dirOnly = p.endsWith('/')
  if (dirOnly) p = p.slice(0, -1)
  const body = p
    .split('**')
    .map((part) =>
      part
        .split('*')
        .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]*'),
    )
    .join('.*')
  // A pattern without a slash (other than a trailing one) matches at any depth.
  const prefix = anchored || p.includes('/') ? '^' : '^(?:.*/)?'
  // A directory matches everything below it, but a last segment with `*`
  // (e.g. `/*`, `docs/*`) matches only files at that level.
  const lastSegment = p.split('/').pop() ?? ''
  const descends = dirOnly || p.endsWith('**') || !lastSegment.includes('*')
  return new RegExp(`${prefix}${body}${descends ? '(?:/.*)?' : ''}$`)
}

const rules = readFileSync(codeownersPath, 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))
  .map((line) => {
    const [pattern, ...owners] = line.split(/\s+/)
    return { re: toRegExp(pattern), owners }
  })

const ownersOf = (path) => {
  let owners = []
  for (const rule of rules) if (rule.re.test(path)) owners = rule.owners
  return owners
}

const paths = readFileSync(0, 'utf8')
  .split('\n')
  .map((p) => p.trim())
  .filter(Boolean)
const wanted = new Set(teams)
const mine = []
const other = new Map()
for (const path of paths) {
  const owners = ownersOf(path)
  if (owners.some((o) => wanted.has(o))) mine.push(path)
  else {
    const key = owners.join(' ') || '(no owner)'
    other.set(key, (other.get(key) ?? 0) + 1)
  }
}

console.log(`MINE ${mine.length}`)
for (const path of mine) console.log(path)
console.log('OTHER')
for (const [owners, count] of other) console.log(`${count}\t${owners}`)
