# housing-benefits

This application allows users to apply for housing benefits to HMS. The application fetches if tax returns have been filed, users children, rental agreements and more.

Everyone that is registered as a household member has to approve datafetching and fill out needed info. Assignees see different forms by role-transitioning to mimic a prereq->draft->done statemachine without state transfering the application.
This way many assignees can simultainiously fill out the same application.

Orignal applicant has to finally submit the application to HMS where it's processed. HMS Can approve, reject and ask for additional information.

The application goes to a dead end if the tax return has not been filed. There is also a no-contract state but you can get out of it if you apply for an exemption

## Business rules

- **Legal domicile must match the lease, unless an exemption applies.** Anyone whose legal domicile (lögheimili) is not at the rental address either updates it in Þjóðskrá and re-fetches, or applies for an exemption (studies, health, halfway house, work).
- **The exemption applies to household members too.** The applicant chooses in the main form's legal domicile sub section (`legalDomicileOption`, `exemptionReason`). A household member chooses on their own wrong-home screen (`<kennitala>.wrongHome.legalDomicileOption`, `<kennitala>.wrongHome.exemptionReason`), and choosing the exemption lets them continue without a matching address.
- **Each person's exemption is sent on their own entry.** On submit, every entry in `householdMembers` carries its own `exemptionNumber`. A reason is sent only while the exemption option is selected, so a value left over from switching options is ignored. A household member's exemption is also sent only while their legal domicile does not match the lease (their wrong-home section is shown); once it matches, an earlier exemption answer is ignored, and it is cleared (set to `''`) when the member continues from their personal information screen, so a stale exemption without a reason cannot block their submit. Buckets of removed household members are not validated.

## Gervimenn

You can use any gervimaður that has a lögheimili in Iceland, Eðvarð (130-1479) for example. Rental agreements have to be mocked, or contact HMS to create a dev rental agreement.

## Running unit tests

Run `nx test housing-benefits` to execute the unit tests via [Jest](https://jestjs.io).
