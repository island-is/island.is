# clients/form-system

This library was generated with [Nx](https://nx.dev).

## Running unit tests

Run `nx test clients/form-system` to execute the unit tests via [Jest](https://jestjs.io).

yarn nx run form-system-client:codegen/backend-client

## External field population

When an enabled field is opened in an application draft, Form System sends one
notification to the form's configured X-Road service with `command: "POPULATE"`
and `fieldIdentifier` (the field's configured identifier).

Return HTTP 200 and a `population` object. For a plain prefill, return a `value`
with the expected property for that field:

```json
{
  "population": { "kind": "value", "value": { "nationalId": "1234567890" } }
}
```

Return `{"success":false}` if the lookup fails. The applicant cannot continue
past the screen until the lookup succeeds. Failed lookups are retried
automatically when the applicant returns to the screen.

For display items, return one or more entries in `items`. Each may specify
localized `label`, `subLabel`, and `tooltip` in `displayMetadata`. These replace
the corresponding field text for that item. The field's information text is
still shown once.

```json
{
  "population": {
    "kind": "items",
    "items": [
      {
        "value": { "checkboxValue": false },
        "displayMetadata": { "label": { "is": "Staðfesta", "en": "Confirm" } }
      }
    ]
  }
}
```

Field payloads use `nationalId` (10 digits), `text` (text or message),
`checkboxValue`, or `propertyNumber` (7 digits, optionally with `address`).
Messages and file upload slots use `kind: "items"`. For upload slots, omit
`value` (or send `{}`) and include only `displayMetadata` for each slot.
Do not return file contents or storage references. The applicant uploads
files using the rendered upload components.

A response can contain up to 50 items, with a 16 MiB response limit.
Send `{"population":{"kind":"items","items":[]}}`
for a successful lookup with no results. Empty results are remembered only
until the draft is reloaded; saved non-empty results are reused.
