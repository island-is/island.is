# Retiring parental leave V1 (`ParentalLeave`) in favour of V2 (`ParentalLeaveV2`)

**Status:** draft for discussion — please comment on the open questions at the end.

## Goal

Over roughly the next month, let people finish what they've already started in V1 while all new work, including changes to approved leaves, moves to V2. After that, bring every remaining V1 application to a final state so that V1 can be made read-only and retired.

## Guiding principle

How quickly each V1 state can be retired depends on who the application is waiting for:

| Waiting on                       | How we retire it                                                                                          |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The applicant                    | On a date we choose, after giving notice                                                                  |
| The other parent or the employer | After a grace period, because the applicant can't speed it up                                             |
| VMST                             | VMST finishes it as normal. We never move these by force, so V1 keeps running until VMST's queue is empty |

## What we have to work with

- **V2 can continue a V1 leave.** V1 sends its own application id to VMST as `applicationId`, and V2 matches VMST's leaves to V1 application ids, including pruned ones. A follow-up started with `?previousApplication=<v1 id>` is treated as a change and prefilled from VMST.
- **Closing an application:** only VMST can do it, and only from the VMST states. Draft, other-parent and employer states have no way to close.
- **V2 doesn't see unfinished V1 applications.** V2 only checks its own applications for "application in progress", so a V1 draft for a child doesn't stop a V2 application for the same child. Both could be submitted.
- **No "deprecated" setting on templates.** The application system has no switch that stops new applications for a template. Turning V1's feature flag off would also hide the approved applications applicants need to see.
- **Pruning:** most V1 states are pruned after 970 days. `PREREQUISITES` is pruned after 7 days and isn't shown in lists.

## Phase 0 — at merge (this PR)

**Already done in this PR**

- **Approved applications:** "Breyta umsókn" on an approved V1 application now shows a notice, and the button on it starts a change in V2 (`/umsoknir/faedingarorlof-v2?previousApplication={applicationId}`). The link is a Contentful message.
- **Server-side block:** `APPROVED` no longer accepts `EDIT`.

**At the same time**

