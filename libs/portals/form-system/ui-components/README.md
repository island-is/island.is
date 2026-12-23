# portals-form-system-ui-components

This library was generated with [Nx](https://nx.dev).

## Field content

Fields store localized `informationText` above their inputs and localized
`tooltip` help text. `MESSAGE` uses `informationText` as its body instead of
rendering a second information block. Applicant fields do not display
`informationText` or `tooltip`, including previously saved tooltip content.
Populated messages retain their configured URL button beneath the populated
content when `fieldSettings.hasLink` is enabled.
Populated fields render every value, including values without item metadata.
Within a multiset group they render only that group's value. Item metadata
without non-whitespace label text in either language retains the configured
field name, even when the item has a tooltip. A label with text in only one
language still overrides the configured name.
Those values retain the field's labels; an item tooltip takes precedence over
the field tooltip, which is used when the item omits one.
ASSETS / VEHICLE supports populated registration numbers, models, and localized
colors. Vehicle dropdowns use supplied population options instead of fetching
the user's vehicle list, including when the supplied list is empty. Selecting an
option saves its supplied details rather than deriving them from its display
label. Supplied options cancel obsolete list pagination and lookups.
Vehicle dropdowns also display read-only model (**Tegund**) and color (**Litur**)
inputs beneath the selection, restoring saved details and updating both on
selection or clearing.
Manual populated values do not trigger lookups unless the registration number changes.
Admin previews use local vehicle samples without registry requests.
ISK_NUMBERBOX population displays supplied `iskNumber` strings through the
existing currency input, including its thousands separators and `kr.` suffix.
Saved amounts, including zero, are preserved; preview mock amounts remain local.
EMAIL, PHONE_NUMBER, and NUMBERBOX population uses the existing email, phone,
and numeric inputs. Their supplied `email`, `phoneNumber`, and numeric `number`
values remain editable. Saved answers, including numeric zero, are preserved;
admin previews use local samples without external requests.
RADIO_BUTTONS population replaces configured choices with transient options,
including empty lists. Selections use the supplied identifiers, so duplicate
labels and translated labels remain distinct. An optional default applies only
to unanswered fields; saved selections are preserved and validated against the
current options. Local admin previews use the same selection behavior.
Radio options use two columns at the `lg` breakpoint by default.
`fieldSettings.isSingleColumn: true` displays one option per row at every
viewport width. Missing or false values retain two columns on larger screens;
smaller screens always display one option per row.
Live screen population errors show two recovery bullets: reload the page or try
again later. They do not show the email-contact bullet used by page-load errors.
Checkboxes store their localized sublabel in `fieldSettings.subLabel`. Standard
and large checkboxes both display it when the active language contains
non-whitespace text; no `hasDescription` flag is required.

Information text above inputs and message bodies support `<strong>` and `<em>`,
including nested formatting, while preserving line breaks. Other HTML tags and
all attributes are removed before rendering.
Author-configured checkbox labels, sublabels, and group headings
support the same `[link text](https://example.is)` syntax as information text.
Links open in a new tab without changing the checkbox selection.
The summary, application PDF, and Zendesk ticket body also render these links.
Provider-supplied checkbox labels and sublabels are displayed as plain text,
not interpreted as HTML or link markup. If the provider supplies a checkbox label
without a sublabel, the PDF and Zendesk ticket omit the configured sublabel
beside that choice. If the provider supplies neither a label nor a sublabel,
both outputs keep the configured sublabel and its links.
PDF links use dark, underlined text without an icon.

The editor uses a separate toggle for the checkbox sublabel, like the information
and tooltip editors. The `isLarge` setting controls the bordered style
independently. Preview and live applications use the same content rendering.
Checkbox and radio-option tooltip icons are separate buttons: opening help does
not change the selection or submit the form, including for large checkboxes.
The icon turns blue on hover and stays blue while its tooltip is visible.
Only checkbox squares and radio circles change selection when clicked; captions,
sublabels, and surrounding cards do not. Keyboard activation remains supported.
The PREMISES data-collection agreement uses this same interaction in both the
admin preview and live applications: only the checkbox square toggles agreement,
not the caption or surrounding card.

## Number validation

Decimal number fields accept either a comma or a period and display the active
language's decimal separator in both live forms and preview. The result is
stored as a number. Integer fields are unchanged.

Number fields validate their configured value and digit-count limits. In live
applications, `allowProceedOnValidationFail` permits forward navigation despite
these errors, as it does for other inputs. Validation still runs, and the parties
section always requires valid input.

## Family fields

The FAMILY / CHILD table uses the National Registry V3 applications client
(MidlunUmsoknir), calling `GET /Einstaklingar/{kennitala}/forsjaUndir` for the
logged-in user through `formSystemCustodyChildren`. The existing client returns
child national IDs; names are fetched using its MidlunUmsoknir `/lite` lookup.
It lists children in the user's custody,
not biological children outside custody, and does not use `logforeldrar`.
There are no child-source settings. The returned list is cached on the field
for subsequent renders.
Child fields always display all custody children in a table with names, national IDs, and a
checkbox at the end of each row. National IDs in the table have a hyphen after
the first six digits; stored values and selection identifiers remain unchanged.
Children are unchecked by default; saved
selections are restored, including an empty selection. Saving the screen
replaces the field's values with one name/national-ID value per selected child,
removing values for unchecked children. Reopening an application preserves the
child field with an empty value list when all children were unchecked; other
field types still require stored values to appear. The summary shows only saved selected
children, with a separate name/national-ID block for each child using the
national-ID field layout rather than a table. It does not rely on the cached
registry list.
If a required child field has no selected children, its summary displays the
standard red "Vantar gildi" indicator. Optional empty selections display
"Engin börn valin." instead.
The obsolete child `isDropdown` setting is ignored and excluded from child
field settings; assets and payment fields still support it. Required child
fields show a black asterisk after the field name and require at least one
selected child. Optional fields permit an empty selection.
Selection validation errors are announced and associated with the checkbox group
until the selection becomes valid. Empty
lists and lookup failures are displayed explicitly. Lookup failures keep the
field name and table headers visible, with the error message inside the table
body, without overwriting selected values. Child fields use mock
children in preview without fetching or caching registry data.
In live applications, forward navigation is disabled while custody children
are loading, including for optional fields and when validation bypass is enabled.
Loading guards are cleared on success, failure, or leaving the field; backward
navigation remains available.

## Summary display

Number fields use the active language's number format in the summary and PDF
(for example, `3,14` in Icelandic and `3.14` in English). Saved values remain
numeric.

Zendesk ticket answers use the language active at submission or when payment
starts for forms submitted after payment.

National-ID, family, and applicant summaries display the name above the national
ID, including each selected child.
Multiset child-family summary groups show only the child at that group's value
index. Non-multiset summaries and displays without an index retain the full
selected child list.
Selected children sit directly below the field heading, with spacing retained
between children and no extra gap between each child's name and national ID.
National-ID fields also use no extra gap between name and national ID, while
retaining spacing before address details.

## Asset fields

Vehicle registration and property-number inputs use the full width on mobile.
Read-only asset details have spacing between rows when stacked, while retaining
their existing desktop column layout.
Supplied real-estate options and the selected label follow the active language
without changing the saved property number.
When supplied options arrive, ordinary property-list loading is cancelled and
previous list-fetch failures are cleared. Restoring a supplied selection
revalidates the property-number field without bypassing required-field checks.
Supplied address, postal-code, and municipality values are also revalidated
to clear stale errors; an empty required address remains invalid.
Selecting a supplied option also invalidates pending property lookups, so their
responses cannot overwrite the selection. Removing supplied options restores
the ordinary list-fetch path.

## Preview mock data

Edit [`src/lib/previewMockData.ts`](src/lib/previewMockData.ts) to maintain
sample data, grouped by field type and, where relevant, subtype. Field
components use this data only when `isPreview` is true, which is shared by the
admin inline preview and preview modal. To support another field type, add its
data to this file and consume it in that component's preview path instead of
requesting live data.

Population samples are kept in the same file and applied only to local admin
preview state when `shouldPopulate` is enabled. They supply item metadata and
transient options without external requests or edits to the saved configuration.

The CHILD mock includes two custody children. Preview mock lists ignore cached
real children and are not written to the field configuration.

Bank account fields do not request or prefill profile bank information in
preview, even when it is cached. When `fetchBankAccountFromMyPages` is enabled
(the default), they prefill the mock bank account instead. Saved values and
manual edits are preserved.

Pasting a complete account number such as `1111-11-111111` into any bank-account
input fills all three fields, preserving leading zeros. Pasting an individual
part keeps the normal single-field behavior.

On mobile, bank account fields show the bank and ledger inputs side by side,
with the account number on a separate row, slightly wider than the bank input.
Tablet and desktop layouts keep all three inputs on one row.

## Running unit tests

Run `yarn nx test portals-form-system-ui` to execute the unit tests via [Jest](https://jestjs.io).
