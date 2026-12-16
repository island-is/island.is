# form-system

This library was generated with [Nx](https://nx.dev).

## Running unit tests

Run `nx test form-system` to execute the unit tests via [Jest](https://jestjs.io).

## Running codegen

yarn nx run portals-admin-form-system:codegen/frontend-client

## Population and validation request connections

Enabling **Sækja gögn þegar skjár opnast (POPULATE)** on a field or
**Senda skjá/umsókn til yfirferðar (e. validation)** on a screen reveals a
**Velja reiti af fyrri skjám til að senda svör með beiðni** switch. Turn it on to
select answer fields in the navigation. Only fields on earlier screens are
selectable, ordered by section and screen display order; fields on the current
or later screens cannot be connected.
The Populate/Validate request-input Tengja navigation shows Aðilar and input sections;
Gagnaöflun, Yfirlit, Greiðsla, and Staðfesting are omitted, including their screens
and fields. Eligibility still uses the full form order when the target screen is
in an omitted section.
The regular field-settings Tengja (outside Populate) and the Aðilar login-type
Tengja still show Greiðsla as a selectable dependency.
Aðilar is a heading only in Tengja: it cannot expand, has no checkbox, and does
not display its screens or fields. This heading is also shown in the regular
field-settings Tengja outside Populate, without duplicating the Aðilar login-type heading.
The switch sits to the left of its label, indented beneath its enabling checkbox.

Population selections are stored in `fieldSettings.inputFieldIds`; validation
selections are stored in `screen.inputFieldIds`. These are independent of
visibility dependencies and currency `fieldsToSum`. Turning off the request-input switch
retains the saved selections. Disabling population or validation prevents its
request without discarding selections. Copies, editable revisions, and imports
remap connections to the new field IDs.
Screen saves are serialized so rapid connection changes cannot be overwritten
by a delayed earlier request.
Screen drops renumber the affected sections to keep request-field eligibility
consistent with the navigation order.

POPULATE requests include the selected saved earlier answers. VALIDATE requests
include the current screen's answers plus the selected saved earlier answers.
Hidden sections, screens, fields, and multiset rows are omitted. Deleted fields
and connections that no longer precede the target after reordering are not sent.
Changing a connected answer or its effective visibility invalidates only its
dependent dropdown or
real-estate or vehicle options, which are fetched again on returning to their screen.
Hidden input answers are treated as absent, including hidden multiset rows.
Invalidated request generations cannot apply stale results, even if an answer
changes back to its previous value while a newer request is loading.

The inline field preview sits inside the initially collapsed **Sýnishorn**
accordion instead of a separate **Sjá sýnishorn** checkbox. Its contents mount
only while the accordion is expanded, without a surrounding border.
Each field-settings accordion (Populate, Sýnishorn, Identifier, Zendesk, and
advanced date settings) has a white background with a single top divider and no
bottom divider.
The nested population examples accordion is indented with a light-blue background
and has no dividers.
Top-level accordions have no extra gap between them, leaving their header labels
centered between divider lines when collapsed. Nested spacing and existing
expand/collapse behavior are preserved.
The identifier input and its editing toggle sit inside a separate, initially
collapsed **Identifier** accordion. Existing read-only restrictions still apply.
Both accordion headers have matching top spacing and can be opened independently.
Their open/closed states are tracked in the parent editor and retained when
switching fields.
Screen settings use the same **Identifier** accordion and share its open/closed
state with field settings, retaining it when switching between screens and fields.
Screen Identifier and Validate accordions also use white backgrounds, top-only
dividers, and compact spacing. The nested validation examples accordion is
indented with a light-blue background and no dividers.
Switching screens keeps Identifier open without a closing animation; only
explicit toggling changes its expanded state.
Every editable screen on a non-Zendesk form has a **Validate** accordion with
its own validation checkbox and Tengja controls. There is no form-wide validation
setting. When selecting a screen, the accordion starts open if
`shouldValidate` is true and closed otherwise. Opening or closing it does not
change validation settings or saved request connections.
A collapsed **Dæmi um beiðni og svar**
section below Tengja shows full-width VALIDATE request, successful response, and
validation-error response examples with explanations and no copy buttons.
Requests use current-screen answers followed by selected earlier-screen answers;
MESSAGE fields are omitted. Example answers and personal/application identifiers
are fictional and never read saved values. Saved PARTIES connections are excluded
from both VALIDATE and POPULATE requests and their examples. External responses use
`screenError.hasError`, with localized `title` and `message` for errors, not the
internal `operationSuccessful` or `screen` response wrappers. The examples remain
available when validation is unchecked or in read-only mode, without sending requests.
Zendesk forms show their existing **Zendesk reitur** checkbox and field-ID input
inside a **Zendesk** accordion, initially open when the checkbox is checked.
Opening or closing the accordion does not change the mapping. Unchecking the
checkbox still disables the mapping and clears its field ID.
Population settings sit inside a **Populate** accordion, initially
open when the field's POPULATE checkbox is checked. It contains both the checkbox
and the request-connection selector. Opening or closing it does not change
population settings or saved request connections.
For dropdown fields, selecting **Tilbúnir fellilistar** asks for confirmation
if the field has Populate settings or request connections. Confirming clears
those settings and hides the Populate accordion before a predefined list is
chosen. Cancelling leaves the field unchanged. If there is nothing to clear,
the mode switches without confirmation.
The collapsed **Dæmi um beiðni og svar** section below Tengja shows read-only
POPULATE request and response JSON without sending requests. Examples adapt to
the field type, asset subtype, identifiers, and selected earlier-screen inputs.
Answers and application/person identifiers are fictional; saved answers are
never read. Response examples include optional localized display metadata and
choice defaults, with an explanation of options versus populated values.
Response examples include tooltips only for field types offering Hjálpartexti
or radio options offering Upplýsingabóla in Listasmiður.
Only CHECKBOX response examples include `subLabel`.
CHECKBOX examples use `displayMetadata.label`, `displayMetadata.tooltip`,
`displayMetadata.subLabel`, and the optional boolean `displayMetadata.isRequired`;
their values contain `checkboxValue` and an optional
stable `value` identifier, not a label.
The preview and local POPULATE mock require only the first checkbox.
DROPDOWN_LIST examples omit `displayMetadata`; option labels are in `value.label`.
FILE upload-slot titles use `displayMetadata.label`; population slot identifiers
are in `value.value`, not a label. Uploaded answers store storage keys separately
in `json.s3Key`. Provider-supplied storage keys are not allowed. Missing or blank
metadata labels use the configured field name.
Checkbox and file metadata labels are used in the web form, application summaries,
and PDFs. JSON submissions, notification fields, and the downloadable JSON example
include `displayMetadata: { label }` beside each checkbox/file answer's `json` only when
the stored metadata label is nonblank in at least one language. This object
contains only the label, not sublabels or tooltips; stored values remain unchanged.
Until a submission URL is selected, the editor shows both external-service and
Zendesk settings, including on copied forms. Selecting an external service asks
for confirmation if Zendesk custom-field mappings would be removed. Confirming
removes only those mappings, not identifiers, list sources or organization settings.
Zendesk submission forms do not support POPULATE and do not interpret display metadata.
Switching the submission service to Zendesk clears every screen's saved
`inputFieldIds` to `[]` and removes `shouldPopulate`, `inputFieldIds`, and
`isReadonly` from every field's settings, preserving other settings. This is
saved atomically with the submission-service change and mirrored in the editor.
Switching back does not restore the removed connections or settings.
The editor asks for confirmation before switching if any Populate or Validate
settings or request connections would be removed. Cancelling leaves the form
unchanged; forms without these connections switch immediately.
Submission-service choices and the eligibility validation checkbox are disabled
while a submission-service change is pending, even when switching settings tabs.
Form updates wait for pending field and screen saves. Saves queued during a
submission-service change wait for it to finish and omit the removed connection
settings when Zendesk is active. Field and screen updates also lock the owning
form while saving, so stale requests cannot restore connections after cleanup.
Fields are reloaded after the form lock is acquired so name-only edits preserve
current settings. A failed earlier form request does not cancel later form
edits, but failed pending field or screen saves still prevent cleanup.
Application and preview projections disable retained population settings for Zendesk
forms and repeating multiset fields other than dropdowns and radio buttons,
without changing the saved form configuration.
Radio validation uses the resulting effective mode: populated identifiers when
active, configured-answer labels otherwise.
ASSETS / REAL_ESTATE and VEHICLE examples and preview options also omit `displayMetadata`.
Real-estate population-list labels use the property number and address.
RADIO_BUTTONS examples also use `value.label`, omitting metadata labels while
retaining the option tooltip in `displayMetadata`.
NATIONAL_ID detailed examples omit metadata labels while retaining tooltips.
Local service population mocks follow these same metadata rules.
They are used only for applications with `isTest === true` when
`NODE_ENV === 'development'` and the environment name is `local` or unset.
Non-test applications use the real provider even when running locally.
Examples remain available when POPULATE is unchecked, disabled, or read-only.
Examples use full-width blocks: request first, then a values-only response and
a detailed response with supported metadata or defaults. CHECKBOX and FILE fields
show only the detailed response. Real-estate and vehicle fields show only the
values-only response, since a detailed response adds nothing. A single response
is headed **Response body** without a simple/detailed suffix.
Each has its own explanation.
The POPULATE checkbox uses the large variant. For real-estate dropdowns, its
sublabel explains that
population replaces the own-property list instead of fetching it.
An empty population response for a standalone vehicle field retains one editable
saved row and its ID. Non-empty responses still remove surplus cleared rows.
Vehicle fields also support POPULATE. In own-vehicle dropdown mode, supplied
population options replace the registry list and carry the registration number,
model, and localized color through the notification mutation; the checkbox explains this in its
sublabel. In manual-entry mode, population supplies registration numbers, models,
and localized colors, preserving meaningful saved answers.
Vehicle population values accept registration, model, and color keys, not
real-estate keys such as `propertyNumber`.
ISK_NUMBERBOX fields also support POPULATE and request connections. Their
preview uses a mock ISK amount while retaining saved amounts, including zero.
EMAIL, PHONE_NUMBER, and NUMBERBOX fields also support POPULATE and request
connections. Previews use local sample values and preserve saved answers,
including numeric zero; cleared values can be populated again.
Continuing with an empty required email field shows **Krafist** even if the
field was never focused.
Phone population values must contain a digit as well as satisfy the supported
formatting characters and length; formatting-only strings are rejected.
RADIO_BUTTONS fields support POPULATE and Tengja connections. Supplied options
replace the configured list without saving unselected choices. At most one
option may be the default; a saved selection takes precedence. Preview options
and edits remain local.
Dropdown-list fields use the sublabel **Ef populate er valið kemur það í stað
listans** to explain that population replaces the configured list.
For a required custom dropdown without populated options, a configured choice
with a nonempty Icelandic label satisfies the required rule even if its optional
backend `value` is blank.
These four accordions render immediately when initially open; only subsequent
user toggles animate.

Population works in both the inline field preview and screen/section previews
using local mock data, without sending POPULATE or registry requests. Enable
the field's POPULATE checkbox to preview text, messages, national IDs, checkbox
items, upload slots, dropdown options, and real-estate or vehicle values or options.
Item labels, sublabels, tooltips, and message URL buttons use the same rendering
as live fields. Preview answers and choices remain local, survive navigation
and configuration-label changes, and appear in the summary without modifying
the editor's field values. Repeated custom dropdowns and radio buttons can use
population, matching live screens. Each row uses the same options but stores
its own selection.
For other fields that support population, the Populate accordion stays visible
in a multiset, but its checkbox is disabled with an explanation. Request connections
are hidden while population is inactive; the saved setting and connections remain.
The inline preview also respects population eligibility: a checked but disabled
POPULATE setting does not apply mock answers or options. When a field becomes
ineligible, local mock answers are reset to its configured values without
changing the saved POPULATE setting.
For those other field types, enabling **Hluti af fjölmengi** is disabled while
POPULATE is checked. The explanation asks the editor to turn POPULATE off first.
Existing fields with both settings checked can still turn multiset off.

## Field text editors

The base field editor has independent toggles for information text and tooltip
text. Each reveals both language inputs and starts enabled when either language
has non-whitespace content. Clear both languages before switching a toggle off.
These toggles do not add stored field settings.
Message fields always show both information-text language inputs without a toggle.
HTML guidance for `<strong>` and `<em>` appears above information-text inputs
whenever they are visible, including when their toggle is enabled.
Tooltip editing is only available for text, number, checkbox, email, and
national-ID fields. National-ID tooltips appear on the editable national-ID input,
not on the name or address fields populated by the lookup.
Phone-number fields do not support tooltip editing or display.
Applicant fields do not support tooltip editing or display either; saved applicant
tooltips are ignored.
Applicant settings show Icelandic instructions above each name input, with
role-specific examples for both the Icelandic and English section headings.
These headings are not personal or company names.
Email tooltips appear inside the email input, not above it.
Automatic English translations target the originating field and do not overwrite
English edits made while a translation request is pending.
Completed translations save that field's current data even after selection
changes. Results for deleted fields are discarded without updating local state
or saving.
Full-field saves are serialized per field, including automatic translations and
subsequent manual edits, so a delayed translation save cannot overwrite a later
saved edit. Updates to different fields can proceed independently.

## Family settings

FAMILY fields with type "Umsækjandi" (APPLICANT_INFO) or "Maki" (SPOUSE) do not
show the "Krafist" checkbox. Applicant information is read-only. Other family types
retain the required setting. Existing saved required flags are not changed.
For CHILD fields, the checkbox is labelled "Krafist (Merkir að a.m.k. eitt barn
þarf að vera valið)" to clarify that at least one child must be selected.
The child required checkbox uses the full settings-row width for its longer label.

Selecting "Barn" shows guidance below the dropdown explaining that it contains children in
the applicant's custody, regardless of kinship.
This guidance is also visible in read-only mode.
Child fields always display all custody children in a table; there are no
display-mode options or child `isDropdown` setting. Asset and payment-quantity
fields retain their own dropdown settings.
Each table row ends with a checkbox, initially unchecked. Saved selections are
restored when returning to the screen, including when every child was unchecked.
Child fields cannot be part of a multiset and do not show the multiset option.
Selecting the child family type clears multiset membership. Opening editable
settings also clears any previously saved child multiset membership.
These changes update both editor state and the saved field. The form-system
data migration also clears existing child-family multiset membership.

## Multiset dependencies

Multiset group numbers appear directly above their fields, with normal field
spacing before the number and no extra group indentation.
Each number belongs to the first field visible in that row. When resuming an
application, an incomplete section without a visible incomplete screen remains
selected with no current screen.
Summary rendering and required-field validation count visible repeated messages
when determining multiset rows, matching the input screen. Messages themselves
are not displayed as answers.

Checkbox, radio-button, and dropdown fields can control dependencies while part
of a multiset. Dependent fields in the same multiset follow the controlling
value in their own row. Dependents outside that multiset are visible while any
parent row selects their controlling value. Removing the last selected row
updates those dependencies. Hidden row controls do not contribute selections or
required-field errors. Live forms and previews with connections use these rules;
unrestricted previews continue to show every field.
Submitted JSON and PDFs omit values from hidden dependent rows while saved
application values keep their original row indexes for reopening.

## Login type dependencies

In the **Aðilar** settings, leaving an applicant's Icelandic heading saves both
the Icelandic heading and its English translation, including browser-autofilled
values in an English field that has not been focused.
Both heading inputs retain the cursor position when editing within the text.
New applicants are created with saved Icelandic and English headings matching
the examples for their applicant type. These defaults remain editable and do
not replace headings on existing applicants.

Under **Skref → Aðilar**, select a login type and turn on **Tengja**. Use
the navigation checkboxes to link input sections, screens, or fields to that
login type. Selecting a different login type exits connection mode.
While **Aðilar** is selected, the navigation marks saved links for the selected
login type, even when **Tengja** is off.
An item linked to multiple login types appears for any of those types. If it
also has a checkbox or list dependency, one of those input rules must match too.
Use **Skoða með tengingum** in **Skref → Aðilar** to try each login type
before publishing.

## Forms list

The forms-list query requests only the ID, Icelandic name, slug, modification
date, status, submission-service URL, accessibility flag, last editor, and source
form ID. The service selects only those columns, without loading form content,
settings, or dependencies. Organization options remain available.
Opening the editor or validating publication still fetches the complete form
on demand.
Form-system admins see a right-aligned "Allar stofnanir" row with status totals
across all organizations above the organization picker and its help text.
These tags are not clickable and have no hover effects. The totals are
calculated on the server and do not change with keyword search or organization
selection. While totals load, loading dots appear in the reserved row so the
organization picker and forms list stay in place.
Status totals for the selected organization's forms appear in a horizontal row
below the "Sía eftir leitarorði" keyword search, using the table's status
tags. Totals include all loaded forms, regardless of the search term.
Clicking a status tag moves matching forms to the top without hiding other
statuses or changing the search term. Hover and focus use each tag's matching
color (green, blue, or purple), with a visible keyboard-focus outline. Clicking
outside removes the highlight without changing the chosen sort order.
Sorting by name or last-modified date clears the selected priority. The "Staða"
table heading is not sortable; use the status tags below the search field instead.
The "Nýtt" and "Flytja inn" buttons remain on the left.
Opening an editable form with the pencil updates its modified date, even if no
edits are subsequently saved. The eye (read-only) action does not update it.

## Applicant headings and family fields

Applicant headings save when leaving either language input. If saving fails,
the edited headings stay visible and can be retried by leaving either input
again. Switching panels keeps heading drafts and pending saves. Preview waits
for pending heading saves and shows the last saved heading if a save fails.
Saved Required values on Applicant Info and Spouse family fields remain
in effect until cleared; clearing the checkbox hides it without changing the
family type.
Switching a field to Applicant Info or Spouse clears Required and hides its
checkbox.

## Publishing

After a publish request fails, the forms list refreshes from persisted state:
publishing may already have committed before attachment cleanup failed.
If the refresh also fails, the operator is told to reload before retrying.

## Data collection preview

The Gagnaöflun settings offer only "Skoða skjá", including in read-only mode,
without "Skoða með tengingum". The preview opens on the data-collection section.
This button is left-aligned on its own row above the left-aligned Gagnaöflun heading;
other screens retain their existing preview toolbar.
The Staðfesting settings also offer "Skoða skjá" above the heading,
opening the confirmation-screen preview without restrictions.
New forms start with an editable page title, success heading, confirmation
message, and two "Hvað gerist næst?" bullet points in Icelandic and English for
the page shown after submission.
The Aðilar settings offer the same button above the heading to preview applicants
without restrictions.
Settings screen headings are left-aligned, including submission URLs, lifetime,
and application deadline settings.
Previews opened from settings keep the settings navigation visible behind the
modal, including after it closes.

The preview header has a Farsímasýn toggle. It switches the same preview iframe
between its full width and a 390px mobile viewport without resetting input or
navigation state. The iframe uses the existing form-system-web responsive
breakpoints, grid, footer spacing, and sticky mobile stepper layout. Radio options
use CSS media queries at the existing `lg` breakpoint, so their layout follows
the iframe viewport without changes to island-ui/core.
The iframe also mirrors production runtime styles so dropdowns keep their
layout and screen-reader-only elements stay visually hidden.
Radio fields offer **Birta einn valkost í hverri línu**, stored as the boolean
`fieldSettings.isSingleColumn` (default `false`). Checking it uses one option per
row on larger screens in both previews and live forms. Smaller screens retain
their existing single-column layout.
The layout checkbox and its label are clickable; empty space in the row is not.

Fields with empty or whitespace-only **Heiti** use **Upplýsingatexti** in the
navigation instead, with HTML formatting removed.

Checkbox fields default to **Eitt hakbox**. **Listi af hakboxum** sets
`fieldSettings.isCheckboxGroup` and opens up **Listasmiður** for editing option
labels, help text, and sublabels. **Heiti** and **Heiti á
ensku** stay on the field and become the heading above the options. Switching
back to single mode asks for confirmation when options exist. Accepting removes
all list items and dependencies where those items are parents; cancelling keeps
the group unchanged. Empty groups switch without a prompt.
The **Upplýsingatexti** switch appears directly below **Heiti á ensku**, followed
by the **Eitt hakbox** / **Listi af hakboxum** radio buttons. The **Stórt hakbox**
setting appears directly below **Krafist**.
Both checkbox settings radio groups use a single-column layout.
The required-rule radio buttons are indented beneath **Krafist**.
Each group option gets its own `value` row when an application is created, with
its list value and `checkboxValue`, just like populated checkboxes. Static option
labels, tooltips, and sublabels come from `list_item`; only Populate-generated
values use display metadata. The Populate accordion remains available in both
single and group modes. Enabling Populate for a configured group asks for
confirmation before deleting all list items and dependencies where those items
or the field are parents. Cancelling preserves the list and its connections.
Confirming clears `isCheckboxGroup` so populated options replace the static list.
The **Eitt hakbox** / **Listi af hakboxum** radios and **Listasmiður** are hidden
while Populate is enabled. Disabling Populate returns to an empty single
checkbox without restoring deleted items or connections.
Group options are not multiset repetitions.
Group captions and sublabels do not toggle selection; the checkbox control supports
mouse and keyboard activation. Inline preview selections reset when ordered option
IDs change, but label-only edits preserve selections.
The **Tilbúnir fellilistar** dropdown and each item's **Sjálfvalið** switch are
hidden in Listasmiður for checkbox fields.
Populated checkbox fields display **Heiti** once as a heading above their options
in the application and preview. Each option keeps its populated label, tooltip,
and sublabel.
The application summary displays every configured checkbox option with its label
and **Valið** or **Ekki valið**, just like populated checkboxes. Options with no
saved answer are displayed as **Ekki valið**.
PDF and Zendesk displays render each configured or populated checkbox option as
a standalone checkbox, with its own label and checked/unchecked answer. Configured
option sublabels are also included in the PDF. Zendesk custom fields retain the
standalone-checkbox behavior of including only checked option labels.
In the PDF, a configured or populated checkbox list's **Upplýsingatexti** appears
once, above its first checkbox.
In **Listasmiður**, use **Krafist** beside **Tengja** to require individual
checkboxes. For populated lists, set `displayMetadata.isRequired` to `true`
on each required item. Every marked option must be selected, even if the field-level
**Krafist** is off. Each required option has its own red star. The error appears
only when the user tries to continue with a required option unchecked and
clears when all marked options are selected.

The field-level label reads **Krafist (Velja þarf að minnsta kosti eitt hakbox
ef ekki er krafist tiltekinna valkosta)**. When checked and no individual options are required, both
applications and previews require at least one selection. The red required
star appears on **Heiti**, or on **Upplýsingatexti** if the name is empty.
If no option is checked, including when the list is empty, validation shows
**Að minnsta kosti eitt hakbox þarf að vera valið** once below the list.
Enabling **Populate** asks for confirmation if the field is a dependency parent.
Confirming removes all dependencies where that field is `parentProp`; incoming
and other fields' dependencies remain unchanged. Cancelling leaves the field and
its dependencies unchanged. While Populate is enabled, **Tengja**, **Hjálpartexti**,
and **Undirtexti** are hidden; the Populate request-input connection switch remains
available.
Selecting group mode asks for confirmation if the field is a dependency parent.
Accepting removes those dependencies and hides the field-level **Tengja** switch;
cancelling keeps the single checkbox unchanged. No prompt is shown when the field
is not a dependency parent. Dependencies targeting the field and
option-level connections are preserved. Switching back to single mode shows
the field-level switch again but does not restore removed connections.
Each option in **Listasmiður** also supports **Tengja**. Those connections are
active only while that specific option is checked, independently of other
options. Option connections are inactive in single-checkbox mode.
Changing fields or the list length clears the Listasmiður connection session along
with its switches. Each option input has a unique label association. Pending
English option translations apply only if the Icelandic source is unchanged and
the English input has not been edited, including typing and then clearing it.
They do not apply after the original field or option has been removed, the
Listasmiður option editor has closed, or the form has become read-only. Accepted
option translations are saved even if the input has already blurred.
Option saves share the form provider's queue, keyed by option ID. Closing and
reopening Listasmiður preserves save ordering, so newer manual edits are saved
after previously accepted translations.

Opening the preview focuses its header without drawing a focus outline around
the whole header. Interactive controls retain their keyboard-focus styling.
The sticky mobile stepper stays above the form content while scrolling, so the
content cannot cover its center and leave only its background edges visible.
The preview modal is capped at 1200px wide, leaves at least 48px on each side,
and is 144px shorter than the browser height.
The iframe fills the available space without an 800px height cap. The logo,
organization and form name share the header row with the preview controls,
matching form-system-web. Mobile view uses compact, accessibly labelled controls.
