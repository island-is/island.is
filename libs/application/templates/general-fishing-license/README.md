# Application Templates General Fishing License

This library was generated with [Nx](https://nx.dev).

## Running unit tests

Run `nx test application-templates-general-fishing-license` to execute the unit tests via [Jest](https://jestjs.io).

## Business rules

- The application is listed under Stofnun atvinnuveganna (STAV) in
  `institutionMapper`, which decides where it appears in the admin portal and
  My Pages. Fiskistofa still owns the fishing license data.
- The organisation that charges for the license is decided when the
  application fetches its payment catalog (the `getPaymentCatalog` action):
  STAV when the `isFishingLicenseStavOrganizationEnabled` flag is on for the
  applicant, Fiskistofa otherwise.
- The charge is created under the organisation found in the stored catalog
  (`getPerformingOrganizationId`), not the flag's current value. An application
  therefore keeps its organisation when the flag is changed, and turning the
  flag off only affects applications that start afterwards.

## Test Users

### As an individual:

**Gervimaður Ameríka** `0102989`

### Company representation:

**Gervimaður Noregur** `0102129`\
Act as company **icelandic offshore**
