# application-templates-energy-funds

Application for the clean-energy vehicle grant (Loftslags- og orkusjóður), run in cooperation with Fjársýslan.

## Business rules

- **Who may apply:** the registered main owner of an electric vehicle (fuel code 3). Co-owners and operators are not listed. Submit re-checks ownership with Samgöngustofa.
- **Finding the applicant's electric vehicles:** with 20 vehicles or fewer, the list is every owned vehicle with fuel code 3. With more than 20, the applicant searches by plate, and the application first checks that they own at least one vehicle flagged as mileage-required. Electric N2 trucks may not carry that flag, so it is not used for owners of 20 vehicles or fewer.
- **Grant and amount:** Fjársýslan's catalog decides whether a vehicle gets a grant and how much, from its category (`vehicleGroup`), registration dates and plate. A vehicle with no catalog item is not eligible. The amount is not hard-coded in island.is.
- **One grant per vehicle:** Fjársýslan's `gotElectricCarSubsidy` check by VIN. Vehicles that already got a grant are shown but cannot be selected.
- **Category on submission:** `vehicleGroup` is sent to Fjársýslan as Samgöngustofa's `euGroup`, which is how the fund tells M1, N1 and N2 apart.
- **Purchase price cap:** M1 8,000,000 kr. from 1 November 2026 (regulation 1090/2026), N1 and other categories 10,000,000 kr., N2 no cap. Checked in the form and again on submit.
- **Active business (N1 and N2):** the applicant confirms in the form that they are a legal entity or an individual in active business and cannot continue without it. Submit re-checks it. The confirmation is only stored in the application and is not sent to Fjársýslan. M1 applicants do not confirm.
- **N2 trucks (regulation 1090/2026, art. 21 para. 3):**
  - registered as N2 by Samgöngustofa, with a permitted total mass (`technical.mass.massladen`) under 7,000 kg. There is no lower limit. 7,000 kg or more is referred to the fund's own process at www.orkusjodur.is. A truck with no registered mass is rejected;
  - registered in Iceland (`newregdate`) on or after 1 January 2027, so trucks granted under the fund's earlier process cannot apply again;
  - Fjársýslan gives N2 its own item code in the catalog, so N2 grants can be told apart from N1 by both item code and `vehicleGroup`;
  - the 12-month deadline between first registration abroad and registration in Iceland, the 80% rule for vehicles first registered abroad, the amounts and vehicles that already got a grant are handled by Fjársýslan's catalog and `gotElectricCarSubsidy`, as for N1.
- **Where N2 rules are applied in island.is:** the vehicle list (5 vehicles or fewer), the GraphQL lookups by VIN and by plate (shown as not eligible), and the submit action. The weight check needs `basicVehicleInformation`, since Fjársýslan gets no weight.

## Running unit tests

Run `nx test application-templates-energy-funds` to execute the unit tests via [Jest](https://jestjs.io).
