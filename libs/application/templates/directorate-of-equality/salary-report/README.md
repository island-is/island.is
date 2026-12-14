# salary-report

Application template for submitting a salary report (jafnlaunaúttekt /
"launagreining") to the Directorate of Equality (Jafnréttisstofa).

## What is this application for

Companies use this application to report and classify employee salaries
against a set of job- and personal-evaluation criteria, so the Directorate of
Equality can assess pay equality. Applicants can either import an already
completed workbook (Excel template provided by the Directorate) or fill the
report in manually, then classify jobs and employees against the resulting
criteria before submitting the report.

## Who can use this template

Only companies (validated via national id) may apply — see
`mapUserToRole` in `lib/template.ts`. A company DMR will not accept a report
from is routed to a "not allowed" state instead of the main form, for the one
reason DMR gives: `MISSING_EQUALITY_REPORT` (no approved jafnréttisáætlun and no
unexpired certificate). There is no timing restriction — a company may file
however far out its current deadline is.

## Organization

Directorate of Equality (Jafnréttisstofa).

## State flow

- **`prerequisites`** — collects consent and triggers the external data
  providers (company data, blank Excel template, salary report eligibility
  check, etc.). Branches to either `draft` or `notAllowed` on DMR's
  eligibility pre-flight (`isSalaryReportEligible`), which checks the
  equality obligation.
- **`notAllowed`** — terminal state shown when the applicant isn't eligible.
- **`draft`** — the main form: company details, criteria/sub-criteria
  weighting, employee data (imported or entered manually), job classification
  and employee classification, the salary analysis and the úrbótaáætlun.
  Submitting runs `submitSalaryReport` on the way out (`onExit`, so a failed
  submission blocks the transition) and branches to `postponeReceived` or
  `inReview` depending on whether the applicant asked to hand the úrbótaáætlun
  in later (`hasPostponedOutlierPlan`).
- **`postponeReceived`** — the report is in, the úrbótaáætlun is not. The whole
  form is one screen, the receipt ("Sending móttekin"), so the applicant is
  handed the way out rather than a "Halda áfram" into work they just postponed.
  `PostponeReceiptCloser` dispatches `SUBMIT` as they leave the page, moving the
  application to `postponed` — a state rather than an answer flag so the receipt
  cannot be reached again. From the outside the two look identical: same tag,
  same pending action.
- **`postponed`** — the úrbótaáætlun flow: the submitted salary analysis
  (read-only, never recalculated), the úrbótaáætlun itself, and one review
  screen recapping the report, the analysis verdict and the plan before it is
  sent. Submitting PUTs just the outlier explanations (`editOutliers`) and moves
  to `inReview`.
- **`draftRetry`** — a case worker sent the application back for revision
  (`EDIT` from `inReview` or `postponed`). Same restricted comments and
  úrbótaáætlun editing as `postponed`; there is no path back to the original
  data-entry screens. Submitting moves to `inReview`.
- **`inReview`** — with Jafnréttisstofa. Branches to `approved`, `denied`, or
  back to `draftRetry`.
- **`approved` / `denied`** — terminal states with their own conclusion
  screens.

The template is feature flagged via
`Features.isDirectorateOfEqualityApplicationsEnabled`.

## Decisions

How kynsegin (`NEUTRAL`) employees are handled from DMR calculation `v5`:

- **Only men vs women is binding.** Kynsegin are left out of the leiðréttur
  gap, the 3,9% verdict and the úrbótaáætlun, and can never be in the
  lágmarksmengi.
- **`neutralComparison` is the one switch.** It is null on `v4` reports, on
  analyses stored before `v5`, and when there are no kynsegin; the results
  screen is then exactly as before. When it is set, the screen shows a
  "Karlar og konur" / "Með kynsegin" switch.
- **"Karlar og konur" (the default) shows the salary PDF's figures:** no
  kynsegin anywhere, ábendingar from `payDispersionWithoutNeutral`, and
  Samtals from `benefitsBreakdown.overallWithoutNeutral`.
- **"Með kynsegin"** adds a kynsegin hourly-wage card, a men vs kynsegin
  comparison shown for information only, a third chart series and pay-component
  group, and ábendingar from `payDispersion`.
- **The same in both views:** the men vs women gap, the verdict, the
  úrbótaáætlun and the chart's curve, which spans men and women only.
- **Aukagreiðslur and viðbótarlaun come from DMR** (`benefitsBreakdown`).
  Analyses stored before `v5` have none, so the review states still derive the
  figures from the stored employee list, with kynsegin counted with women.

Submitting:

- **The chief executive's gender is required on submit.** Submit is refused,
  pointing to the "Æðsti stjórnandi" screen, so DMR never gets a gender nobody
  chose.

## Running unit tests

Run `nx test application-templates-directorate-of-equality-salary-report` to
execute the unit tests via [Jest](https://jestjs.io).