- Turn the `isParentalLeaveV2Enabled` flag on for everyone. Without it, approved applicants can't make changes anywhere.
- Stop new V1 applications. See [Stopping new V1 applications](#stopping-new-v1-applications).
- Point the "Sækja um" button on the island.is service page to `/umsoknir/faedingarorlof-v2` (Contentful).
- Add a banner on the V1 overview page with the cutoff date (Contentful).

## Phase 1 — weeks 1–2: small follow-up changes

1. **Residence grant:** the "Sækja um dvalarstyrk" card on an approved V1 application still starts a V1 flow. V2 already supports a residence-grant follow-up, so link there the same way.
2. **Changes while VMST is still deciding:** send edits from `VINNUMALASTOFNUN_APPROVAL` to V2 as well, and send `VINNUMALASTOFNUN_ACTION` to V2 instead of back to `DRAFT`.
   - **Needs confirming first:** that V2 and VMST accept a change to a leave that isn't approved yet. If they don't, leave these in V1 until VMST decides.
3. **Drafts and applicant-fix states:** show a notice with the deadline in `DRAFT`, `OTHER_PARENT_ACTION` and `EMPLOYER_ACTION`. A V1 draft was never sent to VMST, so V2 can't prefill from it, and the wording must say so.
4. **A way to close the early states:** add a `CLOSED` transition to `DRAFT`, `OTHER_PARENT_*` and `EMPLOYER_*`, so the cutoff can go through the state machine.
5. **Abort from every edit state:** add `ABORT` to `EMPLOYER_WAITING_TO_ASSIGN_FOR_EDITS` and `EMPLOYER_APPROVE_EDITS`, which only allow `EDIT` today.

## Phase 2 — cutoff (about week 4)

- **How to move them:** run a one-off job that sends events through the state machine, not raw SQL. Then the existing exit logic runs (for example, abort restores the approved periods) and each application gets a history entry.
- **Edit flow:** send `ABORT`, which returns the application to its approved state, and point applicants to V2.
- **Drafts and applicant-fix states:** send `CLOSED`.
- **Notify applicants** before and after, by email or SMS.

## Phase 3 — cutoff plus about 2 weeks

- Close anything still waiting on the other parent or employer, and notify those applicants.

## Phase 4 — when VMST has cleared its queue

- **Read-only:** remove all applicant actions from V1, but keep approved applications visible.
- **Keep the code:** keep the V1 template code and the `ParentalLeave` application type. V2 looks up V1 application ids, including pruned ones, and V1 applications stay in the database for up to 970 days.

## State by state

| Group                    | States                                                                                                                                                                     | Waiting on               | Action                                        | When                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------- | ----------------------------- |
| New application          | `PREREQUISITES`                                                                                                                                                            | applicant                | Block and point to V2                         | Phase 0                       |
| Draft                    | `DRAFT`                                                                                                                                                                    | applicant                | Notice and deadline, then `CLOSED`            | Phase 1 notice, Phase 2 close |
| Applicant must fix       | `OTHER_PARENT_ACTION`, `EMPLOYER_ACTION`                                                                                                                                   | applicant                | Same as draft                                 | Phase 1 notice, Phase 2 close |
| Other parent or employer | `OTHER_PARENT_APPROVAL`, `EMPLOYER_WAITING_TO_ASSIGN`, `EMPLOYER_APPROVAL`                                                                                                 | other parent or employer | Let them finish, then `CLOSED` and notify     | Phase 3                       |
| At VMST                  | `VINNUMALASTOFNUN_APPROVAL`, `ADDITIONAL_DOCUMENTS_REQUIRED`, `VINNUMALASTOFNUN_APPROVE_EDITS`, `RESIDENCE_GRANT_APPLICATION`, `RESIDENCE_GRANT_APPLICATION_NO_BIRTH_DATE` | VMST                     | VMST approves or closes as normal             | Phase 4                       |
| Rejected by VMST         | `VINNUMALASTOFNUN_ACTION`                                                                                                                                                  | applicant                | Send changes to V2, VMST closes what's left   | Phase 1                       |
| Edit flow                | `EDIT_OR_ADD_EMPLOYERS_AND_PERIODS`, `EMPLOYER_WAITING_TO_ASSIGN_FOR_EDITS`, `EMPLOYER_APPROVE_EDITS`, `EMPLOYER_EDITS_ACTION`, `VINNUMALASTOFNUN_EDITS_ACTION`            | mixed                    | Let them finish, then `ABORT` and point to V2 | Phase 2                       |
| Approved                 | `APPROVED`                                                                                                                                                                 | none                     | Edits go to V2 (done); residence grant to V2  | Phase 0 / Phase 1             |
| Closed                   | `CLOSED`                                                                                                                                                                   | none                     | Nothing                                       | n/a                           |

## Stopping new V1 applications

A new V1 application can be created in three ways, so a redirect alone won't stop them:

1. The "Sækja um" button on the island.is service page, which is a Contentful link.
2. `/umsoknir/faedingarorlof`: a user with no V1 applications gets one created automatically, and the "Ný umsókn" button creates another.
3. Calling `createApplication` with `typeId: ParentalLeave` directly. The server doesn't check anything here.

**Proposal: make V1's first step a dead end that points to V2.** Every new V1 application starts in `PREREQUISITES`, so this covers all three:

- **Screen:** replace the Prerequisites form with a one-screen notice linking to `/umsoknir/faedingarorlof-v2`. The link is a Contentful message.
- **Server-side block:** remove the `SUBMIT` action and the `SUBMIT → DRAFT` transition from `PREREQUISITES`.
- **Leftovers:** applications in this step aren't listed and are pruned after 7 days. Anyone midway through the first step at release has sent nothing yet, so they lose nothing.
- **Unchanged:** all later states.

**Alongside it**

- Change the "Sækja um" link on island.is to V2.
- Add a banner on the V1 overview page.

**Known rough edge:** the "Ný umsókn" button on the V1 overview page still creates a V1 application, which then lands on the notice.

**Alternatives considered**

- **Redirecting `/umsoknir/faedingarorlof` to V2.** Rejected: people with drafts or applications in progress would lose their V1 list.
- **A general "deprecated, use template X" setting in the form shell.** This gives the best experience, because "Ný umsókn" would go straight to V2. It changes shared code, so it needs the platform team's sign-off. It might be worth proposing for later retirements.

## Open questions

1. **Numbers:** how many live V1 applications are in each state in production? We need these to set the dates.
2. **VMST:** when can VMST clear its V1 queue, and who sends `CLOSED` for what's left?
3. **Changes before approval:** can V2 and VMST take a change to a leave that isn't approved yet? This decides Phase 1, item 2.
4. **Closing drafts:** is it acceptable to close V1 drafts at the cutoff, given that applicants have to start again in V2 with no prefill? What should the message say?
5. **Grace period:** is about 2 weeks long enough for applications waiting on the other parent or employer?
6. **Notifications:** email, SMS or both, and who writes the text?
7. **Shell setting:** should we propose a general "deprecated template" setting to the platform team instead of the `PREREQUISITES` dead end?
8. **Prefill on dev or staging:** can someone confirm the `previousApplication` prefill with an approved application VMST actually holds? It couldn't be confirmed locally, because VMST's dev environment didn't know the local application.
