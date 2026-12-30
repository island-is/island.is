# Application Templates Income Plan

## Description

This application template allows for submitting an income plan following an application.

![](./assets/income-plan-flow-chart.png)

### States

#### Prerequisites

This state is a temporary state that all new income plans will be created in. It has a short lifespan and is unlisted.

The purpose of this state is to be a guard into the actual income plan. There is an external data step which fetches data from Þjóðskrá and TR. Whether the applicant may advance is decided entirely by TR, through the `applicant/incomeplan/eligible` endpoint. See [Eligibility](#eligibility).

#### Draft

Valid applicants will be able to advance to this state where they can start to review their pre-filled income plan and make changes. If they already have an income plan at TR, they can make changes to it and see a temporary calculation before sending in the updated income plan.

#### Tryggingastofnun submitted

When an applicant has sent in the income plan to TR, the application is in this state. Here, the income plan can be edited.

#### Tryggingastofnun in review

For the income plan to be in this state, TR needs to make a state change when they start reviewing the income plan. Here, the application cannot be edited.

#### Approved (Processed)

The income plan has been processed by TR.

### Eligibility

TR owns the eligibility rules. The template does not evaluate any of them: it
only renders the reason behind `isEligible: false`, picked by the `reasonCode`
TR returns.

| Reason code | Shown to the applicant |
| --- | --- |
| `INCOME_PLANS_CLOSED` | TR is not accepting new income plans at the moment |
| `INCOME_PLAN_SUBMITTED_RECENTLY` | The latest income plan was taken into processing less than 10 days ago |
| `NOT_RECEIVING_PAYMENTS` | The applicant is not receiving payments from TR |
| `APPLICANT_TOO_YOUNG` | The applicant has not reached the required age |
| `UNPROCESSED_INCOME_PLAN_EXISTS` | An income plan is awaiting processing at TR |
| `NO_ACTIVE_APPLICATIONS` | The applicant has no active application at TR |
| anything else | A generic message pointing the applicant to tr@tr.is |

When TR adds a reason code, add it to `EligibleReasonCodes` with its own
message. An unmapped code falls back to the generic message, so the applicant
is never told a reason that does not apply to them.

### Localisation

All localization can be found on Contentful.

- [Income plan translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/ip.application)
- [Application system translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/application.system)

When creating new text strings in the messages.ts file for the application, be sure to update Contentful. See [message extraction](../../../../localization/README.md#message-extraction).

## Setup

See [application-system](../../../../../apps/application-system/README.md) setup on how to get started.

Once you have everything running, you can navigate to [http://localhost:4242/umsoknir/tekjuaaetlun](http://localhost:4242/umsoknir/tekjuaaetlun) and start developing.

## Running unit tests

Run `nx test application-templates-social-insurance-administration-income-plan` to execute the unit tests via [Jest](https://jestjs.io).
