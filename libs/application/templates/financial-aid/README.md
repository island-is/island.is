# Application Templates Financial Aid

This library was generated with [Nx](https://nx.dev).

## Backend routing

The municipality provider selects `municipalities` (the primary backend) or
`veita` on its first successful fetch. Veita is selected only when
`SI_PUBLIC_FINANCIAL_AID_VEITA_TENANTS` has a tenant for the applicant's
municipality and the `isFinancialAidVeitaEnabled` feature flag is on for the
applicant (targeted by kennitala in ConfigCat). The env var decides which
municipalities are on Veita; the flag decides who gets the Veita flow and can
be turned off without a deploy. If the flag cannot be read, the
municipalities backend is used. The provider persists `backend` and, for Veita, `veitaTenant` in
`externalData.municipality.data`. Subsequent municipality fetches reuse the
successful settings snapshot so a failed refetch cannot erase the pinned route.
Applicant tax data runs after municipality data; spouse tax data,
uploads, submission, and both status screens use the same stored route.

Applications without `backend` use `municipalities`, including applications
created before routing was persisted. Configuration and feature flag changes
only affect new routing decisions; they do not migrate existing applications or attachments.
Keep the selected backend and Veita tenant available for existing applications.

## Decisions

### Additional documents (Veita only)

- Veita moves a submitted application to `additionalDocuments` by sending
  `ADDITIONALDOCUMENTSREQUIRED` to `PUT /applications/:id/submit` with its
  machine client (`VEITA_NATIONAL_ID`, role `veita`). The transition only
  exists for applications on the Veita route; municipalities applications
  never enter the state.
- Veita writes only `answers.additionalDocumentsRequest`:
  `{ message: { is, en } }`. Answers deep-merge, so Veita sends both keys on
  every request (`en: ''` when there is no English). Document types were left
  out on purpose; Veita describes what it needs in the message.
- Each request starts a new round: the template sets
  `additionalDocumentsRequest.requestId` and clears the applicant's
  `additionalDocuments` (`files`, `comment`). Only the applicant uploads, in a
  single uploader, with one comment for all files. There is no overview.
- Leaving the state with `SUBMIT` sends the files to Veita's
  `POST /islandis/documents`
  (`{ municipalityCode, applicationSystemId, comment, files: [{ presignedUrl, type: 'other', fileName }] }`)
  and returns to `submitted`. Veita downloads the files before it responds and
  sets its application back to in progress. A failed delivery keeps the
  applicant in the state. Veita notifies the applicant.
- The spouse keeps a read-only role in the state, with a short notice that
  the applicant is asked for documents. The request message is not shown to
  the spouse.
- The missing files `EDIT` in `submitted` is closed for the Veita route; this
  state replaces it.

### Approved and rejected (Veita only)

- Veita sends `APPROVE` or `REJECT` to `PUT /applications/:id/submit` with
  its machine client. Both are only possible from `submitted` on the Veita
  route, and `approved` and `rejected` are terminal.
- With `REJECT`, Veita writes `answers.rejection`: `{ message: { is, en? } }`,
  the counsellor's reason. Same format as the additional documents request,
  but English is optional (the viewer's language, falling back to
  Icelandic). The state is terminal, so no stale value can survive a merge.
  Veita sends no answers with `APPROVE`.
- The rejected screen: an alert naming the month applied for (the month the
  application was created, UTC), the reason, the rules link and the old
  flow's appeal text, plus the municipality's links. The approved screen is
  static. The spouse gets a short text without the reason. Built with core
  fields only.
- Both states keep `ONE_MONTH` pruning from state entry, like `submitted`.

### Existing application (Veita only)

- The current application provider asks Veita
  (`GET /islandis/applicationExists`) whether the applicant already has an
  application with the municipality in the current period. If so, the
  applicant is stopped at the prerequisites with
  `serviceErrors.existingApplication`. There is no application to show them,
  so unlike the municipalities flow they are not moved to `submitted`.
- If Veita cannot answer, the applicant is stopped with a service error and
  can retry (fail closed).
- The spouse is not checked yet.
- Only one draft is allowed (`allowMultipleApplicationsInDraft: false`, both
  flows), so two drafts cannot both pass the check. This only hides the
  new application button.

### Pruning

- Unsubmitted applications (`draft`, `prerequisitesSpouse`, `spouse`) are
  pruned at 00:00 UTC on the first day of the month after they were created,
  in both flows, because aid is granted per month and a new month needs a new
  application with fresh data.
- `submitted` and `additionalDocuments` keep `ONE_MONTH` from state entry.

## Running unit tests

Run `nx test application-templates-financial-aid` to execute the unit tests via [Jest](https://jestjs.io).
