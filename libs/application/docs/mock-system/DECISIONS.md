# Application system: global dev mock system

Status: BRAINSTORM (not committed to any design). Last updated: 27.11.2026

## Problem

Testing applications needs very specific user data owned by agencies (children, age, licenses such as a medical license from Landlæknir). "Gervimenn" often lack that data and getting it added can take days or weeks.

Three distinct pain points:

1. **Mock externalData**, preferably without per-template work.
2. **Recreate application state** from sanitized prod data.
3. **Mid-application approvals** by another user or an agency.

## Current state (from code scan)

- Chain: form `buildExternalDataProvider` -> UI mutation -> `PUT /applications/:id/externalData` -> `TemplateApiActionRunner.callAction` -> `TemplateApiService.performAction` -> per-template service -> external API -> `application.externalData[id]`.
  - `apps/application-system/api/src/app/modules/application/tools/templateApiActionRunner.service.ts`
  - `libs/application/template-api-modules/src/lib/modules/template-api.service.ts`
- Existing mock patterns (inconsistent):
  - A. In-form mock section; flags stored in `answers`, read by the template-api service (housing-benefits `utils/mock.ts`, parental-leave-v2 `MockDataSubSection`). Gated by `isRunningOnEnvironment('production')`.
  - B. Hardcoded fake data (marriage-conditions, inheritance-report, public-debt-payment-plan, ...).
  - C. Frontend MSW (`API_MOCKS=true`, `apps/application-system/form/src/mocks`).
  - D. Mockoon in front of X-Road (`libs/application/templates/README.md`).
- Assignees: `PUT applications/assign` with signed token. No dev bypass.
- No import tool for arbitrary application state. Admin controller is read-only. Only a minimal old seeder exists.
- Application type settings (this branch) are CMS-backed and read-only; precedent for non-dev configuration via Contentful.

## Ideas

| # | Idea | Solves | Notes |
|---|------|--------|-------|
| I1 | Server-side override at `callAction`, keyed by (nationalId, action/externalDataId) -> response | #1 | Global, no template changes. Needs a store (file, DB, or Contentful?) and a dev UI or CLI. |
| I2 | Standardize pattern A into a shared helper | #1 | Less invasive but still per-template work. |
| I3 | Dev-only snapshot import endpoint (POST sanitized JSON -> application) | #2 | Sanitization lives in a separate script. Non-prod only. |
| I4 | Dev actions panel: force state event, simulate agency callback, inject externalData | #3 | State machine already has events; expose them behind a dev guard. |
| I5 | Mock at HTTP boundary of generated OpenAPI clients | #1 | Most global, hardest. Overlaps with Mockoon (D). |

## Open questions

- Override mode: **replace** the real call entirely, or **overlay** (run the real call, then patch fields)? Overlay keeps real data where it exists but still fails when the agency is unreachable.
- Format: JSON (simple, shareable) or TS (typed against provider return types, catches drift)?
- Selection: one global active scenario, per application type, or per user (national ID)? Should a scenario also be switchable at runtime from a dev UI/endpoint?
- Should scenarios be able to compose (e.g. base "normal user" + "has child")?

- Where should mocking live: client, template-api-module, or HTTP boundary? (leaning I1, `callAction`)
- Who controls mocks: developers (file/config) or testers (UI)?
- Environments: local only, or shared dev too? (dev needs strict safeguards, never prod)
- Snapshots: who owns the sanitization script? Is a non-prod import endpoint acceptable?
- Global for all templates, or opt-in with a per-provider mock-shape contract?

## Framework facts that shape the design (from libs/application/AGENTS.md)

- The client cannot write `externalData` directly; it can only re-run providers in its role's `api` list. An override at `callAction` therefore fits the existing trust model, while a "write externalData" dev endpoint would be a new bypass and needs a hard non-prod guard.
- A failed action is stored at `externalData[<id>]` with `status: 'failure'`; a mock layer should be able to return both success and failure shapes (useful for testing error paths).
- Actions run with the caller's `auth` and (for assignees) with their own `externalDataId`, so overrides need to be keyed by the acting user's national ID, not only the applicant's.
- Creating an application runs the initial state's onEntry with event `'SUBMIT'`; snapshot import (I3) must decide whether to run or skip onEntry.
- Answers deep-merge on the server, and `write` lists limit what each role can set, so import should be a privileged dev path rather than going through role-checked UPDATE.
- Delegations need `allowedDelegations`; overrides should respect the subject/actor split.

## Constraints and risks

- Mocks must be impossible to enable in production (hard guard, not only UI hiding).
- Prod snapshots: personal data may only go into solutions approved for it (Origo AI policy STE-0002 and GDPR). Pseudonymized is not necessarily anonymous. Sanitize before the data reaches any tool.
- Mock flags in `answers` (pattern A) leak into submitted data; avoid for the new design.

## Decisions

