# Server-driven forms (SDF) API module

Rules for changing `modules/sdf` and for templates that run on it. Where they
differ from `libs/application/AGENTS.md`, this file wins for SDF. The
explanations are in [README.md](./README.md); each rule below names its section.

## Layout

- The routes are `GET sdf/:applicationId/screen` and
  `POST sdf/:applicationId/action`. All logic is in `sdf-screen.service.ts`, one
  method per action type (README, "Actions").
- A new field type needs a mapper in `field-mappers/` registered in
  `field-mappers/index.ts`, its props on `ComponentDto`, a GraphQL type and a
  renderer. The steps are in `apps/application-system-next/README.md`.
- Never edit `gen/fetch` or `*.generated.ts`.

## Commands

- Test the module (Docker must be running, the API's jest setup starts
  Postgres): `yarn nx test application-system-api --testPathPatterns "modules/sdf"`.
  `--testPathPatterns` is plural; the singular flag is ignored.
- Type-check: `yarn tsc --noEmit -p apps/application-system/api/tsconfig.app.json`.
  ts-jest does not type-check.

## Answers

- **Validation covers the current screen's field ids only.** An issue the schema
  reports on a parent object that exists, such as a check across its fields, is
  not reported by a screen, since its fields can be on other screens (README,
  "Answer handling").
- **A changed answer for a field that is not on the screen is refused with 400
  `invalid-answers` when it is not valid, and accepted when it is.** A key that
  holds a parent of a screen field counts as off the screen. The check fails
  closed: do not catch an error from it and carry on.
- **The Next client sends the current screen's answers only, with `NEXT_PAGE`
  and `SUBMIT`:** those of the screen's components, and the `clearOnChange`
  targets of those components. Keep every write under the field's own id, or a
  value is not sent (README, "Answer handling").
- **An empty string and an absent answer are the same.** Empty and
  whitespace-only strings are removed when the answers are saved, so a template
  must not tell them apart.
- **An object or an array replaces what is stored under its key.** A field that
  sends one must send the whole value. Dotted field ids are applied with
  `lodash/set`.
- **Answers the role may not write are dropped, not refused.** Do not rely on a
  403 for them.
- **Read through the role's view.** Anything built for the client (screens,
  texts, display values) must use the filtered answers and external data, never
  the raw application. `read: 'all'` or `write: 'all'` sends everything.

- **Copy an application with `toApplicationSnapshot`, never a spread.** The
  application comes from Sequelize as a model instance, whose attributes live in
  getters that `{ ...application }` does not copy (`typeId` and `id` come out
  `undefined`). Specs that use plain objects will not catch this.

## Actions and events

- **Every action needs `screen`;** `SUBMIT` also needs `event` and must come from
  the last screen. A screen that is not shown saves nothing and resumes the user
  with the `screen-unavailable` notice.
- **An event must be one of the role's `actions`,** and is checked against the
  stored application before the request's answers are applied.
- **`SUBMIT` does not run role actions (`api`);** it runs only the data providers
  of the last screen. Put work for an event in the state's `onEntry` or in
  providers on the screen.
- **A data provider on a screen runs when the user leaves the screen,** and needs
  its `actionId` in the role's `api` list and its `externalDataId` in
  `write.externalData`.
- **`REFETCH` and `VALIDATE` save nothing.** Never persist in them.
- **A pruned application refuses `NEXT_PAGE` and `SUBMIT`.**
- **An event that no transition handles is a 409 `event-not-handled`,** after the
  state's `onExit` actions have run.

## Audit and logging

- **Audit records hold keys, never values,** are written after success, and are
  not written for refused or unchanged requests. Use the action names in the
  README, "Audit": `update`, `updateExternalData`, `submitApplication`, `refetch`.
- **A refused answer is a warning, not an error,** and the log carries the keys,
  not the values.
- **Use `@island.is/logging`,** and keep the application and template ids in the
  logging context (`withApplicationInfo`), not in message strings.

## Known gaps

- **A `formLoader` gets a feature-flag client without the user,** so a flag that
  targets users cannot match, and the template readiness check is not run for SDF
  writes.
- **`clearOnChange` resets answers on select, search and date fields only,**
  and the client does the reset (README, "Answer handling"). On any other field
  type nothing resets them.
- **Draft progress is not recorded,** and overview items get the applicant, not
  the logged-in user, as the current user.
- **Some legacy field types and examples cannot be rendered.** Check
  `LEGACY_EXAMPLES_NOT_SUPPORTED_IN_SDF` in the v2 example template's
  `form-parity.spec.ts` before relying on one.

## Access

- **`SdfDelegationGuard` decides from the stored application's type.** Do not
  read the type from the request when the route has an application id.
