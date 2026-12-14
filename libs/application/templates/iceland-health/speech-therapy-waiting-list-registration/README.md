# Speech therapy waiting list registration

## Description

Application for guardians of a child on Sjúkratryggingar Íslands' (Icelandic Health Insurance) waiting list for speech therapy. The guardian either confirms the child's place on the waiting list and chooses preferences for the therapy, or declines the place.

The application is gated behind the `isSpeechTherapyWaitingListRegistrationEnabled` feature flag. Keep it off in staging and production (see [Decisions](#decisions)).

## URLs

- [Local](http://localhost:4242/umsoknir/skraning-a-bidlista-talmeinathjalfunar)
- [Dev](https://beta.dev01.devland.is/umsoknir/skraning-a-bidlista-talmeinathjalfunar)
- [Production](https://island.is/umsoknir/skraning-a-bidlista-talmeinathjalfunar)

## Clients and template-api-modules

- [Client](../../../../clients/icelandic-health-insurance/speech-therapy)
- [Template-api-module](../../../template-api-modules/src/lib/modules/templates/iceland-health/speech-therapy-waiting-list-registration)

## Integrations

### Sjúkratryggingar

Calls go through X-Road to Sjúkratryggingar's `speech` service (`IS-DEV/GOV/10007/SJUKRA-Protected/speech` in dev). Only the `/v1/digital-iceland` endpoints are used:

| Endpoint                                             | Used for                                                   |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| `GET /v1/digital-iceland/entries/{kennitala}/verify` | Checks whether a child is awaiting the guardian's approval |
| `GET /v1/digital-iceland/languages`                  | Language options                                           |
| `GET /v1/digital-iceland/available-locations`        | Location options                                           |
| `GET /v1/digital-iceland/speech-pathologists`        | Speech pathologist options                                 |
| `GET /v1/digital-iceland/rejection-reasons`          | Reasons for declining                                      |
| `PUT /v1/digital-iceland/entries/{kennitala}`        | Accepts the waiting list entry with the chosen preferences |
| `PUT /v1/digital-iceland/entries/{kennitala}/reject` | Declines the waiting list entry                            |

Every call needs both (confirmed by Sjúkratryggingar, 12.11.2026):

- a token with the `@sjukra.is/speech-waiting-list` scope, from token exchange
- an `ApiKey` header, read from `XROAD_HEALTH_INSURANCE_SPEECH_THERAPY_API_KEY`

The key is sent as a static header, not through the generated client's `apiKey` configuration, which would also put it in the query string.

`verify` returns `204` when the child is on the waiting list and the user is the child's guardian, `404` when the child has no entry awaiting approval (not on the waiting list, or already answered), and `403` when the user is not the child's guardian.

### Þjóðskrá

The applicant's children are fetched from Þjóðskrá (`childrenCustodyInformation`). Only the child's kennitala and name are stored, in external data and on the child screen.

## States

```mermaid
stateDiagram-v2
    [*] --> Prerequisites
    Prerequisites --> Draft: SUBMIT
    Draft --> Completed: SUBMIT

    classDef applicant fill:#cfe2ff,stroke:#3d8bfd,color:#0a2a5e
    classDef success fill:#d1e7dd,stroke:#198754,color:#0f5132

    class Prerequisites applicant
    class Draft applicant
    class Completed success
```

### Prerequisites

Uses `EphemeralStateLifeCycle`: the application is not listed on Mínar síður and is pruned 24 hours after it enters this state.

Fetches the applicant's children from Þjóðskrá and keeps only those that `verify` reports as awaiting approval. Also fetches the lists of languages, locations, speech pathologists and rejection reasons from Sjúkratryggingar. The applicant then selects a child.

An applicant with no child awaiting approval is stopped in this step with the error "Ekkert barn bíður samþykkis".

The applicant is also stopped here if Sjúkratryggingar returns no languages, no locations or no rejection reasons, because accepting requires at least one language and one location, and declining requires a reason. This stops the applicant whichever answer they intend to give. An empty speech pathologist list does not stop the applicant, because choosing a speech pathologist is optional.

If `verify` fails for any child with a status other than `403` or `404`, or any of the option lists fails to load, the whole step fails with "Ekki tókst að sækja upplýsingar til Sjúkratrygginga. Vinsamlegast reynið aftur síðar." They can retry. The step does not show the children that did verify, because a missing child would look as if it were not on the waiting list.

### Draft

Uses `DefaultStateLifeCycle`: the application is listed on Mínar síður and is pruned 30 days after it enters this state.

The applicant reviews the child's information and chooses whether to keep the child's place on the waiting list.

- If yes, the applicant chooses preferences:
  - languages (at least one is required)
  - locations (at least one is required)
  - a speech pathologist (optional; choosing one requires confirming that the wait can be longer)
  - remote therapy
- If no, the applicant chooses a reason for declining from Sjúkratryggingar's rejection reasons.

### Completed

Uses `DefaultStateLifeCycle`: the application is listed on Mínar síður and is pruned 30 days after it enters this state.

On entry, the application is sent to Sjúkratryggingar. The waiting list entry is accepted with the chosen preferences, or rejected with the chosen reason. An acceptance without at least one language and one location, or with a chosen speech pathologist but no confirmation that the wait can be longer, is not sent. Nothing is sent unless the applicant has confirmed that the information is correct.

These answers are checked again on submit, because each request is validated only against the answers it carries.

Only a child that `verify` approved in the prerequisites step is sent. The kennitala is taken from the verified children in external data, not from the answers.

If the call to Sjúkratryggingar fails, the application stays in draft. A `404` (the entry is no longer awaiting the applicant's approval, for example because the other guardian has already answered, see [Decisions](#decisions)) or a `403` (the applicant is no longer the child's guardian) shows "Ekki er hægt að senda svar", which tells the applicant that the child is no longer awaiting their approval and that they can delete the application.

Any other failure shows "Ekki tókst að sækja upplýsingar til Sjúkratrygginga. Vinsamlegast reynið aftur síðar."

## Decisions

- **One guardian's answer is enough.** There is no assignee step for the other guardian. The first answer, accept or reject, is final: after it, `verify` and both `PUT`s return `404` for the other guardian, so the other guardian cannot submit and a later answer cannot override the first (confirmed by Sjúkratryggingar, 12.11.2026; confirmed again 24.11.2026).
- **No guardian contact information.** Sjúkratryggingar do not need it, so the application has no guardians section and does not fetch the applicant's details from Þjóðskrá or the user profile (decided 16.11.2026). The Þjóðskrá item stays on the consent screen because the children are still fetched from Þjóðskrá.
- **The child's own municipality is not sent as a location.** The applicant chooses every location (decided 12.11.2026).
- **The speech pathologist list is not filtered by the chosen locations** (decided 12.11.2026).
- **Dev only.** Only the dev environment is connected to Sjúkratryggingar, so the feature flag stays off in staging and production until they connect those environments (12.11.2026).

## Setup

See the [application-system](../../../../../apps/application-system/README.md) setup on how to get started. In addition, run `yarn get-secrets application-system-api` to fetch the secrets, including the Sjúkratryggingar API key (`XROAD_HEALTH_INSURANCE_SPEECH_THERAPY_API_KEY`).

If token exchange fails with `invalid_scope`, check that the local IDS client `@island.is/clients/dev` has the `@sjukra.is/speech-waiting-list` scope in the dev IDS admin portal.

## Localisation

All localisation can be found on Contentful.

- [Speech therapy waiting list registration translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/stwlr.application)
- [UI forms translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/uiForms.application)
- [Application system translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/application.system)

When adding new text strings to the messages files, sync them to Contentful:

```bash
yarn nx run application-templates-speech-therapy-waiting-list-registration:extract-strings
```

For more info see [message extraction](../../../../localization/README.md#message-extraction).

## Test users

Sjúkratryggingar has added the following gervimenn to their endpoints. Log in as one of the guardians to start an application for the child.

| Role     | Name                        | Kennitala   |
| -------- | --------------------------- | ----------- |
| Child    | Sabah ÞÍ Sveinsdóttir       | 310318-1400 |
| Guardian | Einar Ingi ÞÍ Enesson Cogic | 190383-1489 |
| Guardian | Ljósbrá ÞÍ Lulic            | 290783-1439 |

Once one guardian has submitted, the child is no longer awaiting approval. Ask Sjúkratryggingar to put the child back on the waiting list before testing again.

## Running unit tests

The unit tests are in the template API module:

```bash
yarn test application-template-api-modules --testFile=libs/application/template-api-modules/src/lib/modules/templates/iceland-health/speech-therapy-waiting-list-registration
```

## Code owners and maintainers

- [Deloitte](https://github.com/orgs/island-is/teams/deloitte)
