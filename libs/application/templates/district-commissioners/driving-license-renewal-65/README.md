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

- **Eligibility:** 65 or older, a full B licence (not temporary) and no
  blocking remark (`400`, `450`, `95`). Extended categories (aukin
  ökuréttindi: C1, C, D1, D and their E, Bfar, Far) do not block the
  application, unlike the 65+ renewal in the driving-license template; they
  are only detected (`hasExtendedRights`). Checked on the eligibility screen
  and again by the guard on SUBMIT out of prerequisites.
- **RLS must also allow the renewal:** Gagnaöflun asks the license registry
  (`CanApplyForRenewal65Api`, RLS `canapply/renewal65`) and stores its answer
  at `canApplyForRenewal65`. A refusal or a missing answer fails eligibility,
  and the eligibility screen shows RLS's own description of the error code,
  or the code itself when RLS has none. With fake data on, the check passes
  without asking RLS.
- **65–74 always answer the health declaration,** right after the photo and
  before choosing the renewal type. A "yes" answer or a vision remark on the
  licence brings up a certificate upload on the declaration screen.
- **65–74 with extended rights then choose the renewal type:** without a
  health certificate (general rights only; a certificate only if the
  declaration asked for one) or with one (keeps extended rights; the
  certificate upload appears on the same screen once chosen, unless the
  declaration already asked for one: that one certificate covers both).
- **The renewal type screen lists the current categories** from
  `currentLicense`, one card each, marked as general or extended rights, so
  the applicant sees what each option keeps. Each card shows RLS's own name for
  the category (its categories code table, via `withCategoryNames`), so the
  names need no Contentful strings; if the lookup fails, only the code shows.
- **65–74 without extended rights skip the renewal type screen:** they renew
  without a certificate (unless the declaration asks for one), and any stored
  `renewalType` is ignored.
- **75 and over always upload a certificate and skip the health
  declaration:** the renewal type and declaration screens are skipped, and
  any stored `renewalType` or `healthDeclaration` is ignored. They upload the
  certificate on its own screen (Læknisvottorð), which only they see.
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
- **Temporary:** while the same flag is on, Gagnaöflun skips the user profile
  lookup (`UserProfileApi`), which always fetches FJS bank info and fails
  when that dev service is down. The applicant types phone and email, which
  otherwise come pre-filled. Turning the flag off brings the lookup back.

## Running unit tests

```bash
NX_TASK_TARGET_PROJECT=application-templates-district-commissioners-driving-license-renewal-65 yarn jest -c libs/application/templates/district-commissioners/driving-license-renewal-65/jest.config.ts
```
