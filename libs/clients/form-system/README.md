# clients/form-system

This library was generated with [Nx](https://nx.dev).

## Running unit tests

Run `nx test clients/form-system` to execute the unit tests via [Jest](https://jestjs.io).

yarn nx run form-system-client:codegen/backend-client

## External field population

When an enabled field is opened in an application draft, Form System sends one
notification to the form's configured X-Road service with `command: "POPULATE"`
and `fieldIdentifier` (the field's configured identifier).

Return HTTP 200 with a `population.items` array. Do not send `kind`.
Use one entry for a single prefill or multiple entries to display multiple
items, including for national ID and text fields:

```json
{
  "population": {
    "items": [{ "value": { "nationalId": "1234567890" } }]
  }
}
```

Return `{"success":false}` if the lookup fails. The applicant cannot continue
past the screen until the lookup succeeds. Failed lookups are retried
automatically when the applicant returns to the screen.

For display items, return one or more entries in `items`. Each may specify
localized `label`, `subLabel`, and `tooltip` in `displayMetadata`. These replace
the field's display text as a group: if any metadata text is non-blank, omitted
labels, sublabels, and tooltips are not inherited from the field. If metadata is
omitted or all its text is blank, the item uses the field's configured text.
The field's information text is still shown once.
`displayMetadata` contains only display text; it has no `kind` property.

```json
{
  "population": {
    "items": [
      {
        "value": {
          "checkboxValue": false,
          "value": "confirm",
          "label": { "is": "Staðfesta", "en": "Confirm" }
        },
        "displayMetadata": { "label": { "is": "Staðfesta", "en": "Confirm" } }
      }
    ]
  }
}
```

For supported fields, value keys follow the field's value type. National ID
values require `nationalId` (10 digits) and can include `name`, `address`,
`postalCode`, and `municipality`. Text and message values require `text`;
checkbox values require `checkboxValue` and can include a string `value` and
localized `label`. Both are saved in the item's `value.json`, independently
of `displayMetadata`. Real-estate values require
`propertyNumber` (7 digits) and accept the additional asset value keys.
Screen saves keep only the keys applicable to each field in the stored value
JSON. Unrelated keys left by earlier saves are removed when that value is saved
again.
Each file upload slot can
include an optional string in its `value` object, for example
`"value": { "value": "proof-of-identity" }`. The string is saved as
`value.json.value` on that slot's row. Each new slot also starts with
`value.json.s3Key` set to `[]`. Omit the `value` object or send `{}` for a slot
without a value. Include `displayMetadata` for the slot's display text.
Do not return file contents or storage references. The applicant uploads
files using the rendered upload components.

For a real-estate field configured as a dropdown, the returned properties
become choices for one set of property inputs. For `DROPDOWN_LIST`, return
items with a string `value` and an optional localized `label` in each item's
`value` object. An optional item-level boolean `isSelected` sets the initial
choice for `DROPDOWN_LIST` only:
`{"value":{"value":"a","label":{"en":"Option A"}},"isSelected":true}`.
The first marked option is used if no answer is saved. The options and
`isSelected` live only in application memory and are fetched again on reload.
Only the selected answer is saved, without the flag.

There is no item-count limit. The 16 MiB response-size limit still applies.
Send `{"population":{"items":[]}}`
for a successful lookup with no results. Empty results are remembered only
until the draft is reloaded; saved non-empty results are reused. A populated
national ID field is fetched again on reopening the screen if both its ID and
name are empty.
Non-dropdown real-estate fields fetch on reopening the screen if all property
details are empty, even if display metadata remains.

### Local development

When the form service runs with `NODE_ENV=development` and `name` is unset or
`local`, marked national ID fields get a mock ID and name, real-estate fields
get two prefilled properties, file fields get two empty upload slots, and
checkbox fields get six unchecked items with localized labels, sublabels, and
tooltips. `DROPDOWN_LIST` fields get three localized choices with the first
marked as the default. The form still needs a non-Zendesk submission service
configured to enable `POPULATE`, but these lookups do not contact that service
locally.
Reload a draft to refresh dropdown choices. Use a fresh draft to see changes to
fixtures that are saved as field values.
