# Application system: local mock tools

Local-only tools for testing applications without waiting for test data from
agencies (children, licenses, age, ...) or for other parties to act.

| Tool                                           | Solves                                            | Needs                                     |
| ---------------------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| [Mock scenarios](#mock-scenarios)              | Fake `externalData` from data providers           | nothing, off unless you select a scenario |
| [Act as another party](#act-as-another-party)  | Agency or other user must approve mid-application | `APPLICATION_DEV_TOOLS=true`              |
| [`/mock-scenario` skill](#mock-scenario-skill) | Write a scenario for a template with Claude Code  | Claude Code                               |

Everything here is disabled in production, staging and dev
(`isRunningOnEnvironment`). Design decisions and research are in
[DECISIONS.md](./DECISIONS.md).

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
- It skips auth, scope and delegation checks, but keeps the permitted-event
  check and runs the normal state change (onExit, transition, onEntry).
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
