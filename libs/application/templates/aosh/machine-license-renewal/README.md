# Machine License Renewal

## Description

The Machine License Renewal (Endurnýjun vinnuvélaskírteinis) application allows individual users to renew their machine license rights with The Administration of Occupational Safety and Health (Vinnueftirlitið). Rights can be renewed when six months or less remain of their validity. The applicant uploads a medical certificate, chooses whether to receive a plastic card and how it should be delivered, and pays the renewal fee.

## URLs

- [Local](http://localhost:4242/umsoknir/endurnyjun-vinnuvelaskirteinis)
- [Dev](https://beta.dev01.devland.is/umsoknir/endurnyjun-vinnuvelaskirteinis)
- [Production](https://island.is/umsoknir/endurnyjun-vinnuvelaskirteinis)

## Clients and template-api-modules

- [Client](https://github.com/island-is/island.is/blob/main/libs/clients/seminars-ver/src/lib/seminars.service.ts)
- [Template-api-module](https://github.com/island-is/island.is/blob/main/libs/application/template-api-modules/src/lib/modules/templates/aosh/machine-license-renewal/machine-license-renewal.service.ts)

## States

```mermaid
stateDiagram-v2
    [*] --> Prerequisites
    Prerequisites --> Draft: SUBMIT
    Draft --> Payment: SUBMIT
    Payment --> Submitted: SUBMIT
    Payment --> Draft: ABORT
    Submitted --> Approved: APPROVE (AOSH)
    Submitted --> Rejected: REJECT (AOSH)
    Submitted --> MedicalCertificateRequired: REQUEST_MEDICAL_CERTIFICATE (AOSH)
    MedicalCertificateRequired --> Submitted: APPROVE
    MedicalCertificateRequired --> Rejected: REJECT (AOSH)

    classDef applicant fill:#cfe2ff,stroke:#3d8bfd,color:#0a2a5e
    classDef aosh fill:#e2d6ff,stroke:#9366e3,color:#3a1d7a
    classDef success fill:#d1e7dd,stroke:#198754,color:#0f5132
    classDef negative fill:#f8d7da,stroke:#dc3545,color:#58151c

    class Prerequisites applicant
    class Draft applicant
    class Payment applicant
    class Submitted aosh
    class Approved success
    class MedicalCertificateRequired applicant
    class Rejected negative
```

### Prerequisites

Data fetching from National Registry, User profile, The Administration of Occupational Safety and Health (machine license rights) and the payment catalog. Applicants cannot continue if they have no machine license rights (AOSH returns an empty `workMachineRightsDtos`), or if none of their rights can be renewed yet. Each case has its own error message. If the rights cannot be fetched, the applicant sees the generic data-provider error.

A right can be renewed when its category is in both `workMachineRightsDtos` and `workMachineRightsRenewedDtos` (`getRenewableRights`). Applicants are stopped when `hasLicenseRightsToRenew` is false or when no right can be renewed, see [Decisions](#decisions).

The application is not listed on Mínar síður in this state and is pruned after 24 hours (`EphemeralStateLifeCycle`).

### Draft

The applicant goes through the following screens:

1. **Applicant:** personal information from National Registry, and email and phone number from User profile. The applicant can change the email and phone number for this application, which does not update User profile. Both are required.
2. **Rights:** the license number, the rights that will be renewed and other valid rights. The table of other valid rights is hidden when all rights are renewable. Right names are shown in English (`categoryNameEn`) when the application is in English, with the Icelandic name (`categoryName`) as a fallback. This also applies to the overview. Dates use the shared `dateFormat` for the application's language (`dd.MM.yyyy` in Icelandic, `dd/MM/yyyy` in English).
3. **Medical certificate:** upload of one medical certificate (`.pdf`, `.jpg`, `.jpeg` or `.png`). The certificate must not be older than six months. This is stated to the applicant but not validated.
4. **License:** whether the applicant wants a plastic card. If so, the card is either sent to the applicant's legal domicile or to another address with an optional recipient. Without a legal domicile that has a street address and postal code in National Registry, the option is disabled and its sub-label tells the applicant to choose another address. The postal code for another address is selected from the shared list of Icelandic postal codes (`postalCodes` in `@island.is/shared/utils`).
5. **Overview:** summary of the application and approval of the terms of payment.

When the applicant continues to payment, the rights are fetched from The Administration of Occupational Safety and Health again and checked as in prerequisites, so an applicant who can no longer renew sees the same error before they are charged. When the check succeeds, the fresh rights replace the stored ones. When it fails, the stored rights are kept, so the screens still show the rights fetched in prerequisites.

The application is pruned after 30 days in this state.

### Payment

Payment for the renewal through the payment state, with the charge item code `VJ171` (`AOSH_MACHINE_LICENSE_RENEWAL_VJ171`). Before the application moves to the submitted state, the payment is verified with island.is and The Administration of Occupational Safety and Health confirms that it has received the payment (`verifyPaymentReceived`).

Until The Administration of Occupational Safety and Health confirms the payment, the applicant stays in this state and sees the `paymentNotReceived` error, and can try again. The applicant sees the same error if the check with The Administration of Occupational Safety and Health fails.

If submitting the application to The Administration of Occupational Safety and Health fails, the applicant also stays in this state and can try again. The applicant can go back to the draft state (`ABORT`, the `buildPaymentState` default).

When The Administration of Occupational Safety and Health returns `400` to the submission, the applicant is asked to contact them instead of trying again (`applicationNotAccepted`). We assume a `400` will not succeed on a retry, but The Administration of Occupational Safety and Health has not confirmed this. The applicant has already paid at this point. The payment is refunded if they go back to the draft state (`ABORT`) or when the application is pruned.

The application is pruned 1 day after entering this state (the `buildPaymentState` default). Once the applicant has paid, the payment callback keeps it for one month (two working days for an invoice). If a paid application is still in this state when it is pruned, the payment is refunded.

### Submitted

The application is submitted to The Administration of Occupational Safety and Health, including the email and phone number from the application, the medical certificate, plastic card and delivery information and the payment id. The applicant receives confirmation that the application has been received.

The delivery method (`sendToLegalAddress`) is only sent when the applicant wants a plastic card. When the card is sent to another address without a recipient, the applicant's name is sent as the recipient.

The application stays in this state while The Administration of Occupational Safety and Health processes it, and is pruned after 365 days.

The Administration of Occupational Safety and Health moves it on by calling `PUT /applications/{id}/submit` on the application system API, authenticated with its own kennitala (`InstitutionNationalIds.VINNUEFTIRLITID`), with one of these events:

- `APPROVE`: to the approved state.
- `REJECT`: to the rejected state.
- `REQUEST_MEDICAL_CERTIFICATE`: to the medical certificate required state.

`mapUserToRole` maps that kennitala to the `organization` role, which can only send these three events. It has no read or write access, so the response to the call contains no answers or external data.

### Approved

The Administration of Occupational Safety and Health has approved the application and renewed the rights.

On entry, the applicant receives a Hnipp notification (template `HNIPP.AS.VER.MLR.APPROVED`) telling them that their rights have been renewed. The notification has no arguments and does not list the rights. The applicant's screen shows the same text.

A failed notification does not stop the application from moving to this state (`throwOnError: false`).

The application is pruned after 30 days in this state.

### Medical certificate required

The Administration of Occupational Safety and Health cannot accept the medical certificate, for example because it is older than six months, and asks the applicant for a new one.

On entry, the applicant receives a Hnipp notification (template `HNIPP.AS.VER.MLR.CERTIFICATE.REQUIRED`, argument `applicationLink`). A failed notification does not stop the application from moving to this state (`throwOnError: false`).

The applicant uploads a new certificate on a single screen. It is stored in `newMedicalCertificate`, the only answer the applicant can write here, and is cleared each time a new certificate is requested. The original certificate is kept, and no new payment is required. When the applicant sends it, the server checks that exactly one file was uploaded and sends it to `PUT /api/WorkMachineLicenseRenewalApplication`. Only then does the application return to the submitted state. If the call fails, it stays here and the applicant sees an error. A `400` (the application is already approved or rejected on their side, or the request failed validation) or `404` (they have no such application, for example after removing it at the end of the 90 days) gets its own message asking the applicant to contact them.

The Administration of Occupational Safety and Health can also reject the application from this state at any time (`REJECT`), for example when the applicant says they cannot get a new certificate.

The application is pruned after 90 days in this state. The Administration of Occupational Safety and Health removes it on their side at about the same time, and is not told when we prune it. Seven days before, the applicant receives the shared reminder (`HNIPP.AS.PRUNE.REMINDER`, reason "Bíður eftir nýju læknisvottorði"). When it is pruned, they receive `HNIPP.AS.VER.MLR.PRUNED`. The reminder is cancelled if the application leaves this state first.

### Rejected

The Administration of Occupational Safety and Health has rejected the application, either from the submitted state or while waiting for a new medical certificate.

On entry, the applicant receives a Hnipp notification (template `HNIPP.AS.VER.MLR.REJECTED`, no arguments). Its text says the documents were insufficient, see [Decisions](#decisions), and the applicant's screen shows the same text. A failed notification does not stop the rejection (`throwOnError: false`).

The application is pruned after 30 days in this state.

## Decisions

- **Rights in the two lists match by category.** The Administration of Occupational Safety and Health has confirmed that every right in `workMachineRightsRenewedDtos` is also in `workMachineRightsDtos`, and that a category appears at most once in each list. `getRenewableRights` and `getOtherRights` rely on this.
- **Eligibility checks both the flag and the list.** The Administration of Occupational Safety and Health has not confirmed that `hasLicenseRightsToRenew` is true exactly when `workMachineRightsRenewedDtos` is non-empty. The screens and the overview show the rights from the list, so without the second check an applicant could pay for a renewal with no rights to renew. If The Administration of Occupational Safety and Health confirms that the two always agree, the list check can be removed.
- **The new medical certificate is sent with `APPROVE`, not `SUBMIT`.** `submitApplication` only runs when the submitted state is entered with `SUBMIT`, so returning from the medical certificate required state does not send the renewal again. The certificate is only sent on `APPROVE`, so a `REJECT` from that state does not send it.
- **Rejections are always because of insufficient documents.** The Administration of Occupational Safety and Health has confirmed that this is the only reason it rejects an application, so the rejection notification states it as fixed text and The Administration of Occupational Safety and Health sends no reason with `REJECT`. If it starts rejecting for other reasons, the text in `HNIPP.AS.VER.MLR.REJECTED` must change.
- **Submitting again is safe.** The Administration of Occupational Safety and Health has confirmed that `POST /api/WorkMachineLicenseRenewalApplication` checks whether an application with the same `applicationId` already exists, and returns `204` without creating another one if it does. When a submission times out after The Administration of Occupational Safety and Health has stored it, the applicant's retry therefore succeeds and does not create a duplicate.

## Feature flag

The application is behind the `isMachineLicenseRenewalEnabled` feature flag in ConfigCat. The flag is checked for whoever sends an event, including The Administration of Occupational Safety and Health when it approves, rejects or asks for a new medical certificate. When the flag is on for a list of kennitölur, the list must include the kennitala of The Administration of Occupational Safety and Health, or it cannot process the applications.

## Localisation

All localisation can be found on Contentful.

- [Machine License Renewal translation](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/aosh.mlr.application)
- [Shared form translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/uiForms.application)
- [Application system translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/application.system)

## Test users

- **Gervimaður Færeyjar 010130-2399:** has machine license rights that can be renewed
- **Gervimaður Bandaríkin 010130-5069:** has no machine license rights, and is stopped in prerequisites with the no rights error
- **Gervimaður Útlönd 010130-7789:** has machine license rights, but none that can be renewed, and is stopped in prerequisites with the no rights to renew error
- If more test users are required, contact The Administration of Occupational Safety and Health

## Codeowners

- [Deloitte](https://github.com/orgs/island-is/teams/deloitte)

## Running unit tests

Run `nx test application-templates-aosh-machine-license-renewal` to execute the unit tests via [Jest](https://jestjs.io).
