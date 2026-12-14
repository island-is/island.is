# driving-license-renewal-65

A stand-alone Ísland.is application for renewing a full B driving licence at
65 or older, for Sýslumenn.

The whole application is behind the `applicationTemplateDrivingLicense65Renewal`
feature flag (`Features.drivingLicenseRenewal65`): with it off, the
application cannot be opened.

prerequisites → draft → payment → done. Registry lookups and payment run in
shared modules. The done state verifies the payment (`VerifyPaymentApi`) and
then sends the renewal to RLS with this template's own API module
(`template-api-modules/.../district-commissioner/driving-license-renewal-65`,
`submitApplication`).

## Decisions

- **Eligibility:** 65 or older, a full B licence (not temporary) and no
  blocking remark (`400`, `450`, `95`). Extended categories (aukin
  ökuréttindi: C1, C, D1, D and their E, Bfar, Far) do not block the
  application, unlike the 65+ renewal in the driving-license template; they
  are only detected (`hasExtendedRights`). Checked on the eligibility screen
  and again by the guard on SUBMIT out of prerequisites. As in the
  driving-license template, blocking remarks have no card of their own:
  they fail the RLS card ("Heimild í ökuskírteinaskrá"), which then names
  them when RLS itself allows the renewal.
- **RLS must also allow the renewal:** Gagnaöflun asks the license registry
  (`CanApplyForRenewal65Api`, RLS `canapply/renewal65`) and stores its answer
  at `canApplyForRenewal65`. A refusal or a missing answer fails eligibility,
  and the eligibility screen shows RLS's own description of the error code,
  or the code itself when RLS has none. A call that fails (e.g. HTTP 431)
  does not block Gagnaöflun: it is stored with `lookupFailed`, and the
  eligibility screen says no answer came. With fake data on, the check passes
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
  `lib/health.ts`, and read the delivery district only for pickup.
- **A screen that shows the certificate upload cannot be left without a
  file:** the upload stores an empty list as soon as it is shown, and the
  schema rejects it. When a later answer hides the upload, an empty list is
  cleared (`shouldClearHealthCertificate`) so the hidden error cannot block
  the applicant. An uploaded file is kept, and is sent only while
  `needsHealthCertificate` holds. The payment guard checks for the file too.
- **Charge:** `AY113`, plus `AY145` when sent by post. The mock catalog's
  prices are placeholders.
- **Before payment:** the guard on PAYMENT out of draft
  (`lib/readyForPayment.ts`) re-checks eligibility, contact details, the
  selected photo, the renewal branch and its answers, the health certificate
  when one is needed, and delivery. The overview hides the pay button and
  says what is missing until the same check passes.
- **Submission to RLS:** the same endpoint as the driving-license template's
  65+ renewal (v6 `applyfor/renewal65`, via `DrivingLicenseService.applyForRenewal65`).
  It sends the phone, email, `sendPlasticToPerson` for post, the chosen
  district (Kópavogur, 37, when sent by post, as in that template), the
  Þjóðskrá photo and signature biometric ids (none for the RLS quality
  photo), and the health certificate as `contentList` only when
  `needsHealthCertificate`. The health declaration answers go whenever the
  applicant answered them (under 75), as true/false per question; 75 and
  over send an empty `healthDeclaration`, which v6 requires. The action checks
  the payment again, and if RLS refuses, the application stays in payment so
  the applicant can try again. If RLS answers APPLICATION_ALREADY_EXISTS,
  that counts as success only when an earlier run of this application stored
  RLS's guid, as in the driving-license template. With fake data on, nothing
  is sent to RLS.
- **Temporary:** the fake data screen (`fakeDataSubSection.ts`) must be
  removed before this ships. Until then, as in the driving-license template,
  the screen is shown only when the `applicationTemplateDrivingLicenseAllowFakeData`
  feature flag is on (`lib/getApplicationFeatureFlags.ts`; the flag is shared
  with that template). The flag only hides the screen, so in production the
  schema rejects `fakeData`, and eligibility and the submission ignore it
  (`usesFakeData`).
- **Temporary:** while the same flag is on, Gagnaöflun skips the user profile
  lookup (`UserProfileApi`), which always fetches FJS bank info and fails
  when that dev service is down. The applicant types phone and email, which
  otherwise come pre-filled. Turning the flag off brings the lookup back.

## Running unit tests

```bash
NX_TASK_TARGET_PROJECT=application-templates-district-commissioners-driving-license-renewal-65 yarn jest -c libs/application/templates/district-commissioners/driving-license-renewal-65/jest.config.ts
```
