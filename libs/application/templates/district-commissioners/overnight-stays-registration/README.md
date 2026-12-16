# Skráning á nýtingu gistinátta (overnight-stays-registration)

Application for Sýslumenn (District Commissioners) for registering the use of overnight stays.

- **Application type:** `ApplicationTypes.OVERNIGHT_STAYS_REGISTRATION` (`OvernightStaysRegistration`)
- **URL:** `/umsoknir/skraning-a-nytingu-gistinatta`
- **Institution:** Sýslumenn
- **Translation namespace:** `osr.application`
- **Template API module:** `libs/application/template-api-modules/src/lib/modules/templates/district-commissioner/overnight-stays-registration`

The application was generated with `yarn generate-application-template district-commissioners/overnight-stays-registration` and `yarn generate-application-template-api-module district-commissioners/overnight-stays-registration`.

## State flow

`prerequisites` → `draft` → `completed`

1. **prerequisites** – the applicant approves data from Þjóðskrá and Sýslumenn (home lodgings). The step fails when Sýslumenn have no home lodging on record for the applicant (see “No lodgings” below).
2. **draft** – the applicant selects a home lodging and year, records nights, prices and comments, then reviews the submission.
3. **completed** – the confirmation screen after the submission to Sýslumenn succeeds. The application cannot be deleted in this state (`delete: false`): the report is already with Sýslumenn and cannot be withdrawn, so deleting it on island.is would wrongly suggest that it had been.

Lifecycles: `prerequisites` is ephemeral (`EphemeralStateLifeCycle`), and
`draft` and `completed` are pruned 30 days after the state is entered
(`DefaultStateLifeCycle`). The confirmation on island.is is therefore only
kept for 30 days; the report itself stays with Sýslumenn.

## Backend contract

