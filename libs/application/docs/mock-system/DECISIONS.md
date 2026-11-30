# Application system: local dev mock system

Status: PROTOTYPE on branch `feat/application-mock-scenarios` (not pushed, no PR). Last updated: 30.11.2026

## Problem

Testing applications needs very specific user data owned by agencies (children, age, licenses such as a medical license from Landlæknir). "Gervimenn" often lack that data and getting it added can take days or weeks.

Three distinct pain points:

1. **Mock externalData**, preferably without per-template work. **Built.**
2. **Recreate application state** from sanitized prod data. **Not built.**
3. **Mid-application approvals** by another user or an agency. **Built (agency/other party via act-as; employer assign token not built).**

## What is built

### 1. Mock scenarios (commit `4684fade38`)

A **scenario** is a `*.scenario.json` file next to the template that owns the provider (`libs/application/templates/<x>/mocks/`). It holds overrides keyed by `actionId` (`namespace.action`, e.g. `NationalRegistryV3.nationalRegistry`, or just `getRentalAgreements` when the template action has no namespace), each a success (`response`) or failure (`error`).

- **Hook:** `TemplateApiActionRunner.callAction`. If the active scenario for the application type has an entry for the action, that result is returned and the real call is skipped (replace mode). Actions not in the scenario run for real.
- **Selection:** a JSON file **outside the repo**: `/tmp/island-application-mocks.json` (override with `APPLICATION_MOCKS_FILE`). Maps application type to scenario id, e.g. `{ "HousingBenefits": "eligible-tenant" }`. Remove the entry (or the file) to call the real services. The API logs the file path the first time it is used.
- **Hot reload:** scenario files and the selection file are re-read when their mtime changes. No restart needed (a restart is needed once after the code itself changes).
- **Placeholder:** `{{nationalId}}` in string values of a `response` is replaced with the national id the action runs for, so a scenario works for any logged-in Gervimaður.
- **Validation:** scenario file shape is checked with zod. Invalid files log a warning and are ignored. A selected scenario id that does not exist logs a warning with the available ids.
- **Guard:** off in production, staging and dev (`isRunningOnEnvironment`). The selection file is the opt-in.
- **Examples:** `libs/application/templates/hms/housing-benefits/mocks/` (`no-registry-data`: registry failure; `eligible-tenant`: user profile, registry, rental agreement, domicile residents, tax return).
- **Code:** `apps/application-system/api/src/app/modules/application/tools/applicationMockScenarios.service.ts` (+ spec).

How to use: `node scripts/application-dev.mjs mock set HousingBenefits eligible-tenant`, then start an application of that type. Or edit `/tmp/island-application-mocks.json` by hand: `{ "HousingBenefits": "eligible-tenant" }`.

CLI (edits the selection file directly, no API needed; `set` validates that the scenario exists):
- `mock list`: all scenarios, active ones marked `*`
- `mock set <applicationType> <scenarioId>`
- `mock clear [<applicationType>]`: remove the selection (all types if none given); the scenario files are untouched
- `mock show`: file path and active selections

### 3. Act as another party (commit `6db66298cf`)

A local-only controller plus CLI to drive steps another party normally performs (agency approval etc).

- **Enable:** `APPLICATION_DEV_TOOLS=true yarn dev application-system-form` (variable is inherited by the API process). Off unless set, and never in production/staging/dev. The controller is only registered when enabled, re-checks per request, and is excluded from the OpenAPI schema.
- **Endpoints:** `GET /dev/applications/:id/actors` lists who can act in the current state (candidates: applicant, assignees, `InstitutionNationalIds`; each with role and permitted events). `POST /dev/applications/:id/events {event, asNationalId?}` sends the event as that party. If `asNationalId` is omitted, it is picked automatically when exactly one actor can send the event.
- **Behaviour:** skips auth, scope and delegation checks. Keeps the permitted-event check (`validateIncomingEvent`) and runs the normal `changeState` (onExit, transition, onEntry, persist). Does not accept answers.
- **CLI:** `node scripts/application-dev.mjs actors <applicationId>` and `... send <applicationId> <EVENT> [--as <nationalId>]`. API url from `APPLICATION_API_URL` (default `http://localhost:3333`).
- **Code:** `apps/application-system/api/src/app/modules/application/dev/` (+ spec), `scripts/application-dev.mjs`.
- **Verified manually (30.11.2026):** listing actors and sending the approval event both work.

## Decisions

- **D1: Priority is #1 (mock externalData).** #2 and #3 have similar pain and come after.
- **D2: Dev feature only, configured with JSON files. Not Contentful.**
- **D3: Local is the priority; shared dev environment is secondary** (not built).
- **D4: Mocks are shareable between teams as named scenarios** (e.g. "normal user", "no license", "under 18"), so a team without domain knowledge can pick one.
- **D5: Main goal is to get through an unfamiliar application's flow quickly**, not exact fidelity.
- **D6: Replace mode** (the real call is skipped).
- **D7: TS-checked JSON.** JSON scenario files; shape validated today, payloads not yet checked against provider types.
- **D8: Scenarios are selected per application type.**
- **D9: No full restart: scenario and selection files hot reload.**
- **D10: Prototype on `feat/application-mock-scenarios` (from main).**
- **D11 (30.11.2026): Selection file lives outside the repo** (`/tmp/island-application-mocks.json`, override `APPLICATION_MOCKS_FILE`), not in the workspace, so nothing to git-ignore or commit by accident.
- **D12: Act-as skips auth/scope/delegation locally but keeps the permitted-event check.** It needs an explicit `APPLICATION_DEV_TOOLS=true` on top of the environment check.
- **D13: ParentalLeave's old employer flow is not a focus** (v2 is being built). The generic employer assign-token helper is therefore dropped for now.

