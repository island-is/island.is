# Parental Leave Application Template

## Description

This application template allows applicants to apply for parental leave. For further reading about application templates, have a look at [the reference template](../reference-template/README.md).

- It contains all the steps for parents and employers required to collect and confirm all information
- It handles communications with external APIs to filter out valid applicants as well as sending complete applications to Vinnumálastofnun

Below you'll find a flow chart for the application:

![](./assets/parental-leave-flow-chart.png)

### Glossary

| Word             | Description                   |
| ---------------- | ----------------------------- |
| Primary parent   | The mother carrying the child |
| Secondary parent | The other parent              |
| VMST             | Vinnumálastofnun              |

### States

This section assumes that you are familiar with [states](../../core/README.md#states).

#### Prerequisites

This state is a temporary state that all new applications will be created in. It has a short lifespan and is unlisted.

The purpose of this state is to be a guard into the actual application. There is an external data step which fetches data from VMST and Þjóðskrá to check if the applicant is expecting a child. If no child is found we ask the applicant if they are applying for parental-leave / parental-grant due to adoption, foster care or father-without-mother. If they are not they cannot advance to the next step and make an application.

Applicants choose which application type ( parental-leave, parental-grant or parental-grant-students ) they are applying for. How many children will give birth.

#### Draft

Valid applicants will be able to advance to this state where they can start the actual application and fill in all the relevant data.

#### Other parent approval

When the primary parent requests transferal of rights, then the other secondary parent will need to approve of the transfer. The other parent will receive an email with a link to approve of this request.

#### Other parent requires action

When the primary parent requests transferal of rights and the other parent does not approve the transfer and asks the primary parent for edits. The primary parent's application updates to ask them to edit their application.

#### Employer waiting to assign

If the applicant is employed by an employer(s) (not self employed, getting benefits or applying for a parental-leave grant), then they are asked to provide an email address which a confirmation email will be sent to. When the employer receives the email they can click a link which automatically assigns them to the application and advances it to the next state. If the applicant has multiple employers we go back to this state after an employer has approved the request until there are no more employers.

#### Employer approval

Here the employer will have a chance to review the periods selected by the applicant as well as pension fund and union.

The employer(s) can then approve or request changes, one employer at a time since just one assignee can be at one state at a time.

#### Employer requires action

When the employer requests edits on changes that have been sent to him for approval. The application updates for the applicant to edit his changes.

#### VMST approval

Applications that have been sent to VMST.

#### VMST requires action

When Vinnumálastofnun requests edits on changes that have been sent to them for approval. The application updates for the applicant to edit his changes.

#### Edit or add periods

Applicants make changes in periods or employers and/or add more periods or employers to their application. If an applicant changes a previous employer, they will get a file upload field where they have to upload a document confirming they have left their previous place of employment.

#### Employer waiting to assign for edits

When the applicant has made changes to their application and is employed by an employer(s) (not self employed, getting benefits or applying for a parental-leave grant), then then the employer they registered in their original application receives the email they can click a link which automatically assigns them to the application and advances it to the next state. If the applicant has multiple employers, or added an employer when he made his last changes, we go back to this state after an employer has approved the request until there are no more employers left to approve.

#### Residence grant no birthdate

Applicant tries to apply for residence grant but havn't given birth to the child, so they cannot apply.

#### Residence grant

If the applicant has given birth and it has been less than 6 months they can apply for residence grant.

#### Employer approval edits

Employers review new periods selected/added by applicants then approve or request changes.

#### Employer requires action on edits

When employers request changes to edits that the applicant has made. The applicant can discard edits or change their edits.

#### VMST approve edits

Application that has been edited (edit perios or applied for residence grant) have been sent to VMST again.

#### VMST requires action on edits

When VMST request changes to edits that the applicant has made. The applicant can discard edits or change their edits.

#### Additional document required

VMST asks for additional documents while processing the application.

#### Approve

Applicantions have been approved by VMST.

#### Close

Applicants finished all his/her rights or parental-leave time is expired.

### Parental leave template API module

For async actions that require server side logic we have the template api modules. The module for this application contains email templates as well as external actions like `sendApplication`.

Have a look at [the parental leave template API module](../../template-api-modules/src/lib/modules/templates/parental-leave/parental-leave.module.ts) for further information on these actions, and [template API module README](../../template-api-modules/README.md) to get up to speed on template api modules.

### API and X-Road

All user interactions go through our GraphQL API (`api`) which is integrated with with other APIs.

To communicate with VMST a request has to go through [X-Road](../../../../handbook/technical-overview/x-road/straumurinn-usage-and-operation.md). Both in development and on production environments.

To connect to VMST test API you'll want to start the [local proxy](../../../../README.md#running-proxy-against-development-service) (also see [AWS secrets](../../../../handbook/repository/aws-secrets.md#getting-started)).

See [directorate of labour graphql API module](../../../api/domains/directorate-of-labour/src/lib/directorate-of-labour.module.ts) for examples of VMST communication.

#### Observed upstream error objects

These are **observations, not a guaranteed VMST API contract**. They were
captured from the VMST v1 development endpoint on 2026-12-18 using synthetic
data and validation-only requests. They do not establish which response is
most common in production or enumerate every possible error.

Endpoint: `POST /users/{nationalRegistryId}/parental-leaves`.

| Category                | Observed HTTP status | Content-Type                              | Body discriminator                                               |
| ----------------------- | -------------------- | ----------------------------------------- | ---------------------------------------------------------------- |
| Field validation        | 400                  | `application/problem+json; charset=utf-8` | Numeric `status`, `errors` mapping field paths to message arrays |
| String-status rejection | 500                  | `application/json; charset=utf-8`         | String `status`, `id: null`                                      |
| Generic server failure  | 500                  | `application/problem+json; charset=utf-8` | Numeric `status`, no `errors` or specific rejection message      |

##### Field validation

Representative response (trace identifier replaced):

```json
{
  "type": "https://tools.ietf.org/html/rfc7231#section-6.5.1",
  "title": "One or more validation errors occurred.",
  "status": 400,
  "traceId": "<upstream-trace-id>",
  "errors": {
    "Periods": ["The Periods field is required."],
    "PaymentInfo.Union": ["The Union field is required."],
    "Periods[0].From": ["The From field is required."]
  }
}
```

- `type`: string identifying the problem type.
- `title`: string summarizing the failure, not a machine-readable error code.
- `status`: numeric status in the body; record the actual HTTP status separately.
- `traceId`: upstream trace identifier for investigation.
- `errors`: object whose keys are case-sensitive upstream field paths and whose
  values are arrays of message strings. Paths may refer to a whole field, a
  nested property, or an indexed array item. Multiple errors can be returned.

The example combines observed field paths to illustrate the shape; it is not
a verbatim single response. Do not assume these upstream paths match the
application form's answer IDs.

##### String-status rejection

Observed response:

```json
{
  "status": "Móðir þarf að stofna umsókn fyrst",
  "id": null
}
```

- `status`: a rejection **message string**, not an HTTP status or error code.
- `id`: `null` in the observed rejection responses; not an error identifier.
- No `errors`, `errorCode` or `traceId` was present in these response bodies.

The rejection-mapping tests preserve the observed messages. Some messages
contain submitted values, so they cannot all be matched as fixed strings.
Recognizing this object shape alone does not establish a known business rule;
unknown messages still need a fallback.

##### Generic server failure

Observed response (trace identifier replaced; title spelling preserved):

```json
{
  "type": "https://tools.ietf.org/html/rfc7231#section-6.6.1",
  "title": "An error occured while processing your request.",
  "status": 500,
  "traceId": "<upstream-trace-id>"
}
```

The fields have the same meanings as in field-validation ProblemDetails,
but no `errors` object or specific reason is supplied. This response does
**not** tell us whether the cause was invalid input, an unexpected VMST
exception, or another upstream failure. Use the trace identifier for
investigation rather than inferring a business-rule code from this title.

##### Implemented handling

The VMST client's `readVmstError` reads native/polyfilled HTTP Responses,
wrapped client errors, and decoded response bodies. It returns a discriminated
union: `field-validation`, `rejection`, or `unknown`, keeping numeric
`httpStatus` separate from any rejection message. Malformed or unreadable
responses are explicitly categorized as unknown.

The non-production fetch wrapper retains the decoded body as a non-enumerable
error property for parsing. It does not include raw rejection messages in
its error message or response-body logging. Production responses are decoded
from a clone so the original response is not consumed.

The v1 service converts recognized errors to `TemplateApiError`, which the
shared application handler preserves:

- Field-validation 400/422 responses name recognized fields using allowlisted,
  localized labels (for example, union, employer email or period start dates).
  Repeated labels are deduplicated. Array fields identify the field category,
  not a particular row; there is no screen navigation or inline highlighting.
  Mixed known/unknown fields also include general guidance; unknown-only fields
  retain the general validation message. Raw upstream messages, paths and
  submitted values are never sent to users.
  Labels are separate translation descriptors, composed by the v1 service using
  the request locale and the existing CMS translation service. The UI receives
  a plain translated string through the existing error contract; no shared UI or
  text-type changes are required. If translation loading or formatting fails, a
  safe error is logged and the general validation descriptor is returned.
- The 13 observed rejection-message families map to stable local codes and
  localized `pl.application:submit.*` descriptors. Known upstream 500
  rejections become application validation errors with status 400.
- A rejection that matches none of the known patterns is shown to the
  applicant as received, inside the `pl.application:submit.unmappedRejection`
  wrapper. The text is not sanitized or truncated, and the UI renders it as
  Markdown. The action returns status 400. If translation fails, the bare
  upstream text is shown.
- Generic ProblemDetails, timeouts and other network errors, gateway errors
  and non-JSON responses are real failures rather than replies to the
  submitted data. They retain the generic application error with status 500.
- On the submit path the application controller rethrows a failed `onExit` or
  `onEntry` action as a `TemplateApiError` with status 500 whatever status the
  action returned, so the 400/500 above is the action's status. The error
  reason (the text the applicant sees) is unchanged.
- Logs reuse the existing warn (field validation and rejections) and error
  (everything else) statements. They contain category, local code
  (`UNMAPPED_REJECTION` when no pattern matched), the returned status, upstream
  HTTP status, a format-checked trace identifier where available, and the raw
  upstream body unedited. For failures with no HTTP response the raw value is
  the error's name, message and stack. Field validation also adds allowlisted
  field codes and whether any fields were unrecognized.
  {% hint style="warning" %}
  Raw upstream bodies can contain the applicant's submitted data. The log
  destination must be approved for personal data.
  {% endhint %}

The new translation descriptors must be translated/published through the
normal Contentful workflow. Icelandic default messages are provided in code.
No retry policy or shared GraphQL error handler is changed.

#### Reproducing submit validation errors

The draft submit action calls `validateApplication`, which posts to
`/users/{nationalRegistryId}/parental-leaves` with `testData: "true"`.
`sendApplication` uses the same endpoint with `testData: "false"`; do not use
that action for a validation-only probe.

Use disposable test fixtures in IS-DEV for live investigation. Do not assume
`testData: "true"` guarantees that every upstream operation is side-effect-free.
Early validation failures can mask later checks.

The [rejection mappings](../../template-api-modules/src/lib/modules/templates/parental-leave/parental-leave.errors.ts)
are the source of truth for supported message patterns and local codes.
Their [tests](../../template-api-modules/src/lib/modules/templates/parental-leave/parental-leave.errors.spec.ts)
preserve the observed examples, including variable values and trailing whitespace.

The [service tests](../../template-api-modules/src/lib/modules/templates/parental-leave/parental-leave.service.spec.ts)
verify localized delivery and safe fallbacks for both validation and submission
without making network requests:

```sh
NX_TASK_TARGET_PROJECT=application-template-api-modules yarn jest -c libs/application/template-api-modules/jest.config.ts --runInBand --runTestsByPath libs/application/template-api-modules/src/lib/modules/templates/parental-leave/parental-leave.service.spec.ts libs/application/template-api-modules/src/lib/modules/templates/parental-leave/parental-leave.errors.spec.ts
```

### Localisation

All localisation can be found on Contentful.

- [Parental leave application translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/pl.application)
- [Application system translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/application.system)

{% hint style="warning" %}
When creating new text strings in the messages.ts file for the application, be sure to update Contentful, see [message extraction](../../../localization/README.md#message-extraction).
{% endhint %}

### Emails

As previously mentioned, the application sends out emails to applicants and assignees. The email templates are stored in the parental leave api template module.

When developing locally you’ll see preview links for would-be emails where you can see how they would be rendered and click links.

## Setup

See [application-system](../../../../apps/application-system/README.md) setup on how to get started.

To run the application system you'll need to run three apps:

- `application-system-api`
  - Fetch secrets using: `yarn get-secrets application-system-api`
- `api`
  - Fetch secrets using: `yarn get-secrets api`
- `application-system-form`

Once you have everything running you can navigate to [http://localhost:4200/umsoknir/faedingarorlof](http://localhost:4200/umsoknir/faedingarorlof) and start developing.

### Local database

By setting up the application-system you'll have created a local postgres database on a docker image, if you haven't already you should setup a tool to interact with your database. For example [pgAdmin](https://www.pgadmin.org/download/).

You’ll find the relevant connection information in [the docker compose file](../../../../apps/application-system/api/docker-compose.base.yml).

## Investigating errors

When investigating errors on our enviornments we have two logging services. `Datadog` for backend services and `Sentry` for the client.

### Datadog

- env: `dev` | `staging` | `prod`
- service: `api` | `application-system-api`

### Sentry

- Can select `dev` / `staging` / `prod` from the environment dropdown
- Can filter by url with id to find a single application experiencing errors
  - `url:https://island.is/umsoknir/:id`

## Future work

### Screens for users that are no longer assignees

When the application is opened/refreshed by a user that was an assignee but no longer is, we might want to show them something - we get their national registry id so we could see if it is the other parent visting or the employer, even though they are not an assignee anymore and show them something relevant like "The application is no longer in a state you can interact with". This is too specific for the application system to know and handle, although the application system should show some message to a user visiting an application that is not an assignee.

### Localisation in emails

Emails are currently hardcoded, need to pass in localisation functions to be able to use translation strings. Also need to sync with service-portal to know what locale the user prefers.

### Other parent asks for personal allowance

Other parent should be able to ask the primary parent for personal allowance. Now only primary parent can ask the other parent for personal allowance.

### Non-custodial parent

If primary parent doesn't give non-custodial parent consent that they is allowed right of access during the parental leave (grant) they should not be able to apply for parental leave (grant).