`getHomeLodgings` calls `GET /api/IslandISHeimagistingar` on Sýslumenn's
`IslandMinarSidur` X-Road service through
`DistrictCommissionersHomeLodgingsClientModule` in
`@island.is/clients/district-commissioners` (token exchange of
the applicant's token). The service returns one item per home lodging, each
with a `years` list of the years it must report for. The template API keeps
that shape and Sýslumenn's field names, and stores a `HomeLodging` per lodging:

- `id` and `years` (`{ year, returned }`)
- `address`, which is also shown where a lodging name would be, since the
  service has no separate name
- `postalCode` (postal code and city as one string, e.g. `"101 Reykjavík"`)
- `apartmentNumber`, `guests` and `rooms`

The client trims strings and converts `year`, `guests` and `rooms` from strings
to numbers; lodgings without an `id` and years that are not numbers are
dropped. The template API sorts `years` newest first.

The service does not return a property number, so `propertyNumber` is optional
and hidden when missing.

Everything year related is derived from the `years` lists through the helpers in
`src/utils/lodgings.ts`:

- `getReportingYears()` – the year options: every year listed by at least one
  lodging, newest first. A year is disabled and labelled as submitted when every
  lodging listing it has `returned: true`.
- `getHomeLodgingsForYear()` – the lodgings listed for the selected year; ones
  already submitted for that year are shown disabled.
- `getSelectedHomeLodging()` / `getHomeLodgingYear()` – the selected lodging,
  only if it lists the selected year. `submitApplication` uses the same check
  against freshly fetched data.

Gervimaður Færeyja (`0101302399`, phone `010-2399` on the dev identity server)
has one home lodging in IS-DEV, `HG00016707` (Gervistaðir) for 2024.

`submitApplication` validates the selected lodging and year against freshly
fetched data, checks the visits with `getSubmissionIssue()` (see below) and
then sends the payload from `buildSubmissionPayload()` to
`POST /api/IslandISHeimagistingar` (“Skila inn yfirliti”). The payload
contains the selected registration and year, advertisement URLs, monthly date
ranges, number of nights, rental income and comments. The client converts it to
Sýslumenn's shape: `year` and `month` as strings, each URL with
`active: hasActiveAdvertisement`, and date ranges as UTC midnight timestamps.

`getSubmissionIssue()` repeats what the form already blocks, because the
answers come from the client and the schema validates one request's keys at a
time: unless `noOvernightStays` is declared there must be at least one visit,
every visit must lie within the reporting year (1 January of the next year is
allowed as the last checkout day), and every month with nights, or every visit
when pricing by visit, must have an amount (`getMissingAmountKeys()`; zero
counts, a missing, `null` or empty one does not). Otherwise the action fails
with a 400.

The action fails with a `TemplateApiError` when the request fails (500), or when
Sýslumenn return an `error` or no receipt `id` (400). Sýslumenn's `error` text is
logged and never shown to the applicant, since it is neither controlled nor
translated. On success it returns Sýslumenn's `id` and `submittedAt` with an
empty `errors` list.

Every `TemplateApiError` uses a message descriptor from `errorMessages` in
`src/lib/messages.ts` (exported from the library), so the errors are translated
and editable in Contentful like the rest of the form.

## Answer shape

The answers are defined in `src/lib/dataSchema.ts`. The non-obvious parts:

| Answer                    | Type                               | Notes                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `year`                    | `string`                           | Optional in the schema. The year select's `required: true` makes the form require it, and `submitApplication` rejects a year the selected lodging does not list.                                                                                                                                                                                                          |
| `homeLodgingId`           | `string`                           | The selected registration number, e.g. `HG00016707`. Written by `HomeLodgingPicker` and persisted through a hidden input (see below).                                                                                                                                                                                                                                     |
| `noOvernightStays`        | `string[]`                         | Checkbox answers are arrays, so "no stays" is `['true']`. Use `hasNoOvernightStays()` from `src/utils/answers.ts` instead of reading it directly. When set, the Tímabil and Verð sub sections are skipped, and ticking it resets `pricing` (see “No overnight stays” below).                                                                                              |
| `visits`                  | `{ from: string; to: string }[]`   | One entry per visit, from the check-in day to the checkout day (ISO dates, `from < to`). The checkout day is not a night. Visits are stored separately, so two guests on consecutive days stay two visits. Read them with `getVisits()`.                                                                                                                                  |
| `noActiveAdvertisement`   | `string[]`                         | Checkbox answers are arrays, so "no active link" is `['true']`. Use `hasActiveAdvertisement()` from `src/utils/answers.ts` instead of reading it directly.                                                                                                                                                                                                                |
| `advertisements`          | `{ url: string }[]`                | One object per "Hlekkur á gistingu" row, produced by `buildFieldsRepeaterField`. The field is optional so that `clearOnChange` on the checkbox can drop it entirely; when present, every row must contain an `http(s)` URL. Use `getAdvertisementUrls()` to read the URLs as they are sent: trimmed, non empty, without query string or fragment, and without duplicates. |
| `pricing.monthlyAmounts`  | `Record<string, string \| number>` | Keyed `month0`…`month11`. Numeric keys must be avoided: react-hook-form turns paths such as `monthlyAmounts.1` into arrays, which silently fails the schema. The inputs store whole krónur as integer numeric strings (`'175000'`); the schema also accepts numbers, and `null` for a cleared amount (see “Clearing amounts” below). Read them with `parseAmount()`.      |
| `pricing.perVisitAmounts` | `Record<string, string \| number>` | Keyed by the visit's ISO start and end dates. Used when “Heildarupphæð fyrir skráð tímabil” is selected. Same amount format as `monthlyAmounts`.                                                                                                                                                                                                                         |

When pricing by visit, each visit selected in the calendar is shown as a
separate pricing row. A visit crossing a month boundary keeps one
amount, which is split proportionally between the months based on the number of
overnight stays in each month. Any rounding remainder is assigned to the first
month so the monthly shares add up to the entered amount.

The annual multi-range UI comes from `AnnualMultiRangeCalendar` in
`@island.is/application/ui-components`. `OvernightStayCalendar` is only the
application-system adapter that provides localized labels, binds `visits` to
react-hook-form and registers the required-field validation callback. The
form shell stores a message returned from `setBeforeSubmitCallback` under the
screen id, which a field inside a multi-field never reads, so the adapter also
sets the error on `visits` with `setError`.

Prefer the built-in field builders. The advertisement links are a plain
`buildFieldsRepeaterField` with `minRows: 1`, `hideRemoveButton: false` and an
`addItemButtonText`, and the "no active link" checkbox clears the repeater
through `clearOnChange: ['advertisements']` so the schema stops validating it.

One screen still needs a custom field because built-in fields cannot react to
changes made on the same screen. `RadioFormField` memoises its options on
`application`, and `application.answers` is only updated when a screen is
saved, so `HomeLodgingPicker` watches `year` with `useFormContext` and renders
a real `buildRadioField` through the `renderField` prop that every field
receives from the form shell.

A `buildMultiField` only submits the answers whose key matches one of its own
children, so `childInputIds` declared on a nested custom field is ignored when
the screen is saved. The Heimagisting screen therefore adds a
`buildHiddenInput` for `homeLodgingId` so that the value written by
`HomeLodgingPicker` is persisted, and `PersistAnswer` custom fields with the ids
`visits` and `pricing` so that the visits and amounts cleared when the year
changes are saved too. The Tímabil screen has one for `pricing`, for the
amounts cleared by the `noOvernightStays` checkbox.
`PersistAnswer` renders nothing; a hidden input is not used because it
registers a native `<input>`, which is meant for string values.

## Form rules

- **One lodging and one year per application.** Every year a lodging lists must
  be reported, also when the lodging was not used (`homeLodgingInfoMessage`).
- **Nights:** each visit runs from the check-in day to the checkout day, and
  the checkout day is not a night (`getNumberOfNights()`,
  `getNightsByMonth()`). A new visit may start on the day another ends; a visit
  that overlaps another is merged with it in the calendar.
- **Payload date ranges:** each month's `dateRanges` holds the part of every
  visit in that month, and `to` is always the checkout day. A visit continuing
  into the next month ends on the first day of that month, so the nights of a
  range are `to - from` (`getVisitPartInMonth()`). The one exception is a
  December range through the night of 31 December: it is sent ending on 31
  December, not 1 January, and has one night more than `to - from` (see "The
  night of 31 December" below).
- **Changing the year** clears `visits` and every stored amount through
  `setOnChange` on the year select (`getClearedPricing()`), and both are saved
  with the Heimagisting screen (see `PersistAnswer` above). Amounts from
  another year are never prefilled on the Verð screen.
- **The night of 31 December:** the calendar shows only the reporting year, so
  no stay can be picked to end on 1 January. A checkbox below the calendar
  ("Gestur gisti nóttina frá 31. desember ... til 1. janúar ...") appears
  when 31 December is selected and adds that night instead
  (`setNewYearsEveNight()`). There is never more than one guest a night, so a
  visit ending on 31 December is extended to 1 January; otherwise a one-night
  visit from 31 December is added. An unfinished selection shows the checkbox
  on its own only when its start is 31 December. If an existing selected range
  includes 31 December, the checkbox remains visible even while another start
  is pending. Ticking it with a pending start finishes that range on 1 January,
  merging overlaps (`getVisitsForNewYearsEve()`; the calendar's open range is
  controlled through `pendingStart`). Unticking removes the night, and the box
  is ticked whenever a visit ends on 1 January (`coversNewYearsEve()`).
  - On the Verð screen such a visit is shown to its last night,
    "28.12.2026 - 31.12.2026", with "(með nóttinni til 1. jan.)" after the
    "Tímabil" label (`getVisitPeriod()`), and the "Vinsamlegast athugaðu"
    notice says the night counts in December and shows registration guidance
    for stays spanning New Year.
  - The answers keep 1 January as the checkout, but `buildSubmissionPayload()`
    sends that December range ending on 31 December, so no date outside the
    reporting year reaches Sýslumenn; `numberOfNights` still counts the night
    of 31 December (a one-night stay is sent as 31.12 to 31.12 with 1 night).
  - Nights from 1 January belong in the next year's report, where the stay is
    entered from 1 January. Only 1 January may be the checkout:
    `getVisitNightsByMonth()` counts nights by month index only, so a later
    checkout would add January nights to the wrong year.
- **No overnight stays:** when `noOvernightStays` is set, the Tímabil and Verð
  sub sections are skipped and `buildSubmissionPayload()` sends no nights or
  rental income, even if dates or amounts from an earlier edit remain in the
  answers. The overview hides the month grid and totals under the same
  condition. Ticking the checkbox also clears `pricing` (`setOnChange` with
  `getClearedPricing()`), because the Verð screen registers its amount inputs
  as soon as it is shown: blank amounts left there would otherwise fail
  validation on submit while the screen is skipped. The cleared amounts are
  saved, so unticking the box does not bring them back.
- **Amounts** are whole krónur. Zero is allowed, negative amounts are rejected,
  and every month or visit shown on the Verð screen needs an amount.
- **Clearing amounts:** answers deep-merge on the server and in the form
  shell, so setting an amount map to `{}` keeps the stored amounts. They are
  cleared with `null` per key instead (`clearAmounts()`). The schema accepts
  `null`, because the month or visit of a cleared amount may since have been
  removed from the calendar, leaving no field to fix it with; `''` is an input
  left empty and fails validation. Inputs shown on screen are emptied with
  `''` (`clearAmountsForInput()`), so they still require an amount.
- **Switching the pricing method** clears the other method's amounts, so the
  pre-fill notice does not offer to convert amounts that no longer apply.
  Converting per-visit amounts to monthly totals is blocked while some visits
  have no amount or a negative one; from monthly mode the per-visit inputs are
  then shown, so the errors on them are visible.
- **No lodgings:** a 404 from Sýslumenn is treated as an empty list, and
  `getHomeLodgings` then fails the prerequisites step with a 400
  (`errorMessages.noHomeLodgingsTitle` / `noHomeLodgingsSummary`), so an
  applicant without a home lodging cannot start the application.
- **Nothing left to report:** the prerequisites step also fails with a 400
  when the lodgings list no year at all (`noReportingYears*`), or when every
  listed year is already returned (`allYearsReturned*`). Otherwise the
  applicant would reach a year select with no open option and be stuck.

## Decisions

Settled product choices. Record who decided and when for each one.

- **Whole krónur.** Amounts are stored and sent as whole krónur. The inputs use
  `decimalScale={0}` with `thousandSeparator`, so a dot can only be thousand
  grouping and values such as `10.500` parse unambiguously.
- **Per-visit amounts are split by nights.** A visit crossing a month boundary
  keeps one amount, split between the months in proportion to its nights, with
  any rounding remainder on the first month (`splitVisitAmountByMonth()`).
- **Visits are not merged.** Visits on consecutive days stay separate, so an
  empty night between two guests is not reported.
- **No stays means nothing is sent.** A year declared as having no overnight
  stays reports no nights or rental income, whatever remains in the answers.
- **Dedicated scope.** The client exchanges the applicant's token for
  `@syslumenn.is/heimagisting`, a scope for Sýslumenn's home lodging service.
  It is seeded in `scope-syslumenn-heimagisting.ts` and granted to the
  application-system IDS client.
- **Advertisement links without parameters.** Sýslumenn limit the length of
  the URLs they store, so everything from the first `?` or `#` is cut off
  (`stripUrlParameters()`), and links that differed only in their parameters
  are sent once. The overview shows the links as they are sent.
- **A submitted report cannot be deleted** on island.is (see State flow).
- **The night of 31 December** (decided 1. desember 2026; the payload format
  at Sýslumenn's request). See the rule of the same name under Form rules.
  - It is added with a checkbox below the calendar, since there is never more
    than one guest a night.
  - It is sent to Sýslumenn in a December range ending on 31 December, with the
    night counted in `numberOfNights`; a stay of only that night is sent as
    31.12 to 31.12 with 1 night.
  - An unfinished selection shows the box when its start is 31 December; an
    existing range that includes 31 December also keeps it visible. Ticking
    the box with a pending start finishes that range on 1 January.
  - Changing a stay with the box changes its per-visit key, so an amount
    already entered for that stay is cleared and entered again.

## Feature flag

`isOvernightStaysRegistrationEnabled` (`Features.overnightStaysRegistration`) is
the template-level flag set as `featureFlag` on the template. Until it evaluates
to true for a user the application cannot be started. The flag must also exist
in the feature flag service (ConfigCat) and be switched on for the people who
should see the application.

## Registration in the application system

These steps (from `libs/application/templates/examples/README.md`) are already done for this application:

- [x] Template library generated and path added to `tsconfig.base.json`
- [x] Template API module generated and registered in `libs/application/template-api-modules/src/lib/modules/templates/index.ts`
- [x] Application type and configuration (slug + translation namespace) added to `libs/application/types/src/lib/ApplicationTypes.ts`
- [x] Institution added to `libs/application/types/src/lib/InstitutionMapper.ts`
- [x] Template loader added to `libs/application/template-loader/src/lib/templateLoaders.ts`

## Running locally

Run `yarn codegen` after pulling the changes, start the application system with `yarn dev application-system-api` and `yarn dev application-system-form` (see `apps/application-system/README.md`) and go to [http://localhost:4242/umsoknir/skraning-a-nytingu-gistinatta](http://localhost:4242/umsoknir/skraning-a-nytingu-gistinatta).

## Running unit tests

Run `yarn nx test application-templates-district-commissioners-overnight-stays-registration` to execute the unit tests via [Jest](https://jestjs.io).
