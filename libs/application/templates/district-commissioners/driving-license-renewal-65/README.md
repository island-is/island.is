# driving-license-renewal-65

Prototype: a stand-alone Ísland.is application for renewing a full B driving
licence at 65 or older, for Sýslumenn.

The whole application is behind the `applicationTemplateDrivingLicense65Renewal`
feature flag (`Features.drivingLicenseRenewal65`): with it off, the
application cannot be opened.

prerequisites → draft → payment → done. There is no submission to RLS and no
template API module of its own: registry lookups and payment run in shared
modules, and the done state verifies the payment (`VerifyPaymentApi`).

## Decisions

- **Eligibility:** 65 or older, a full B licence (not temporary), no extended
  category and no blocking remark (`400`, `450`, `95`). Same rules as the 65+
  renewal in the driving-license template. Checked on the eligibility screen
  and again by the guard on SUBMIT out of prerequisites.
- **65–74 choose the renewal type:** without a health certificate (health
  declaration; a "yes" answer or a vision remark on the licence brings up a
  certificate upload) or with one (certificate upload).
- **75 and over always upload a certificate:** the renewal type screen is
  skipped and any stored `renewalType` is ignored.
- **Vision remark:** code `01` or `01.xx` on the current licence. As in the
  driving-license template, it always asks for a certificate and drives the
  glasses-mismatch warning.
- **Abandoned branches keep their answers;** read them only through
  `lib/health.ts`.
- **Charge:** `AY113`, plus `AY145` when sent by post. The mock catalog's
  prices are placeholders.
- **Before payment:** the guard on PAYMENT out of draft
  (`lib/readyForPayment.ts`) re-checks eligibility, contact details, the
  selected photo, the renewal branch and its answers, the health certificate
  when one is needed, and delivery. The overview hides the pay button and
  says what is missing until the same check passes.
- **Temporary:** the fake data screen (`fakeDataSubSection.ts`) must be
  removed before this ships. Until then, as in the driving-license template,
  the screen is shown only when the `applicationTemplateDrivingLicenseAllowFakeData`
  feature flag is on (`lib/getApplicationFeatureFlags.ts`; the flag is shared
  with that template). The flag only hides the screen: the schema and the
  guards still honour `fakeData` in the answers.

## Running unit tests

```bash
NX_TASK_TARGET_PROJECT=application-templates-district-commissioners-driving-license-renewal-65 yarn jest -c libs/application/templates/district-commissioners/driving-license-renewal-65/jest.config.ts
```
