# application-templates-energy-funds

Application for the clean-energy vehicle grant (Loftslags- og orkusjóður), run in cooperation with Fjársýslan.

## Business rules

- **Who may apply:** the registered main owner of an electric vehicle (fuel code 3). Co-owners and operators are not listed. Submit re-checks ownership with Samgöngustofa.
- **Grant and amount:** Fjársýslan's catalog decides whether a vehicle gets a grant and how much, from its category (`vehicleGroup`), registration dates and plate. A vehicle with no catalog item is not eligible. The amount is not hard-coded in island.is.
- **One grant per vehicle:** Fjársýslan's `gotElectricCarSubsidy` check by VIN. Vehicles that already got a grant are shown but cannot be selected.
- **Category on submission:** `vehicleGroup` is sent to Fjársýslan as Samgöngustofa's `euGroup`, which is how the fund tells M1, N1 and N2 apart.
- **Purchase price cap:** M1 8,000,000 kr. from 1 November 2026 (regulation 1090/2026), N1 and other categories 10,000,000 kr., N2 no cap. Checked in the form and again on submit.
- **N2 trucks (regulation 1090/2026, art. 21 para. 3):**
  - permitted total mass (`technical.mass.massladen`) over 3,500 kg and under 7,000 kg. 7,000 kg or more is referred to the fund's own process;
  - first registered on or after 1 January 2027;
  - the applicant confirms in the form that they are a legal entity or an individual in active business, and submit re-checks it;
  - the 12-month deadline, the 80% rule for vehicles first registered abroad, the amounts and vehicles that already got a grant are handled by Fjársýslan's catalog and `gotElectricCarSubsidy`, as for N1.
- **Where N2 rules are applied in island.is:** the vehicle list (5 vehicles or fewer), the GraphQL lookups by VIN and by plate (shown as not eligible), and the submit action. The weight check needs `basicVehicleInformation`, since Fjársýslan gets no weight.

## Running unit tests

Run `nx test application-templates-energy-funds` to execute the unit tests via [Jest](https://jestjs.io).
