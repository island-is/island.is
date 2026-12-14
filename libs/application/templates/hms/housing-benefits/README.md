# housing-benefits

This application allows users to apply for housing benefits to HMS. The application fetches if tax returns have been filed, users children, rental agreements and more.

Everyone that is registered as a household member has to approve datafetching and fill out needed info. Assignees see different forms by role-transitioning to mimic a prereq->draft->done statemachine without state transfering the application.
This way many assignees can simultainiously fill out the same application.

Orignal applicant has to finally submit the application to HMS where it's processed. HMS Can approve, reject and ask for additional information.

The application goes to a dead end if the tax return has not been filed. There is also a no-contract state but you can get out of it if you apply for an exemption

## Business rules

- **Legal domicile must match the lease, unless an exemption applies.** Anyone whose legal domicile (lögheimili) is not at the rental address either updates it in Þjóðskrá and re-fetches, or applies for an exemption (studies, health, halfway house, work).
- **The exemption applies to household members too.** Each household member makes their own choice when their legal domicile does not match the lease, and choosing the exemption lets them continue without a matching address. An exemption requires a reason.
- **An exemption only counts while the legal domicile does not match the lease.** If a person's legal domicile is updated to the rental address, an exemption they chose earlier no longer applies and is not sent.
- **Each person's exemption is sent on their own entry.** On submit, an entry in `householdMembers` carries `exemptionNumber` only when that person has an applicable exemption; otherwise the field is omitted.

## Gervimenn

You can use any gervimaður that has a lögheimili in Iceland, Eðvarð (130-1479) for example. Rental agreements have to be mocked, or contact HMS to create a dev rental agreement.

## Running unit tests

Run `nx test housing-benefits` to execute the unit tests via [Jest](https://jestjs.io).
