# Rental Agreement application

## About

This application allows individuals to create a rental agreement between one or more landlords and tenants that ends in a signature of all required parties and is then registered with the rental registry (leiguskrá Húsnæðis- og Mannvirkjastofnunar).

### Earliest rental period start date

`EARLIEST_RENTAL_PERIOD_START_DATE` (`src/utils/utils.ts`) is set to 2023-01-01. This is a floor mandated by HMS: rental agreements, and the dates on fields tied to them (e.g. meter reading dates), cannot be set earlier than this. It is also used as the anchor for how far back the consumer price index (vísitala) is fetched from Hagstofa, so that any agreement back to this date can find a matching index value.

### Latest rental period start date

The ceiling exists because index-linked agreements need the consumer price index for indexation (vísitala til verðtryggingar) value for their start month. Hagstofa publishes that value for month M near the end of month M-2, so an agreement starting before it is published gets stuck when registered in the rental registry (leiguskrá). Requested by HMS.

`getLatestRentalPeriodStartDate` (`src/utils/utils.ts`) therefore follows the published data rather than a fixed offset: the ceiling is the end of the latest month present in the `consumerIndex` external data, no earlier than one month from today (`GUARANTEED_RENTAL_PERIOD_START_MONTHS_AHEAD`, the limit before this rule) and no later than the end of two months ahead (`MAX_RENTAL_PERIOD_START_MONTHS_AHEAD`). A fixed offset is not enough on its own: for most of a month only M+1 is published, but once Hagstofa's release lands near month end M+2 becomes available, and that extra window is what landlords registering next-quarter agreements need.

`consumerIndex` is DRAFT's `onEntry` action, so it is fetched each time the application enters DRAFT: when it is created, and when it is sent back from review to be edited. A failed fetch keeps a new application out of DRAFT. On the way back from review it keeps the data the application already holds instead (`consumerIndex` in template-api-modules), since the failure would otherwise be stored while the application stays in review, and the check at signing would lose the index. So every application past prerequisites holds index data, but the data goes stale while the draft stays in DRAFT. The published months therefore only ever extend the old one-month limit: a fresh draft always holds next month, since Hagstofa publishes it a month ahead, while a stale draft is never offered a month its data lacks beyond what the old limit allowed. That old gap remains: a stale draft can still pick a start date up to one month from today whose index month it doesn't hold, and an index-linked agreement then has no index date to choose. The template-api's `listOfLastMonths` fetches the index up to `MAX_RENTAL_PERIOD_START_MONTHS_AHEAD` months ahead, the same constant as the upper clamp.

Index months travel as an instant, so `parsePXMonth` (template-api) builds them with `Date.UTC` and `parseConsumerIndexMonth` reads them back by their UTC calendar month. Without that the month drifts whenever the reader's timezone is behind the writer's: a UTC server's January entry reads as December in any browser west of UTC, which would pull the ceiling back a full month. Start dates are stored as `yyyy-MM-dd` and read with `parseISO`, as a calendar day. The checks reject any other form rather than read it, because the HMS mapping reads the start date with `new Date()`, which takes more forms than `parseISO` and reads some of them (ordinal dates like `2026-012`) as a different day. CI runs in UTC, where none of this can fail, so `utils.timezone.spec.ts` runs in `America/New_York` (`jest.behind-utc.environment.js`).

Three layers enforce it. The date picker uses `getLatestRentalPeriodStartDate` with the application's external data. `rentalPeriodSchema` has no external data, so it only rejects dates beyond the upper clamp (`isRentalPeriodStartDateBeyondCeiling`), which is never stricter than the picker. The data schema also validates only the answers sent in each request, so `sendDraft` and `submitApplicationToHmsRentalService` (template-api-modules) re-check the stored start date against the same external data before sending the draft or the agreement to HMS.

### Who can act while the agreement is in review

When the applicant sends the draft to review (`inReview`), all landlords and tenants on the agreement are set as assignees (`getAssigneesNationalIdList`). Everyone except the applicant then gets the `ASSIGNEE` role. Confirmed with HMS:

- Only the applicant (`APPLICANT`, or `DELEGATE` when acting on their behalf) can go back and edit or send the agreement to signing.
- Assignees get a read-only view of the contract (`inReviewAssigneeForm`) with no actions. They can only read the contract answers, not the applicant's external data, so overview helpers fall back to `answers` (e.g. `parties.applicant.name`) when external data is missing.
- Landlord representatives (`parties.landlordInfo.representativeTable`) are the tenant's contact during the lease and are not assignees, so they have no access to the application.

## URLs

- [Dev](https://rental-agreement-application-beta.dev01.devland.is/umsoknir/leigusamningur)
- [Staging](https://beta.staging01.devland.is/umsoknir/leigusamningur)
- [Production](https://island.is/umsoknir/leigusamningur)

## Setup

Follow [this guide](https://docs.devland.is/development/getting-started) to set up the application system startup environment

## Running locally

### AWS secrets

Get the AWS environment variables from https://island-is.awsapps.com/start to be able to upload documents while running locally

- Choose island-is-development01 --> Access Keys
- Copy AWS environment variables under "Option 1: Set AWS environment variables"
- Paste in terminal before running each of:

```bash
kubectl -n socat port-forward svc/socat-xroad 8080:80
```

```bash
kubectl -n socat port-forward svc/socat-xroad 8081:80
```

```bash
kubectl port-forward svc/socat-soffia 8443:443 -n socat
```

### Docker containers:

- islandis-shared --> redis_cluster
- islandis-application-system --> db_application_system
- user-profile --> db_user_profile

### Start dev services:

In terminal log in to AWS:

```bash
aws sso login
```

then run the server:

```bash
yarn start application-system-form
```

and visit `http://localhost:4242/umsoknir/leigusamningur`

## Test users

You can use any gervimaður to go through the appplication on DEV

### Localisation

When creating new text strings or making changes in the messages.ts file for the application, be sure to update Contentful by running:

```bash
yarn nx run application-templates-rental-agreement:extract-strings
```

For more info see [message extraction](../../../localization/README.md#message-extraction).

## Project owner

- [Húsnæðis- og mannvirkjastofnun](http://www.hms.is)

## Code owners and maintainers

- [Kolibri Kotid](https://github.com/orgs/island-is/teams/kolibri-kotid)
