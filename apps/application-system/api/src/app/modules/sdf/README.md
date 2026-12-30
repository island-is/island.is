# Server-driven forms (SDF) API module

Compiles an application's form into one screen at a time and handles what the
client does on that screen. The client, `apps/application-system-next`, renders
the screen it is given and sends back the answers and the action the user took.
The rules a change here must respect are in [AGENTS.md](./AGENTS.md); this file
explains them.

How to add a component to the renderer, from the template field to the rendered
component, is in [`apps/application-system-next/README.md`](../../../../../../application-system-next/README.md).

## What is here

Two routes, both under `sdf/:applicationId`:

| Route                            | Scope                    | Does                                                                                                                                    |
| -------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `GET screen?screen=<id>&locale=` | `ApplicationScope.read`  | Returns the screen with that id, or the screen to resume on when no id is given or it is not shown. Saves nothing. The read is audited. |
| `POST action`                    | `ApplicationScope.write` | Runs one action (below) and returns a screen, or the field errors for `VALIDATE`.                                                       |

Both routes are guarded by `IdsUserGuard`, `ScopesGuard` and `SdfDelegationGuard`.

| File                                                                     | Role                                                                                                                                 |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `sdf.controller.ts`                                                      | The routes; picks the service method for each action type.                                                                           |
| `sdf-screen.service.ts`                                                  | One method per action, plus screen building.                                                                                         |
| `screen-mapper.ts`, `field-mappers/`                                     | Turn a compiled field into the `ComponentDto` the client renders. One mapper per field type, registered in `field-mappers/index.ts`. |
| `footer-builder.ts`, `stepper-builder.ts`                                | Footer buttons (from the role's actions) and the stepper.                                                                            |
| `screen-position.ts`                                                     | Finds the screen the client names.                                                                                                   |
| `answer-validation.ts`                                                   | Scopes zod issues to the screen's fields; finds changed and off-screen keys.                                                         |
| `apply-flat-answers.ts`, `strip-empty-answers.ts`, `writable-answers.ts` | Merging, normalising and filtering the answers a request sends.                                                                      |
| `field-default-persistence.ts`                                           | Which field defaults are saved.                                                                                                      |
| `i18n-resolver.service.ts`                                               | Resolves texts for the role's view of the application.                                                                               |
| `sdf-delegation.guard.ts`                                                | The delegation check for the routes.                                                                                                 |
| `dto/`, `problem-details.ts`                                             | Request and response types, and the problem type of a refused request.                                                               |

The form comes from the template's `formLoader` for the user's role in the
current state. The screens are compiled by `libs/application/screen-compiler`.

## Actions

Every action needs `screen`, the id of the screen the client is on. If no shown
screen has that id, nothing is saved and the response is the screen to resume on
with the notice `screen-unavailable` (HTTP 200). The screen is judged against the
saved data with the answers of the request applied.

| Action      | Saves                                                 | Needs                                 | Returns                                                                                                                    |
| ----------- | ----------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PAGE` | The writable answers sent, and a new delegated actor. | `screen`, `answers`                   | The next shown screen, or the same screen with `page.errors` when the answers are not valid (nothing saved).               |
| `PREV_PAGE` | Nothing.                                              | `screen`                              | The previous shown screen.                                                                                                 |
| `VALIDATE`  | Nothing.                                              | `screen`, `fieldIds` (may be empty)   | `errors` for the given fields and the recomputed `displayValues`. With no field ids it only recomputes the display values. |
| `REFETCH`   | Nothing.                                              | `screen`, `refetchTemplateApiActions` | The same screen, built from the answers of the request and what the actions fetched.                                       |
| `SUBMIT`    | The writable answers sent, and a new delegated actor. | `screen`, `event`, `answers`          | The screen of the new state.                                                                                               |

`NEXT_PAGE` and `SUBMIT` refuse a pruned application, which is read-only. The
other actions do not check this, because they save nothing.

### Data providers

A screen that lists data providers runs them when the user leaves it: on
`NEXT_PAGE`, or on `SUBMIT` when it is the last screen. Only the providers the
role has in its `api` list and `write.externalData` are run (a provider that the
role may not write is refused with a 403). The results are stored, a failure
included, before an error is reported; the request then fails. On `NEXT_PAGE` the
screens are compiled again afterwards, since a result can change what follows.

### Refetch

`REFETCH` runs the requested template API actions that are in the role's `api`
list through the ephemeral path, which stores nothing, not even in the
application the response is built from. The screen is shown with the results and
the user stays on it. The action ids are audited, and the answers are not, since
they can hold what the user searched for.

## Answer handling

- **Writable answers only.** The role's `write` list decides which top-level
  keys may be written (`write: 'all'` allows every key). Other keys are dropped
  and a warning with the keys that differ from the stored value is logged. The
  request still succeeds, because clients send back answers a role can only
  read.
- **Merging.** A client keys an answer by the field's id, which can be dotted
  (`applicant.phone`). The answers are applied to the stored ones with
  `lodash/set`. A value that is an object or an array replaces what is stored
  under its key, so a field that sends one sends the whole value. A later key
  overwrites what an earlier key wrote at or below the same path.
- **Saving.** Properties with an empty or whitespace-only string are removed at
  any depth before the answers are stored, so an untouched field is absent, not
  `''`. Validation sees the answers as sent, so a cleared field reaches the
  schema as `''`.
- **Validation of the screen.** The zod issues of the template's `dataSchema` are
  kept when they are at a field of the screen or inside it (`files.0.name` is
  inside `files`), and the template's answer validators run on the answers sent.
  When a parent object is missing, zod reports one issue at the parent; the
  answers are checked again with an empty object in its place to get the issues
  of the fields on the screen. An issue about a parent that exists (a check
  across its fields) is left out, since its fields can be on other screens. The
  errors are returned in `page.errors` and nothing is saved.
- **Answers that are not on the screen.** A client can send answers for fields on
  other screens. A changed key that is not at or inside a field of the screen is
  allowed when the schema and the validators accept it, and refused with 400
  `invalid-answers` when they do not. A key that holds a parent object of a
  screen field (`applicant` for `applicant.name`) counts as off the screen, since
  it replaces everything under it. The check fails closed: if zod throws on the
  shape of an answer, all changed off-screen keys are refused. The Next client
  sends only the answers of the screen it is on, and those its fields reset, with
  `NEXT_PAGE` and `SUBMIT`, so a stale answer from a screen the user left does not
  reach this check. It sends no answers with `PREV_PAGE` and every answer it holds
  with `REFETCH` and `VALIDATE`, which save nothing.
- **What counts as changed.** A key whose value differs from the stored one. An
  empty string and an absent answer are the same, because a cleared field is sent
  as `''`.
- **Defaults.** On `NEXT_PAGE`, a field of the screen the user leaves that has a
  default and no answer in the request is given the default. Field types that
  carry no answer (display, description, alert, link and the like) are never
  seeded, and neither are fields the role may not write. The rules are in
  `field-default-persistence.ts`.
- **Reading.** The screen is built from the answers and external data the role
  may read: the keys in `read` and `write`, or all of them for `'all'`. Texts that
  are a function of the application get the same filtered view.
- **Clearing dependent answers (`clearOnChange`).** The server only passes the
  ids (and `clearOnChangeDefaultValue`) to the client in the component. The
  client resets those answers when the field changes, to `''` unless a default is
  given, before it sends the next request, so the server sees the reset values as
  ordinary changed answers. A function form is resolved against the application.
  Only select, search and date fields carry it; see "Not supported yet".

## State changes and events

`SUBMIT` goes through these steps, in this order; a step that fails ends the
request:

1. The application must not be pruned.
2. The event is checked against the stored application and the user's role
   (`validateIncomingEvent`), before any answers are applied.
3. The screen must be shown and be the last navigable screen
   (409 `submit-not-on-last-screen`).
4. Changed off-screen answers must be valid (400 `invalid-answers`).
5. The answers of the screen must be valid, otherwise the screen is returned with
   its errors and nothing is saved.
6. The shown screens before this one are validated. If one is not valid, the
   writable answers sent are saved (this screen's answers are valid) and that
   screen is returned with its errors.
7. If the last screen lists data providers, they run.
8. The answers are saved.
9. The application is read again and its state compared with the one checked in
   step 2 (409 `state-changed`). This compares two reads; it does not make the
   transition atomic.
10. The state machine runs the event. If no transition matches (every guard
    failed), the request is refused with 409 `event-not-handled`. The state's
    `onExit` actions have run by then, since guards can depend on data they fetch.
11. The state change is audited and the screen of the new state is returned.

Role actions (`api` in `RoleInState`) are not run on `SUBMIT`; only the data
providers of the last screen are. The footer's buttons are the role's `actions`
that pass their condition, and each dispatches `SUBMIT` with its event.

## Errors

A refused request returns a problem body (`SdfProblemDetailsDto`) with a `type`
under `https://island.is/problems/application-system/sdf/`.

| Type                        | Status | When                                                          |
| --------------------------- | ------ | ------------------------------------------------------------- |
| `bad-request`               | 400    | `screen` is missing, or `event` is missing for `SUBMIT`.      |
| `unknown-action`            | 400    | The action type is not one of the five.                       |
| `invalid-answers`           | 400    | A changed answer that is not on the screen is not valid.      |
| `submit-not-on-last-screen` | 409    | `SUBMIT` from a screen that is not the last.                  |
| `state-changed`             | 409    | The state changed between the event check and the transition. |
| `event-not-handled`         | 409    | No transition of the state handles the event.                 |

A user without a role in the state gets a 403. Failures in a data provider, a
template API during `REFETCH`, or the state machine are thrown as errors and are
not problem types.

## Audit

Records go through `@island.is/nest/audit`. They hold the keys of what changed,
never the values, and are written after the work succeeded. A request that was
refused or changed nothing is not recorded.

| Action               | `meta`                                                  | When                                                  |
| -------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| `update`             | `fields`, `screen`                                      | Answers were saved. Only the keys that changed.       |
| `updateExternalData` | `providers`, `failed` (only when some stored a failure) | Data providers ran, including a run that then failed. |
| `submitApplication`  | `event`, `before`, `after`                              | A state change succeeded.                             |
| `refetch`            | `actions`, `screen`                                     | Template APIs ran for a `REFETCH`.                    |

Reading a screen is audited by `@Audit` on the route.

## Delegations

`SdfDelegationGuard` extends the legacy `DelegationGuard`. It decides from the
type of the stored application, found through `:applicationId`, so the actor
cannot choose the template that their delegation is checked against. It uses the
type named in the request only when no application is found for the user, or the
route has no application id.

## Where this differs from the legacy application system

These are choices, not omissions; a reader who knows the legacy controller may
take them for bugs.

- **Answers a role may not write are dropped, not refused.** The legacy update
  returns 403 for them.
- **Objects and arrays replace.** The legacy server deep-merges answers. Here a
  field owns its whole value.
- **Empty strings are removed on save.**
- **The event is explicit and must be handled.** `SUBMIT` needs `event`, and an
  event that no transition handles is a 409. The legacy transition returns the
  unchanged application silently.
- **`SUBMIT` only from the last screen,** with the other screens validated first.
- **The client names the screen it is on.** The server checks it against the
  screens that are shown and resumes the user, with a notice, when it is not.
- **Validation is per screen,** with changed answers from other screens checked
  as described above. The legacy server validates each request on its own against
  the partial schema.
- **Data providers run when the user leaves their screen,** and `REFETCH` has its
  own ephemeral path.

## Not supported yet

- Some legacy field types and examples cannot be rendered. `LEGACY_EXAMPLES_NOT_SUPPORTED_IN_SDF` in
  `form-parity.spec.ts` of the v2 example template lists the examples.
- `clearOnChange` works on select, search and date fields only. On any other
  field type it is accepted by the builder where the field type allows it, but
  nothing resets the answers it names.
- A template's `formLoader` is given a feature-flag client without the user, so a
  flag that targets users cannot match, and the template readiness check
  (`isTemplateReady`) is not run for SDF writes.
- Draft progress (`draftFinishedSteps`, `draftTotalSteps`) is not recorded.
- Overview items get the applicant as the current user, not the logged-in user.

## Adding a field mapper

Add a mapper in `field-mappers/` and register it in `field-mappers/index.ts`, add
its props to `ComponentDto` in `dto/screen.dto.ts`, then continue with the GraphQL
type and the renderer as described in
[`apps/application-system-next/README.md`](../../../../../../application-system-next/README.md).
Test the mapper next to the existing `screen-mapper-*.spec.ts` files.

## Tests

The specs for this module are in `__tests__/`. The API project's jest setup
starts a Postgres container, so Docker must be running:

```bash
yarn nx test application-system-api --testPathPatterns "modules/sdf"
```

Type-check with `yarn tsc --noEmit -p apps/application-system/api/tsconfig.app.json`;
ts-jest does not type-check.
