# Employment certificate for government jobs (Starfsvottorð)

## About

Application for an employment certificate for government jobs ("Sækja um starfsvottorð vegna starfa hjá ríkinu") from Fjársýsla ríkisins (the Financial Management Authority). It replaces the legacy form on `leyfisumsokn.island.is`.

The applicant sees the government institutions they have worked for, chooses which of them go on the certificate, can choose to show their trade union, and can add a comment if something is missing or wrong. Fjársýsla ríkisins generates the certificate, stamps it electronically and delivers it to the applicant's Digital Mailbox (Pósthólf). A comment, or a history that can't be issued automatically, goes to Fjársýsla ríkisins staff, who finish the case without asking the applicant again. When staff handle a request, or the API can't take it, it also becomes a ticket in Fjársýsla ríkisins' service desk (Zendesk), created after the API call.

Status: the application calls Fjársýsla ríkisins' API. Deployed environments can't reach it until the X-Road service exists, so for now it only runs locally (see "Running against Fjársýsla ríkisins' API"). It is behind the feature flag `isEmploymentCertificateApplicationEnabled`.

- [Template-api-module](https://github.com/island-is/island.is/blob/main/libs/application/template-api-modules/src/lib/modules/templates/fjs/employment-certificate)
- [API client](https://github.com/island-is/island.is/blob/main/libs/clients/fjs/employment-certificate)

## URLs

- [Local](http://localhost:4242/umsoknir/starfsvottord)
- [Dev](https://beta.dev01.devland.is/umsoknir/starfsvottord)
- [Production](https://island.is/umsoknir/starfsvottord)

## States

```mermaid
stateDiagram-v2
    [*] --> Prerequisites
    Prerequisites --> Draft: SUBMIT
    Draft --> Completed: SUBMIT (201 sent_to_mailbox)
    Draft --> Processing: SUBMIT (202 processing)
    Draft --> Closed: SUBMIT (202 closed)
    Draft --> Processing: SUBMIT (API failed, ticket created)
    Draft --> SubmissionFailed: SUBMIT (error)
    SubmissionFailed --> Draft: EDIT (only after 409 preview_changed)
    SubmissionFailed --> Completed: SUBMIT
    SubmissionFailed --> Processing: SUBMIT
    SubmissionFailed --> Closed: SUBMIT
```

The submit action runs when the applicant leaves the draft (`onExit`, `throwOnError: false`), and its result decides the next state. A failed submit needs its own state: if no transition matched, the application would stay in draft and the form would go back to the first screen without an error.

| State              | Overview status | Lifecycle (placeholder until retention is agreed) |
| ------------------ | --------------- | ------------------------------------------------- |
| `prerequisites`    | draft           | ephemeral                                         |
| `draft`            | draft           | pruned after 2 days                               |
| `submissionFailed` | draft           | pruned after 30 days, can't be deleted            |
| `completed`        | completed       | pruned after 90 days                              |
| `processing`       | completed       | pruned after 90 days                              |
| `closed`           | rejected        | pruned after 90 days                              |

### Prerequisites (Gagnaöflun)

- `NationalRegistryV3UserApi`: name and national ID
- `UserProfileApi`: email
- `EmploymentEligibilityApi`: `GET /employment-history/eligibility`. Fails with "Engar upplýsingar fundust" when the applicant has no history, so they can't continue. Not stored.

### Draft

- **Persónuupplýsingar:** name, national ID and email, all read-only. The email comes from the user profile, which has verified it, and may be empty; its format isn't checked again, because the applicant couldn't correct it here. A box links to Mínar síður for changing it.
- **Starfsferill:**
  - The custom field `EmploymentHistory` fetches the history with `EmploymentHistoryPreviewApi` every time the screen opens, without storing it. It shows one row per institution with a checkbox (cards on mobile), all ticked by default. At least one must stay ticked.
  - The answers keep `previewVersion` and the ticked `institutionIds`. When the history is fetched again, only IDs still in it are kept.
  - `includeUnion` (checkbox) and an optional `comment` (at most 4,000 characters).
  - If the history can't be fetched, submitting is blocked, and the screen offers a retry and the support email.

### Submission failed

"Reyna aftur" sends the same answers again, because a retry reuses the idempotency key. Only after `409 preview_changed` does the applicant go back to the history ("Skoða starfsferil") instead.

A failed retry doesn't throw either. The application stays in this state, and the form fetches it again (`refetchApplicationAfterSubmit`), so the screen shows the latest result. With `throwOnError: true` the form would only show a toast and keep the old screen: after a `409 preview_changed` on a retry, "Skoða starfsferil" would not appear until the page was reloaded.

The submit action maps the API's answers to the statuses the template acts on (see "Service desk ticket" for the tickets):

| API answer (after one retry on a 5xx or no answer)              | Ticket                      | Template API error | Screen                                      |
| --------------------------------------------------------------- | --------------------------- | ------------------ | ------------------------------------------- |
| `201`/`202`, `manualProcessing: false`                          | none                        | none               | Completed, Processing or Closed             |
| `201`/`202`, `manualProcessing: true`                           | created, with the case ID   | none               | Completed, Processing or Closed             |
| `201`/`202`, `manualProcessing: true`                           | failed twice                | `502`              | Submission failed                           |
| `409 preview_changed`                                           | none                        | `409`              | Submission failed, with "Skoða starfsferil" |
| Any other `4xx` (`400`, `401`, `404`, `409` without a code, …)  | none                        | `502`              | Submission failed                           |
| Not configured                                                  | none                        | `503`              | Submission failed                           |
| `5xx`, no answer (network error, timeout) or an unusable answer | created, with the error     | none               | Processing                                  |
| `5xx`, no answer or an unusable answer                          | failed twice                | `502`              | Submission failed                           |
| any, when a ticket is needed and no sender is configured        | none (deployed environment) | `503`              | Submission failed                           |

In the applications overview, a failed application looks like any draft ("Umsókn í vinnslu hjá þér" with a progress bar): the platform shows no pending action or history on cards of draft-status states (`libs/application/ui-components/src/components/ApplicationCard/utils/history.tsx`).

Unlike a draft, a failed application is kept for 30 days, can't be deleted, and its answers can't be changed. The request may have reached Fjársýsla ríkisins anyway: when the API accepted the case but the ticket failed, only a retry in this state creates the ticket staff need, and the API replays the case for the same key and body. So the screen says that sending wasn't completed and that it is safe to try again, not that the application wasn't received. The module logs such a failure as an error, with the case ID.

### Completed, processing and closed

- **Completed:** the certificate is in Pósthólf. The screen links to Pósthólf (`/minarsidur/postholf`).
- **Processing:** "Umsókn móttekin – í vinnslu", or "– athugasemd í yfirferð" with the comment when there is one. The same screen shows when the API failed but staff got a ticket. The application doesn't check the status again, so the state is final.
- **Closed:** "Yfirferð lokið – ekki hægt að gefa út vottorð". Only returned when a key is replayed for a case staff have closed.

## External services

Fjársýsla ríkisins' employment-certificate API (v4.0.0), through X-Road once the connection exists. The client is `@island.is/clients/fjs/employment-certificate`. Every call is made as the applicant: the application-system API exchanges the applicant's token for one with the scope `@fjs.is/starfsvottord` (its IAS client, `@island.is/clients/application-system`, must have that scope), and the API reads the person from the token.

| Template API action           | API call                                                                                             | Stored                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `getEmploymentEligibility`    | `GET /employment-history/eligibility`                                                                | No                                    |
| `getEmploymentHistoryPreview` | `GET /employment-history/preview`                                                                    | No                                    |
| `submitApplication`           | `POST /employment-history/requests` (`previewVersion`, `institutionIds`, `includeUnion`, `comment?`) | `caseId`, `deliveryStatus`            |
| `submitApplication`, ticket   | `GET /employment-history/preview`, then milli-mála `POST /v1/tickets/create`                         | `ticketId`, only after an API failure |

`submitApplication` sends the application's ID as the `Idempotency-Key`, so every retry of an application returns the same case. It logs the case ID, ticket ID, delivery status and `manualProcessing`, never the comment. The application controller audits the submit and adds the application ID to every log line. `manualProcessing` isn't stored, because the applicant can read what is stored, and the API says it must never be shown to them. For the same reason, the ticket ID isn't stored when the API accepted the request: a ticket next to a case would give the flag away. It is stored only after an API failure, where it is what makes the request count as accepted.

The calls between the application and the services:

```mermaid
sequenceDiagram
    actor Applicant
    participant Form as Application form
    participant API as Application-system API
    participant FJS as Fjársýsla ríkisins' API
    participant MM as milli-mála (Zendesk)

    Note over Applicant,FJS: Gagnaöflun
    Applicant->>Form: Confirms the data collection
    Form->>API: getEmploymentEligibility
    API->>FJS: GET /employment-history/eligibility
    FJS-->>API: hasEmploymentHistory
    alt no history
        API-->>Form: 400 "Engar upplýsingar fundust" (blocked)
    else history
        API-->>Form: eligible
    end

    Note over Applicant,FJS: Starfsferill (every time the screen opens)
    Form->>API: getEmploymentHistoryPreview
    API->>FJS: GET /employment-history/preview
    FJS-->>API: previewVersion, institutions
    API-->>Form: history (shown, not stored)
    Applicant->>Form: Ticks institutions, union, optional comment

    Note over Applicant,MM: Submit
    Applicant->>Form: Senda umsókn
    Form->>API: SUBMIT → submitApplication
    API->>FJS: POST /employment-history/requests (Idempotency-Key = application ID)
    alt 201/202, manualProcessing: false
        FJS-->>API: caseId, deliveryStatus
        API-->>Form: Completed, Processing or Closed
    else 201/202, manualProcessing: true
        FJS-->>API: caseId, deliveryStatus
        API->>FJS: GET /employment-history/preview (institution names)
        API->>MM: POST /v1/tickets/create (case ID)
        MM-->>API: ticketId
        API-->>Form: Completed, Processing or Closed
    else 5xx, no answer or an unusable answer, after one retry with the same key
        API->>FJS: GET /employment-history/preview (institution names; not after no answer)
        API->>MM: POST /v1/tickets/create (error, Idempotency-Key)
        MM-->>API: ticketId
        API-->>Form: Processing
    else 409 preview_changed
        FJS-->>API: 409
        API-->>Form: Submission failed, "Skoða starfsferil"
    else other 4xx, or a needed ticket fails twice
        API-->>Form: Submission failed, "Reyna aftur"
    end
```

### Service desk ticket

Staff get a ticket in Fjársýsla ríkisins' brand of Digital Iceland's Zendesk, through Digital Iceland's **milli-mála** gateway (`POST https://milli-mala.tooling.island.is/v1/tickets/create`, maintained by Vertis), in two cases:

- **The API accepted the request and answered `manualProcessing: true`** (a comment, or a problem in the chosen institutions, such as a negative employment percentage). The ticket carries the case ID.
- **The API call failed after its retry** with a `5xx`, no answer or an unusable answer. The request may or may not have reached the API, so the ticket carries the error (status, `code`, `requestId`) and the idempotency key, and staff check for a case. The applicant sees the processing screen. A `4xx` creates no ticket.

The submit action fetches the history again for the institutions' names, which aren't stored. It doesn't when the API just gave no answer, and if the fetch fails, the ticket lists only the IDs. A ticket is tried twice; only a `5xx` or no answer is retried. If the ticket can't be created, the submit fails.

The GraphQL API stops waiting for the submit after 60 s, and the applicant would see an error although the server carried on. So the submit keeps to a budget of 50 s: the steps that can be left out (the API retry, the history fetched again, the ticket retry) only run when they can still finish within it. With the client's default timeout of 20 s and the ticket's 10 s, a hanging API takes at most about 50 s: the call, its retry and one ticket attempt. Keep `XROAD_FJS_EMPLOYMENT_CERTIFICATE_TIMEOUT` at 40 s or less, so that the call and one ticket attempt still fit. "Reyna aftur" is then safe: the API replays the case for the same key, and the gateway returns the ticket it already created for the same `Idempotency-Key` and body (for 2 hours). The module derives that key from the application ID and a hash of the ticket body.

The ticket (`template-api-modules/.../fjs/employment-certificate/ticket`):

- **Requester:** the applicant (name from the National Registry, email from the user profile). Without an email, the gateway's own user.
- **Content:** an internal note, so Zendesk never emails the kennitala or the comment to the requester. It has the application ID (= `Idempotency-Key`), the case ID or the error, name, kennitala, email, the chosen institutions, the union choice and the comment, all HTML-escaped. The texts are Icelandic, for staff.
- **Subject:** `Starfsvottorð – handvirk yfirferð – <case ID>` or `Starfsvottorð – beiðni barst ekki – <application ID>`, with `[TEST]` in front outside production.
- **Tags:** `island_is`, `starfsvottord`, `starfsvottord_handvirk` or `starfsvottord_villa`, and `starfsvottord_env_<environment>`. No group, form or custom fields: Fjársýsla ríkisins' Zendesk admins can route by tag, and can ask for fields later.

Configuration (application-system API):

| Variable                                     | Where                            | Value                                                                                                         |
| -------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `FJS_EMPLOYMENT_CERTIFICATE_TICKET_API_KEY`  | Secret (SSM)                     | The gateway's `X-Api-Key` for Fjársýsla ríkisins. Sandbox outside prod.                                       |
| `FJS_EMPLOYMENT_CERTIFICATE_TICKET_BRAND_ID` | Secret (SSM)                     | Fjársýsla ríkisins' brand in the Zendesk the key belongs to.                                                  |
| `FJS_EMPLOYMENT_CERTIFICATE_TICKET_ENV`      | Infra (`dev`, `staging`, `prod`) | Subject prefix and environment tag. Unset in a local run (`local`).                                           |
| `FJS_EMPLOYMENT_CERTIFICATE_TICKET_URL`      | Local only                       | Overrides the gateway's URL, for example to point at a fake gateway. Ignored when `NODE_ENV` is `production`. |

Without the key or the brand, a local run skips the ticket and logs a warning; a deployed environment fails the submit with `503`. For a local run with the sandbox, put both values in your git-ignored `.envrc.private` (direnv loads it after `.env.secret`) and restart `yarn dev`. Never commit them.

## Running against Fjársýsla ríkisins' API

Until the X-Road service exists, a local run calls the API directly. That needs network access to the API (Fjársýsla ríkisins allows specific addresses only) and its base URL in the environment of the application-system API, set before starting it. Don't commit the URL.

```bash
export FJS_EMPLOYMENT_CERTIFICATE_DIRECT_URL=<base URL of the API>
yarn dev application-system-form
```

The direct URL is ignored when `NODE_ENV` is `production`, so deployed environments only use X-Road. Without a base URL, or when the API refuses the call, the screens show the "service unavailable" state. The API module logs the status, error code and request ID of a failed call.

## Test users

Digital Iceland's fake persons (Gervimenn). Refer to them by name, never by national ID. In Fjársýsla ríkisins' test data:

- **Gervimaður Ameríka:** a valid history; the certificate should be delivered automatically.
- **Gervimaður Evrópa:** a negative employment percentage; the request goes to staff (`processing`).
- **Gervimaður Afríka:** no history; the eligibility check blocks the application.

## Decisions

- **Individuals only, no delegations.** The API only takes a person's own IAS token. Decided by Fjársýsla ríkisins, 06.11.2026.
- **The history is fetched for display and never stored.** Only `previewVersion` and the ticked institution IDs are saved; the API binds the request to the version the applicant saw. Decided by Fjársýsla ríkisins and the development team, 06.11.2026.
- **The email is read-only and optional.** It comes from the user profile, and a changed email would need verification on Mínar síður. It isn't sent to Fjársýsla ríkisins' API; it only goes into the service-desk ticket, as the requester's email. Decided by the development team after a meeting with Fjársýsla ríkisins, 13.11.2026.
- **No history blocks the application at data collection.** `GET /eligibility` runs before the application screens, as the API asks. Decided by Fjársýsla ríkisins, 13.11.2026.
- **Institution selection.** All institutions are ticked by default; at least one must stay ticked, because the API rejects an empty list. Decided by Fjársýsla ríkisins, 13.11.2026.
- **The trade union is optional.** Unticked by default; the union names appear only on the PDF and never in island.is. Decided by Fjársýsla ríkisins, 13.11.2026.
- **Optional comment.** A plain text area of at most 4,000 characters; a comment sends the application to manual review. It is never logged. Decided by Fjársýsla ríkisins, 13.11.2026.
- **No status pages, no status refresh and no re-approval.** The result screen shows the submit answer and nothing more; staff finish manual cases without asking the applicant again. Decided by Fjársýsla ríkisins, 13.11.2026.
- **Processing counts as completed in the applications overview, and closed as rejected.** Since the status is never checked again, an "in progress" card would stay until the application is pruned. Decided by the development team, 13.11.2026.
- **Applications stay listed.** Earlier applications appear at `/umsoknir/starfsvottord` and in the applications overview on Mínar síður, as the platform does by default. Decided by the development team, 13.11.2026.
- **A failed submit is retried with unchanged answers.** The API answers `409` when the same idempotency key comes with a different body, so going back to the history is only offered after `409 preview_changed`. Decided by the development team, 13.11.2026.
- **When the history lookup fails, the applicant is blocked.** The screen offers a retry and the support email; the design also proposes letting the applicant continue, which isn't decided. Decided by the development team, 09.11.2026.
- **The API comes first, then the service desk.** A ticket is created when the API answers `manualProcessing: true` (with the case ID), or when the API fails after its retry with a `5xx` or no answer (with the error and the idempotency key). A `4xx` creates no ticket. Only `5xx` and no answer are retried, with the same key, and a `202` counts as success. Decided by Fjársýsla ríkisins, 03.12.2026; it replaces "the ticket first, for comments only" (01.12.2026).
- **A ticket that can't be created fails the submit,** also when the API already accepted the request. The applicant retries, and both the API and the gateway return what they already created. Decided by the development team, 04.12.2026.
- **A failed submit is kept for 30 days and can't be deleted,** because the request may have reached Fjársýsla ríkisins and only a retry creates the missing ticket. Decided by the development team, 08.12.2026.
- **Tickets go through Digital Iceland's milli-mála gateway,** not straight to Zendesk. It holds the Zendesk credentials; we only send its `X-Api-Key`. Set up by Digital Iceland, 04.12.2026.
- **Duplicate tickets are rare.** The gateway returns the original ticket for the same `Idempotency-Key` and body for 2 hours. A retry after more than 2 hours, or with different content (such as another error), creates a second ticket. Decided by the development team, 04.12.2026.
- **The ticket content is our proposal.** Subject, tags, internal note and no form or custom fields; Fjársýsla ríkisins can change them. Decided by the development team, 04.12.2026.
- **The success screen opens Pósthólf, not the document.** The `documentId` the API returns isn't the mailbox's document ID, so it isn't stored. Found on dev 27.11.2026; confirmed by Fjársýsla ríkisins, 01.12.2026.

## Localization

Translation namespace: `fjs.ec.application` (plus `uiForms.application`). Texts are in `src/lib/messages.ts`; extract them to Contentful with:

```bash
yarn nx run employment-certificate:extract-strings
```

Contentful holds the live texts in both languages, and English is entered there. To change a text:

- **Existing id:** edit the Icelandic and English in Contentful and publish. Then copy the new Icelandic into the `defaultMessage`, which is the fallback and is read by the e2e smoke test. Changing `defaultMessage` alone changes nothing.
- **New or removed id:** run `extract-strings` again, then add the English in Contentful and publish. A removed id is marked deprecated, not deleted. Renaming an id means removing and adding it, so its English has to be entered again.
- **Text with paragraphs:** end the id with `#markdown` and write the breaks as `\\n\\n`. Without that, extract joins the paragraphs, and Contentful shows a single-line box.
- **Editing a `#markdown` text in Contentful:** that editor saves `'`, `"` and `&` as HTML entities, which the form then shows as written (`can&#39;t`), so type `’` (Option+Shift+]) instead of `'`. Start a new paragraph with one Enter; an empty line in between adds an extra blank line in the form.

## Running unit tests

```bash
yarn test employment-certificate
yarn nx test application-template-api-modules --testPathPatterns=fjs/employment-certificate
```

## Running the e2e smoke test

`apps/system-e2e/src/tests/islandis/application-system/smoke/employment-certificate.spec.ts` logs in as Gervimaður Ameríka (the history is shown, every institution ticked) and Gervimaður Afríka (stopped at data collection). It never submits, because every submit creates a real case and mailbox document at Fjársýsla ríkisins.

Locally, start the application against the API as above, then:

```bash
yarn playwright install chromium # once
PORT=4242 yarn system-e2e --project=islandis 'application-system/smoke/employment-certificate'
```

On dev it passes only once the API is reachable through X-Road.