## Not implemented

- **#2 Snapshot import:** local-only import of sanitized answers and state, rebinding the applicant to the logged-in user. Ideas: import answers and state only (scenarios supply `externalData`), strip file attachments, validate against the current template and report stale state keys. Depends on who owns the sanitization script.
- **Scenario-triggered events:** "when the application enters state X, send event Y" to simulate an agency reply. Deferred.
- **Provider validation under mocks (known limitation):** replace mode skips validation inside the provider. Example: `NationalRegistryV3.nationalRegistry` checks `ageToValidate: 18`, so a mocked `age: 17` does NOT produce the real "must be 18" error. Options considered: (1) make it visible (docs, warning log, hand-written failure scenarios), (2) mock at the source/client level for shared providers so real validation runs (also the route to mocking APIs that do not exist yet and shaping their contract: draft OpenAPI, generate client, mock at the client boundary), (3) both. Left untouched for now.
- **Typed scenario responses:** check `response` against provider return types.
- **Action id discovery:** a helper or startup warning for unknown action ids (a wrong id silently calls the real service).
- **Act-as with answers**, and an assign-token helper for assignee-style steps.
- **Shared dev environment** support, a dev UI for switching scenarios, composable scenarios (base persona plus extras).
- Children custody is not mocked in `eligible-tenant` (still a real call).

## Research notes

### Current mock patterns in the repo (before this work)

- A. In-form mock section; flags stored in `answers`, read by the template-api service (housing-benefits `utils/mock.ts`, parental-leave-v2 `MockDataSubSection`). Gated by `isRunningOnEnvironment('production')`. Leaks flags into submitted data.
- B. Hardcoded fake data (marriage-conditions, inheritance-report, public-debt-payment-plan, ...).
- C. Frontend MSW (`API_MOCKS=true`, `apps/application-system/form/src/mocks`).
- D. Mockoon in front of X-Road (`libs/application/templates/README.md`).

### Data flow

Form `buildExternalDataProvider` -> UI mutation -> `PUT /applications/:id/externalData` -> `TemplateApiActionRunner.callAction` -> `TemplateApiService.performAction` -> per-template service -> external API -> `application.externalData[id]`.

### Framework facts that shape the design (from libs/application/AGENTS.md)

- The client cannot write `externalData` directly; it can only re-run providers in its role's `api` list. An override at `callAction` fits this trust model.
- A failed action is stored at `externalData[<id>]` with `status: 'failure'`; mocks can return both success and failure.
- Actions run with the caller's `auth` and, for assignees, their own `externalDataId`, so `{{nationalId}}` follows the acting user.
- Creating an application runs the initial state's onEntry with event `'SUBMIT'` (relevant to snapshot import).
- Answers deep-merge on the server and `write` lists limit what each role can set, so import should be a privileged dev path rather than a role-checked UPDATE.

### How agencies / other parties act mid-application

No separate institution endpoint, webhook or cron exists. In every template checked, the agency acts through the normal `PUT /applications/:id/submit {event}`. Gate: `mapUserToRole(nationalId, application)` must return a role whose current-state `actions` contain the event. Transition order in `ApplicationActionService.changeState`: old onExit -> xstate transition -> new onEntry -> persist -> history/notifications. The admin portal is read-only.

Approaches found:
1. **Fixed institution national id as role** (most common): u2-certificate, parental-leave v1/v2 (VMST 7005942039), secondary-school (MMS), new-primary-school, all social-insurance-administration templates (TR), hms/rental-agreement, children-residence-change-v2 (Sýslumenn). Variant A also puts the id in `assignees` via an entry action; variant B relies on the by-id role fallback.
2. **Institution id AND assignees** (equality-report, salary-report, OJOI): `shouldBeListedForRole:false`, requiredScopes.
3. **Person assignee via signed token** (not an agency): change-co-owner/operator, accident-notification, new-primary-school guardian, parental-leave employers (`PUT applications/assign`, JWT with nonce).
4. **External system, no events in application-system** (healthcare-work-permit, citizenship, fire-compensation, probably legal-gazette): cannot be simulated this way.
Not checked: estate, inao, financial-aid, driving-license*, other templates.

ParentalLeave: other parent = in `assignees` by entry action, plain link (log in as them). Employer = signed JWT + nonce; mock mode suppresses it, so no dev route exists except forging the token. VMST = external caller as 7005942039. v2 mock `always` guard jumps first-time applications to APPROVED (not change applications / residence grants). v2 dropped v1's `*_ACTION` dead-end states.

Blockers that the act-as tool works around: no fake login for institution ids; DelegationGuard fails for templates without `allowedDelegations` when an actor is present; per-template `requiredScopes`; hidden-from-list templates must be fetched by id. The act-as fake user has an empty authorization token, so a transition that calls a real service as the acting user would fail (agency-side transitions in u2/SIA/parental-leave/new-primary-school barely call external services).

## Constraints and risks

- Mocks and dev tools must be impossible to enable in production (hard guard, not only UI hiding).
- Prod snapshots (#2): personal data may only go into solutions approved for it (Origo AI policy STE-0002 and GDPR). Pseudonymized is not necessarily anonymous. Sanitize before the data reaches any tool.
- A scenario can contradict itself (e.g. `age` vs `birthDate`) and nothing checks it.
- `/tmp` is world-writable on shared Linux machines; the selection file only picks scenario ids that exist in the repo, so the risk is low, but keep it in mind.
