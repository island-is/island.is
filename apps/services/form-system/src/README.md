# Form System

## Quickstart

Ensure docker is running, then run the following when running for the first time:

```bash
yarn dev-init services-form-system-api
```

To start the app:

```bash
yarn dev services-form-system-api
```

These commands are just shorthands for the setup described below.

## URLs

- [Dev](https://beta.dev01.devland.is/form/<slug>)
- [Staging](https://beta.staging01.devland.is/form/<slug>)
- [Production](https://island.is/form/<slug>)

## API

The organization forms-list endpoint selects only table/action metadata and
returns `FormListItemDto` entries. Full form definitions are fetched separately
by ID; list requests do not load configuration or content columns.

### Initial setup

First, make sure you have docker, then run:

```bash
yarn dev-services services-form-system-api
```

Then run the migrations:

```bash
yarn nx run services-form-system-api:migrate
```

Fetch secrets

```bash
AWS_PROFILE=islandis-dev yarn get-secrets services-form-system-api
```

### Running locally

## Create form type

You need to run the admin portal

```bash
yarn start api
yarn dev services-form-system-api
yarn dev portals-admin
```

Open localhost:4200/stjornbord -> Log in as Gervimaður Færeyjar as 65° Arctic -> go to "Umsóknasmiður" -> Create new form type -> Select Zendesk under "slóðir" -> Give the form type the status Published

## Create / view form application

You can serve this service locally by running:

```bash
yarn start api
yarn dev services-form-system-api
yarn dev form-system-web
```

Open localhost:4242/form/<slug>

## Zendesk routing

Local environments (`name` unset or `local`) and dev deployments (`name=dev`)
always send applications to the configured Zendesk sandbox, including applications
for published forms. Stored production tenants and brand IDs are ignored there,
even when `NODE_ENV=production`.

## Application JSON

Application JSON fetched via X-Road and the sample JSON downloaded from the
admin portal both include `formName`, containing the form's Icelandic (`is`)
and English (`en`) names.
The downloadable sample uses fictional population data for fields configured
with POPULATE. Populated checkbox and file answers include `displayMetadata: { label }` beside
`json` only when their stored `displayMetadata.label` contains nonblank text in
at least one language. This export metadata contains only the localized label,
not sublabels or tooltips. Radio buttons, dropdowns, and asset dropdowns show only
one selected answer, not the transient option list. Radio and dropdown answer
labels remain in `json.label`. Zendesk forms and repeated multiset fields do
not receive population examples.
X-Road application exports, notification JSON, and the downloadable JSON sample
keep configured checkbox groups as one field with multiple values.
Each value includes `displayMetadata: { label }`
from its corresponding list item when the label contains nonblank text in at
least one language. This metadata is constructed during export, not stored with
the answer, and contains no sublabels or tooltips.

## Population and validation inputs

The request-connection migration adds `screen.input_field_ids` as a JSONB array,
defaulting to empty. Apply it before starting the updated service:

```bash
yarn nx run services-form-system-api:migrate
```

Field population connections use `field_settings.inputFieldIds`, requiring no
field-table migration. Both REST and GraphQL APIs expose `inputFieldIds`.
External POPULATE requests send selected saved earlier-screen answers in
`fields`; VALIDATE adds them to the current screen's answers. The service uses
persisted configuration, not caller-supplied connected IDs, and filters answers
by screen order and application visibility, including multiset row visibility.
Each answer retains its own screen identifier and existing application-JSON
field/value structure. Copies and imports remap stored connections.
Notification value objects omit properties whose values are null or undefined.
Values such as zero, false, empty strings, and empty arrays are preserved.
Stored answers and submission JSON are unchanged.
Screen input IDs must be UUIDs. When updating a screen, omit `inputFieldIds`
or pass `null` to preserve connections, or pass `[]` to clear them.
Family values without a configured subtype
retain spouse fields, including marital status. Repopulating cleared national-ID
values removes surplus cleared rows in the same transaction; meaningful saved
answers are preserved.
For national ID, email, phone number, and ISK amount fields, enabling Populate
exposes a read-only checkbox in the admin portal. Both Populate and Read-only
must be enabled for the input to be read-only in the live form and preview.
Turning off Populate clears the Read-only setting.
ASSETS population supports both REAL_ESTATE and VEHICLE. Vehicle items require
a nonblank `registrationNumber` and may include `model` and localized `color`;
real-estate items still require `propertyNumber`. Vehicle dropdown options are
returned transiently, without saving unselected choices as answers. Manual
vehicle population preserves meaningful saved registration/model/color values,
while cleared values can be repopulated. Local development mocks use the
configured asset type.
ISK_NUMBERBOX population requires an `iskNumber` string using the existing ISK
format, for example `{ "iskNumber": "-125.000" }`. Amounts are whole kronur
with dot-separated thousands and an optional leading minus sign for negative
amounts. `"0"` is valid. Saved amounts, including
zero, are preserved. Cleared amounts can be repopulated despite old metadata.
EMAIL and PHONE_NUMBER population require `email` and `phoneNumber` strings
matching the existing input formats, for example `{ "email": "demo@example.com" }`
and `{ "phoneNumber": "+3545812345" }`. NUMBERBOX requires a finite JSON
`number`, for example `{ "number": 125 }`; zero, negative numbers, and decimal
numbers are accepted. Numeric strings are rejected. Saved answers, including
numeric zero, are preserved; cleared answers can be repopulated despite old
metadata. Normal field validation still applies to populated answers.

**Breaking change for POPULATE providers:** Only `CHECKBOX` items may include
`displayMetadata.isRequired`. Other field types previously ignored this key.
Providers must now omit it entirely for non-checkbox items. Sending it even
as `false` on a `FILE` item, for example, rejects the entire response with HTTP 502.

CHECKBOX population accepts an optional boolean `items[].displayMetadata.isRequired`.
For example, `{ "value": { "checkboxValue": false }, "displayMetadata": { "label": { "is": "Samþykki" }, "isRequired": true } }`
requires that checkbox even if the field itself is optional. The flag is stored
in the value row's display metadata, not in the answer JSON. If no item is
marked, the field-level requirement applies.
RADIO_BUTTONS population returns transient options with unique, nonblank
`value.value` identifiers and optional localized `value.label` or
`displayMetadata.label`. At most one item may have `isSelected: true`.
Saved selections are preserved; the default is applied only when unanswered.
Unselected options are never persisted as answers. Empty option lists are valid.

Local runs (`name` unset or `local`) print outgoing POPULATE and VALIDATE
notification payloads, including selected input values, to the server console.
Local POPULATE mock requests are also printed, marked with `local mock`, even
though they do not contact the external service.
Authentication headers and `audkenni` are excluded from these logs. Other
commands and named deployed environments do not log request payloads.

## Application PDFs

Pages have no decorative blue line along the top edge.
Application PDFs display the organization's stored `logo.is` in the top-right
header on the first page only, regardless of the PDF language. Content starts below the
header and footer positions are unchanged. Logos are loaded from Contentful as
PNG images; organizations without an Icelandic logo produce PDFs without one.
Logo download failures are logged and do not block user or X-Road PDF downloads.
Children are displayed without numbering, with a blank line between each child.
Information text above ordinary fields has tighter spacing beneath it;
MESSAGE body spacing is unchanged.
MESSAGE fields with `fieldSettings.hasLink` enabled display a clickable link
below their body using the localized `buttonText` label and configured `url`.
URLs use the same HTTPS formatting as the screen button. Link text is included
in pagination measurements. Missing URLs or labels are logged and the link
is omitted without removing the message.

## Multiset output

PDFs and Zendesk tickets follow the summary screen's multiset grouping: standalone
fields before the multiset appear first, followed by each row's fields together,
then the remaining standalone fields. Multiple groups are numbered once per
group, not separately for each field. Hidden dependent rows are omitted, and
standalone fields and attachments are not duplicated across groups.
Messages retain their content without affecting answer grouping or row counts.
Zendesk custom fields also omit hidden row answers and retain the original row
numbers for visible answers.

## File upload defaults

New FILE fields default to one `.pdf` file with a maximum size of 10485760 bytes
(10 MiB). The field-type options expose the same defaults when selecting FILE
in the editor. Existing fields retain their saved upload settings.

## Field content migration

The field-content migration renames `field.description` to
`field.information_text`, adds localized `field.tooltip`, and removes
`field_settings.hasDescription`. Existing text/number descriptions move to
`tooltip`; checkbox descriptions move to `field_settings.subLabel`; message
bodies remain in `information_text`. The migration preserves checkbox `isLarge`
values and clears both sublabel languages when `isLarge` is false. Text and number
descriptions become tooltips only when the original setting was enabled.
No legacy backup column is added. Rollback derives `hasDescription` from whether
the restored description has nonblank text in either language; the original flag
cannot be recovered exactly.
Only version-2 form exports are supported by `formExportSchema` and `importForm`;
version-1 imports fail validation and must be exported again using the updated service.

Apply migrations before starting the updated service. REST and GraphQL field APIs
no longer expose or accept `description` or `hasDescription`; clients use
`informationText`, `tooltip`, and `fieldSettings.subLabel`.
PDF information text and checkbox sublabels use only the requested language.
Checkbox sublabels appear on a new line directly beneath the field name, using
the same font and size inside the field's value box.
Information-text markup is converted to decoded plain text before measurement
and drawing; line breaks are preserved. Tooltips are not included in PDFs.

## List item content migration

The list-item migration renames `list_item.description` to `tooltip`, preserving
existing localized help text, and adds nullable `list_item.sub_label` for
localized text below an option's label. Apply the migration before starting the
updated service. REST and GraphQL list items use `tooltip` and `subLabel`.
The form editor and applicant view support both on radio options. Generate new
form exports after applying this change; older exports are not converted.
Rolling back removes stored sublabels.

## Publishing and archiving forms

Publishing a form in development deletes its applications' events before deleting
the applications, within the publishing transaction. Attachment references are
cleared in that transaction, and S3 objects are deleted only after commit.
Deleting test applications follows the same post-commit storage cleanup order.
A rollback or commit failure in either operation leaves stored attachments intact.

Archiving a published form deletes its draft applications, including test drafts,
their application events, and their uploaded files. This also applies when
publishing a replacement archives the previous form version. Non-draft
applications, their events, and their files are preserved for worker pruning.

Unpublishing also deletes all forms derived from it in the
`published_being_changed` state, together with all of their applications and
application events, within the same transaction. This includes non-draft and test
applications on those revisions. Events are deleted before their applications.
Attachment keys are collected and their value references are cleared within the
archive transaction. Uploaded files are removed from storage only after the
transaction commits successfully. The confirmation
dialog always warns about revision deletion, even if the local list is stale.
Creating an editable revision also shows a toast warning that unpublishing the
original form will delete the revision.
Form responses include the revision's original form ID (`derivedFrom`) so the
admin portal also removes newly created revisions from state when unpublishing.

Draft creation locks the form row and rechecks its status and accessibility
inside the creation transaction. Archiving takes the same lock, so a concurrent
creation either commits before archiving or is rejected after the form is archived.

Draft and revision applications are locked during deletion. Submission takes the same
row lock and verifies that the application is still a draft before sending it.
The lock is held through the external send and the completed-status update.
Application and form reads during submission reuse the submission transaction.
Draft and revision attachment references are updated using the same database
transaction as application deletion. A rollback or commit failure leaves the S3
objects intact. S3 deletion errors, including a false result from the storage
service, are logged and propagated. When post-commit deletion fails, the database
cleanup remains committed; failed objects require separate storage cleanup,
not another archive attempt.
File-reference cleanup accepts both key arrays and legacy single-key strings.
It also parses stringified JSON values and preserves their other properties
when removing a key. Invalid JSON is logged and rejected without saving.

Deleting an application from the applicant's "My applications" list removes its
events and values transactionally, then deletes its uploaded S3 files after
commit. Application ownership and delegation checks still apply. A failed
transaction leaves the uploaded files intact; post-commit storage errors are
logged and propagated.

## Code owners and maintainers

- [Advania](https://github.com/orgs/island-is/teams/advania/members)
