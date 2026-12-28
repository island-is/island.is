#!/usr/bin/env node
// Helper for the application system dev tools, meant for local use.
// Needs the API started with APPLICATION_DEV_TOOLS=true.
//
//   node scripts/application-dev.mjs actors <applicationId>
//   node scripts/application-dev.mjs send <applicationId> <EVENT> [--as <nationalId>]
//
// Mock scenario selection (edits the selection file directly, no API needed):
//   node scripts/application-dev.mjs mock list
//   node scripts/application-dev.mjs mock set <applicationType> <scenarioId>
//   node scripts/application-dev.mjs mock clear [<applicationType>]   (no type = clear all)
//   node scripts/application-dev.mjs mock show
//
// Selection file: APPLICATION_MOCKS_FILE (default <repo root>/tmp/application-mocks.json)
// API url: APPLICATION_API_URL (default http://localhost:3333)
// See libs/application/docs/mock-system/README.md

import fs from 'node:fs'
import path from 'node:path'

const base = process.env.APPLICATION_API_URL ?? 'http://localhost:3333'
const [command, id, ...rest] = process.argv.slice(2)

const usage = () => {
  console.error(
    'Usage:\n  application-dev.mjs actors <applicationId>\n  application-dev.mjs send <applicationId> <EVENT> [--as <nationalId>]\n  application-dev.mjs mock list|show\n  application-dev.mjs mock set <applicationType> <scenarioId>\n  application-dev.mjs mock clear [<applicationType>]',
  )
  process.exit(1)
}

// ---- mock scenario selection ----
const selectionFile =
  process.env.APPLICATION_MOCKS_FILE ??
  path.resolve(import.meta.dirname, '..', 'tmp', 'application-mocks.json')

// Same rule as the API (record of string -> string). Anything else is reported
// instead of being used or silently overwritten by a later `mock set`.
const isSelection = (value) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.values(value).every((v) => typeof v === 'string')

const readSelection = () => {
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(selectionFile, 'utf8'))
  } catch (e) {
    if (e.code === 'ENOENT') return {}
    console.error(`Could not read ${selectionFile}: ${e.message}`)
    process.exit(1)
  }
  if (!isSelection(parsed)) {
    console.error(
      `Could not use ${selectionFile}: expected an object mapping application type to scenario id, e.g. { "ExampleCommonActions": "reference-data" }. Fix or delete the file.`,
    )
    process.exit(1)
  }
  return parsed
}

// Write the complete file next to the target and rename it over the target, so
// readers (the API, a concurrent `mock show`) never see a truncated file and a
// failed write leaves the existing selection untouched.
const writeSelection = (sel) => {
  const dir = path.dirname(selectionFile)
  const tmp = path.join(
    dir,
    `.${path.basename(selectionFile)}.${process.pid}.${Date.now()}.tmp`,
  )
  try {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(tmp, JSON.stringify(sel, null, 2) + '\n')
    fs.renameSync(tmp, selectionFile)
  } catch (e) {
    fs.rmSync(tmp, { force: true })
    console.error(`Could not write ${selectionFile}: ${e.message}`)
    process.exit(1)
  }
}

const findScenarios = () => {
  const root = path.resolve(
    import.meta.dirname,
    '../libs/application/templates',
  )
  const out = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules') continue
      const full = path.join(dir, e.name)
      if (e.isDirectory()) walk(full)
      else if (e.name.endsWith('.scenario.json')) {
        try {
          const j = JSON.parse(fs.readFileSync(full, 'utf8'))
          out.push({
            applicationType: j.applicationType,
            id: j.id ?? path.basename(e.name, '.scenario.json'),
            name: j.name,
          })
        } catch {
          // invalid scenario files are reported by the API itself
        }
      }
    }
  }
  walk(root)
  return out
}

const runMock = () => {
  const [sub, type, scenario] = [id, ...rest]
  const sel = readSelection()
  if (sub === 'list') {
    const all = findScenarios()
    if (!all.length) return console.log('No scenarios found.')
    for (const s of all) {
      const active = sel[s.applicationType] === s.id ? '*' : ' '
      console.log(`${active} ${s.applicationType} ${s.id}  - ${s.name ?? ''}`)
    }
    return console.log('\n* = active')
  }
  if (sub === 'show') {
    console.log(`File: ${selectionFile}`)
    const entries = Object.entries(sel)
    if (!entries.length)
      return console.log('No active scenarios (real services are called).')
    for (const [t, s] of entries) console.log(`  ${t}: ${s}`)
    return
  }
  if (sub === 'set') {
    if (!type || !scenario) usage()
    const all = findScenarios().filter((s) => s.applicationType === type)
    if (!all.some((s) => s.id === scenario)) {
      console.error(
        all.length
          ? `No scenario "${scenario}" for ${type}. Available: ${all
              .map((s) => s.id)
              .join(', ')}`
          : `No scenarios found for application type "${type}". Run "mock list".`,
      )
      process.exit(1)
    }
    sel[type] = scenario
    writeSelection(sel)
    return console.log(`${type} -> ${scenario}  (${selectionFile})`)
  }
  if (sub === 'clear') {
    if (type) {
      if (!(type in sel)) return console.log(`${type} had no active scenario.`)
      delete sel[type]
      writeSelection(sel)
      return console.log(`Cleared ${type}. Real services are called again.`)
    }
    writeSelection({})
    return console.log('Cleared all. Real services are called again.')
  }
  usage()
}

if (command === 'mock') {
  runMock()
  process.exit(0)
}

const call = async (path, init) => {
  let res
  try {
    res = await fetch(`${base}${path}`, init)
  } catch (e) {
    console.error(`Could not reach ${base} (${e.cause?.code ?? e.message}).`)
    console.error('Is the API running with APPLICATION_DEV_TOOLS=true?')
    process.exit(1)
  }
  const text = await res.text()
  let body
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  if (!res.ok) {
    // Nest answers "Cannot GET/POST <path>" when the controller is not
    // registered and a bare "Not Found" when it is registered but disabled.
    // A real missing application says "No application with id ...".
    const message = typeof body === 'object' ? body?.message : undefined
    const devToolsOff =
      res.status === 404 &&
      typeof message === 'string' &&
      /^(Cannot (GET|POST) |Not Found$)/.test(message)
    if (devToolsOff) {
      console.error(
        '404: dev tools are not enabled (start the API with APPLICATION_DEV_TOOLS=true), or the URL is wrong (check APPLICATION_API_URL).',
      )
    } else {
      console.error(`${res.status}:`, JSON.stringify(body, null, 2))
    }
    process.exit(1)
  }
  return body
}

const printActors = (state, actors) => {
  console.log(`State: ${state}`)
  if (!actors.length) return console.log('Nobody can act in this state.')
  for (const a of actors) {
    console.log(
      `  ${a.nationalId}  ${a.label.padEnd(34)} ${String(a.role).padEnd(
        22,
      )} ${a.events.join(', ')}`,
    )
  }
}

if (!id || !['actors', 'send'].includes(command)) usage()

if (command === 'actors') {
  const r = await call(`/dev/applications/${id}/actors`)
  printActors(r.state, r.actors)
} else {
  const event = rest[0]
  if (!event) usage()
  const asIdx = rest.indexOf('--as')
  const asNationalId = asIdx >= 0 ? rest[asIdx + 1] : undefined
  const r = await call(`/dev/applications/${id}/events`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ event, asNationalId }),
  })
  console.log(
    `${r.event} as ${r.actedAs}: ${r.before} -> ${r.after}${
      r.hasChanged ? '' : ' (no state change)'
    }`,
  )
}