- **D1 (27.11.2026): Priority is #1 (mock externalData).** #2 and #3 come later and are lower priority (similar pain, equal weight).
- **D2: Dev feature only, configured with JSON/config. Not Contentful.**
- **D3: Local is the priority; shared dev environment is secondary.**
- **D4: Mocks must be shareable between teams as named scenarios** (e.g. "normal user", "no license", "under 18"), so a team without domain knowledge can pick one instead of crafting data.
- **D5: Main goal is to get through an unfamiliar application's flow quickly**, not exact fidelity.

- **D6: Replace mode** (override returns canned result, real call is skipped).
- **D7: TS-checked JSON** (JSON scenario files, validated against provider types by a test where possible).
- **D8: Scenarios are selected per application type.**
- **D9: Avoid full restart; hot reload of scenario files is wanted** (re-read on change/each call in dev).
- **D10: Prototype on branch `feat/application-mock-scenarios` (from main).**

## Known limitation (27.11.2026, deferred)

Replace mode (D6) skips validation inside the provider. Example: the housing-benefits `NationalRegistryV3.nationalRegistry` action checks `ageToValidate: 18` after fetching, so a mocked `age: 17` does NOT trigger the real "must be 18" error. Mocks can therefore give false confidence about provider-side validation.
Options considered: (1) make it visible (docs, warning log, hand-written failure scenarios), (2) mock at the source/client level for shared providers so real validation runs, (3) both. Decision: leave untouched for now; revisit later.

## Research: how agencies / other parties act mid-application (#3), 27.11.2026

No separate institution endpoint, webhook or cron exists. In every template checked, the agency acts through the normal `PUT /applications/:id/submit {event}`. Gate: `mapUserToRole(nationalId, application)` must return a role whose current-state `actions` contain the event (`validateIncomingEvent`, can be disabled by flag `applicationSystemDisableEventPermissionCheck`). Transition order in `ApplicationActionService.changeState`: old onExit -> xstate transition -> new onEntry -> persist -> history/notifications. Admin portal is read-only (cannot send events).

Approaches found:
1. **Fixed institution national id as role** (most common): u2-certificate, parental-leave v1/v2 (VMST 7005942039), secondary-school (MMS), new-primary-school, all social-insurance-administration templates (TR), hms/rental-agreement, children-residence-change-v2 (Sýslumenn). Variant A also puts the id in `assignees` via an entry action; variant B relies on the by-id role fallback.
2. **Institution id AND assignees** (equality-report, salary-report, OJOI): `shouldBeListedForRole:false`, requiredScopes.
3. **Person assignee via signed token** (not an agency): change-co-owner/operator, accident-notification, new-primary-school guardian, parental-leave employers (`PUT applications/assign`, JWT with nonce).
4. **External system, no events in application-system** (healthcare-work-permit, citizenship, fire-compensation, probably legal-gazette): cannot be simulated through the application system.
Not checked: estate, inao, financial-aid, driving-license*, other templates.

ParentalLeave specifics (v1 and v2): other parent = in `assignees` by entry action, plain link (login as them). Employer = signed JWT + nonce in `assignNonces`; mock mode (`mock.useMockData`) suppresses the token and email, so there is no dev route except forging the token. VMST = external caller as 7005942039. v2 mock `always` guard jumps first-time applications to APPROVED (not change applications / residence grants). v2 dropped v1's `*_ACTION` dead-end states.

Blockers for local simulation: no fake login for institution ids; DelegationGuard fails for templates without `allowedDelegations` when an actor is present; per-template `requiredScopes`; hidden-from-list templates must be fetched by id. Agency-side transitions in u2/SIA/parental-leave/new-primary-school have almost no template-API side effects, so simulating them is low-risk. Side effects mostly run on the applicant's submit.

### Proposed direction (not decided)
- **Dev "act as" action (local only):** given an application id, (a) list who can act now: candidate ids = applicant + assignees + `InstitutionNationalIds`, run `mapUserToRole` and `getPermittedEventsForRole` for the current state; (b) send a chosen event as that id by calling the same `changeState` path, skipping auth/scope/delegation but keeping the permitted-event check. Covers approaches 1-3 without per-template work.
- **Dev assign-token helper:** create a valid assign token + nonce for the current state (employer step), instead of forging it.
- Optional later: scenario hook "on entering state X, auto-send event Y" to simulate the agency reply.

## Draft design for #1 (proposal; D6-D9 now decided)

- **Scenario** = a named JSON/TS file containing overrides keyed by `actionId` (and optionally `externalDataId`), each returning a success or failure result.
  - Example: `{ "name": "Without license", "overrides": { "DrivingLicenseProvider": { "status": "success", "data": {...} } } }`
- **Where the files live:** co-located with the template that owns the provider (`libs/application/templates/<x>/mocks/*.json`), so domain owners write them and others reuse them. A central registry discovers them.
- **Hook point:** `TemplateApiActionRunner.callAction`. If a scenario is active and has an override for the action, return it instead of calling `performAction`. Hard-disabled when `isRunningOnEnvironment('production')` (and ideally on anything but local/dev).
- **Selection:** a local, git-ignored config file (for example `.application-mocks.local.json`) or env var chooses the active scenario, optionally per application type.
- **Shared actions** such as `nationalRegistry` or `userProfile` get scenarios too ("under 18" overrides the registry result).
