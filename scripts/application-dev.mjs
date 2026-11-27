#!/usr/bin/env node
// Local-only helper for the application system dev tools.
// Needs the API started with APPLICATION_DEV_TOOLS=true.
//
//   node scripts/application-dev.mjs actors <applicationId>
//   node scripts/application-dev.mjs send <applicationId> <EVENT> [--as <nationalId>]
//
// API url: APPLICATION_API_URL (default http://localhost:3333)
// See libs/application/docs/mock-system/DECISIONS.md

const base = process.env.APPLICATION_API_URL ?? 'http://localhost:3333'
const [command, id, ...rest] = process.argv.slice(2)

const usage = () => {
  console.error(
    'Usage:\n  application-dev.mjs actors <applicationId>\n  application-dev.mjs send <applicationId> <EVENT> [--as <nationalId>]',
  )
  process.exit(1)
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
    if (
      res.status === 404 &&
      typeof body === 'object' &&
      !body?.message?.includes('application')
    ) {
      console.error(
        '404: dev tools not enabled (start the API with APPLICATION_DEV_TOOLS=true) or wrong URL.',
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
