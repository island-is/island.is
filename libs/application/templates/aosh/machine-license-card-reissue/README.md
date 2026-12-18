# Machine License Card Reissue

## Description

The Machine License Card Reissue (Umsókn um prentun vinnuvélaskírteinis á
plastkorti) application allows holders of a work machine license
(vinnuvélaréttindi) to order a reissued plastic license card from
The Administration of Occupational Safety and Health (Vinnueftirlitið, AOSH).
The card can be sent to the applicant's legal domicile or another address.
The license is always available digitally in the island.is app.

## URLs

- [Local](http://localhost:4242/umsoknir/endurutgafa-plastkorts)
- [Dev](https://beta.dev01.devland.is/umsoknir/endurutgafa-plastkorts)
- [Production](https://island.is/umsoknir/endurutgafa-plastkorts)

## Clients and template-api-modules

- [Client](https://github.com/island-is/island.is/tree/main/libs/clients/seminars-ver) (X-Road service `Vinnueftirlitid-Protected/namskeid`)
- [Template-api-module](https://github.com/island-is/island.is/blob/main/libs/application/template-api-modules/src/lib/modules/templates/aosh/machine-license-card-reissue/machine-license-card-reissue.service.ts)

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

Data fetching from National Registry, User profile and AOSH
(`GET /api/WorkMachineLicense`). The applicant can only continue if
`hasLicenseToPurchase` is true. Otherwise the applicant sees an error saying
that they have no rights to order a card for. AOSH requires this, since it
decides who has rights to order a card. A separate error is shown if the data
cannot be fetched from AOSH.

The application is not listed on Mínar síður in this state and is pruned after
24 hours (`EphemeralStateLifeCycle`).

### Draft

The applicant goes through the following screens:

- **Applicant:** name, national ID and address from the National Registry
  (read only), and email and phone number (both required). Changes to email and
  phone number only apply to this application.
- **Delivery method:** the card is sent to the legal domicile or to another
  address.
  - The legal domicile option is disabled when the National Registry has no
    street address or postal code for the applicant, since the card may not be
    deliverable.
  - Another address requires an address and a valid postal code. The recipient
    is optional.
  - Changing the delivery method clears the other address fields.
- **Overview:** applicant information and delivery method.

On submit, `hasLicenseToPurchase` is fetched again before the applicant leaves
this state, since a failed prerequisites check only blocks the applicant in the
browser and the result can be up to 30 days old. If it is false, the applicant
stays in this state and sees the same error as in the prerequisites, and no
order is sent. If AOSH cannot be reached, the applicant also stays in this
state, sees an error and can try again.

The application is pruned after 30 days in this state.

### Completed

On entry, the card order is submitted to AOSH
(`POST /api/WorkMachineLicenseOrderApplication`) with:

- `sendToLegalAddress`: true when the legal domicile is chosen.
- `sendToAddress`: the address, postal code and recipient when another address
  is chosen. When no recipient is given, the applicant's name from the National
  Registry is sent as the recipient, as required by AOSH.
- The email and phone number from the application.

If the submission fails, the applicant stays in the draft state, sees an error
and can try again. AOSH checks whether an order with the same `applicationId`
already exists and returns 204 if it does, so a retry after an order was
received does not create a second order.

If AOSH rejects the order (400), a retry would fail the same way, so the
applicant is told to contact AOSH instead.

There is no fee for a card reissue, as decided by AOSH.

The application is pruned after 30 days in this state.

## Decisions

- **No delegation.** The card is for the applicant's own license, so the
  application does not allow delegations (`allowedDelegations` and
  `requiredScopes` are not set). Only the license holder can order the card.
- **No form title.** The forms do not set a `title`, consistent with the other
  AOSH templates.
- **Legal domicile from prerequisites.** The address shown is fetched in the
  prerequisites state and is not refreshed. AOSH sends the card to the legal
  domicile it holds when the order arrives. An applicant who moves during the
  draft creates a new application.

## Test users

- **Gervimaður Færeyjar 010130-2399:** can order a card (`hasLicenseToPurchase` is true)
- **Gervimaður Bandaríkin 010130-5069:** cannot order a card (`hasLicenseToPurchase` is false)
- **If more users are required contact AOSH**

## Feature flag

The application is behind the `isMachineLicenseCardReissueEnabled` feature flag
in ConfigCat.

## Localisation

All localisation can be found on Contentful.

- [Machine License Card Reissue translation](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/aosh.mlcr.application)
- [Application system translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/application.system)
- [UI forms translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/uiForms.application)

## Codeowners

- [Deloitte](https://github.com/orgs/island-is/teams/deloitte)
