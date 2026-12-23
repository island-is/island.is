# Application system: local mock tools

Tools for testing applications locally, without waiting for test data from
agencies (children, licenses, age, ...) or for other parties to act. They are
not meant to run in deployed environments, see [Guards](#guards).

| Tool                                           | Solves                                            | Needs                                     |
| ---------------------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| [Mock scenarios](#mock-scenarios)              | Fake `externalData` from data providers           | nothing, off unless you select a scenario |
| [Act as another party](#act-as-another-party)  | Agency or other user must approve mid-application | `APPLICATION_DEV_TOOLS=true`              |
| [`/mock-scenario` skill](#mock-scenario-skill) | Write a scenario for a template with Claude Code  | Claude Code                               |

Both features are disabled in production, staging and dev
(`isRunningOnEnvironment`). See [Guards](#guards) for exactly what is
enforced, and [Design notes](#design-notes) for why they work the way they do.

## Mock scenarios

A scenario is a `*.scenario.json` file in a `mocks/` folder next to the
template that owns the data provider, e.g.
`libs/application/templates/examples/example-common-actions/mocks/`. It replaces the
result of one or more template API actions. Actions that are not in the
scenario run for real.

```json
{
  "applicationType": "ExampleCommonActions",
  "name": "Reference data available",
  "description": "Free text: who this is and what is not mocked",
  "actions": {
    "getReferenceData": {
      "success": true,
      "response": { "referenceData": { "some": "data" } }
    },
    "Namespace.failingAction": {
      "success": false,
      "error": { "title": "Title", "summary": "Summary", "statusCode": 404 }
    }
  }
}
```

- `applicationType` is the `ApplicationTypes` **value** (`ExampleCommonActions`),
  not the enum key.
- Action keys are the template API's `actionId`: `namespace.action`, or just
  `action` when it has no namespace. A key that matches nothing is silently
  ignored and the real service is called. Check the API log, which prints
  `[application-mocks] <type>/<scenario> mocks <actionId>` for each hit.
- `{{nationalId}}` in a string inside `response` becomes the national id of
  the user the action runs for, so a scenario works for any logged-in user.
- The id of a scenario is its file name without `.scenario.json` (or an
  `id` field).
- Invalid scenario files are ignored with a warning in the API log.
- Edits to scenario files are picked up without restarting the API.

Examples: `libs/application/templates/examples/example-common-actions/mocks/`
(`reference-data`: data, `reference-data-fails`: error).

### Choosing a scenario

The active scenarios are kept in `tmp/application-mocks.json` at the repo
root (`tmp/` is git-ignored). Override the path with `APPLICATION_MOCKS_FILE`.
The file maps an application type to a scenario id. Use the CLI, or edit the
file by hand:

```
node scripts/application-dev.mjs mock list                       # all scenarios, active ones marked *
node scripts/application-dev.mjs mock set <Type> <scenarioId>
node scripts/application-dev.mjs mock clear [<Type>]             # remove the selection, scenario files are kept
node scripts/application-dev.mjs mock show                       # file path and active selections
```

These commands edit the selection file directly, so the API does not need
to be running. The API reads the file on every use, so changes apply
immediately (restart once after pulling new code).

### Limitations

- Replace mode skips validation inside the provider. For example a mocked
  `age: 17` does not trigger a provider's "must be 18" check. For a person
  who should be rejected, write the failure the provider would return.
- Nothing checks the `response` against the provider's return type or a
  scenario against itself (for example `age` vs `birthDate`).

## Act as another party

Drives a step that someone else normally does: an agency approving, another
parent, an assignee. Start the API with the variable set:

```
APPLICATION_DEV_TOOLS=true yarn dev application-system-form
```

```
node scripts/application-dev.mjs actors <applicationId>
node scripts/application-dev.mjs send <applicationId> <EVENT> [--as <nationalId>]
```

- `actors` lists who can act in the application's current state (applicant,
  assignees and known institution national ids), with their role and events.
- `send` sends the event as that party. Without `--as` it picks the actor
  automatically if exactly one can send the event.
- It skips auth, scope and delegation checks, but always enforces that the
  event is one of the party's permitted events in the current state, and
  runs the normal state change (onExit, transition, onEntry). Unlike the real
  submit endpoint, this check cannot be disabled by the
  `applicationSystemDisableEventPermissionCheck` feature flag.
- It does not accept answers, and it cannot act as a person whose step
  needs a signed assign token (for example ParentalLeave employers).
- API url: `APPLICATION_API_URL` (default `http://localhost:3333`).
- Endpoints (not in the OpenAPI schema): `GET /dev/applications/:id/actors`,
  `POST /dev/applications/:id/events`.

## `/mock-scenario` skill

In Claude Code: `/mock-scenario <ApplicationType> "<persona>"`, for example
`/mock-scenario ExampleCommonActions "The reference data provider fails"`.

It finds the template's data providers and their action ids, reads their
return types and writes a scenario. It mocks as little as possible, leaves
the other providers real, and reports which is which. Review the result
before using it. It never commits and never edits the selection file.
Skill file: `.claude/skills/mock-scenario/SKILL.md`.

Only fake data goes into scenarios. Never put real people's data from
production in a scenario file.

## Design notes

- **Replace mode.** A scenario entry replaces the real call, it does not
  patch its result. The override sits in `TemplateApiActionRunner.callAction`,
  which fits the framework's trust model: the client can only re-run
  providers in its role's `api` list and cannot write `externalData`.
- **Per application type, JSON files.** One active scenario per type, kept
  next to the template that owns the provider so teams can share named
  personas ("eligible", "no license", "under 18"). JSON is not Contentful
  or a form feature: it never leaks into submitted answers and cannot be
  switched on by an end user.
- **Selection is a local file, not code or an env var.** It hot reloads, so
  changing scenario needs no API restart, and it lives in the git-ignored
  `tmp/` so it cannot be committed by accident.
- **No full fidelity.** The goal is to get through an unfamiliar
  application's flow quickly, not to reproduce every agency response.
- **Act-as is meant for local use and deliberately narrow.** Agencies and other
  parties act through the normal `PUT /applications/:id/submit` with their
  own national id, so the tool applies the same permitted-event rule (always
  enforced, ignoring the feature flag that can relax it there) and reuses
  `changeState`. It only skips what cannot work locally (login, scopes,
  delegations), needs an explicit `APPLICATION_DEV_TOOLS=true`, is not
  registered otherwise, and is hidden from the OpenAPI schema.

### Guards

What the code enforces:

- **Act-as:** an explicit `APPLICATION_DEV_TOOLS=true` **and** not a known
  deployed environment (production, staging, dev). Without both the controller
  is not registered.
- **Mock scenarios:** not a known deployed environment, plus a scenario
  selected in the git-ignored selection file (which is not present in deployed
  images).

What it does not enforce: the environment check is a denylist based on
`process.env.name`, so an environment with any other name is not excluded. Never
set `APPLICATION_DEV_TOOLS` in a deployed environment, whatever it is called.

### Not built

Recreating application state from sanitized snapshots, scenario-triggered
events (for example simulating an agency reply when a state is entered),
type-checking scenario responses against provider return types, and a warning
for unknown action ids.
