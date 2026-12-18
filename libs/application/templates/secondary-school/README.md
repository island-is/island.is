# SECONDARY SCHOOL APPLICATION

## About

Application for secondary school. Applicants can apply for up to 3 different schools and select 1-2 tracks (braut) within those schools. The application period is decided by MMS, during this period applicants should be able to make changes to their existing application and only the latest submitted version is considered by MMS.

[Template-api-module](https://github.com/island-is/island.is/blob/main/libs/application/template-api-modules/src/lib/modules/templates/secondary-school/secondary-school.service.ts)

## URLs

- [Dev](https://beta.dev01.devland.is/umsoknir/framhaldsskoli)
- ~~Staging~~
- [Production](https://island.is/umsoknir/framhaldsskoli)

## States

![state diagram](state-diagram.jpg)
State diagram for the Secondary School Application showing the states and possible transitions between them. States shown in light blue are states in which the user can make edits and move the application between states, dark blue states are ones where the user can no longer make any edits and all state changes are controlled by MMS. The red dismissed state indicates an application that has been dismissed by MMS, at this point the application is no longer considered active at MMS.


### Pre-requisites

Data fetching from MMS, User Profile and National Registry. 

* Users are blocked from continuing if they already have an active Seconday School application at MMS. 
* Users are blocked from continuing if they haven't registered their email and phone number in the island.is User Profile, an exception is made when the user is making an application on behalf of someone else using a delegation as they cannot edit the user profile.

### Draft

Users fill in personal information, school selection and additional information. Once this is completed and validated they can submit the application to MMS. Users can only have one application in draft state.

When freshman applications are allowed, all drafts (including general-application drafts) opt in to deadline reminders for 23:59:59.999 UTC on the day before the overall freshman registration deadline. This uses `externalData.applicationPeriodInfo.data.registrationEndDateFreshman`, independently of school or program selection, and is gated by `isSecondarySchoolScheduledNotificationsEnabled`. The application system reconciles reminders on entry to draft and when answers or external data are saved. Missing deadlines produce no reminder, invalid deadlines are reported, and reminders whose send time has already passed are not newly scheduled. The existing seven-day draft expiry is unchanged, so drafts may expire before their reminder is due. Existing `EDIT` reminders remain seven and two days before the latest selected program deadline.

Draft deadline reminders and EDIT reminders both use the existing `HNIPP.AS.PERIOD.ENDING.REMINDER` template. Review its [shared Contentful wording](../../core/README.md#contentful-period-ending-template) for both unfinished applications and unfinished changes before rollout.

#### Applicant Personal Information

* Name, national ID and address are fetched from the national registry
* Email and phone number are fetched from the user profile, if either of these are missing the user is blocked from moving forward until they add the missing information to their user profile. If the user is applying on behalf of someone else using delegation they can manually enter phone and email.
* If the current period allows freshman applications (as per externalData.applicationPeriodInfo.data.allowFreshmanApplication) is true the user can select if they are a freshman or general applicant, if the user is pre-flagged as a freshman by MMS (as per externalData.studentInfo.data.isFreshman) this step is skipped and they are automatically considered a freshman applicant.
  * This is since the MMS data on primary school graduates isn't complete, for example it will not have data on applicants graduating primary school abroad.

#### Contact Information

* If the applicant is under 18 years old their legal guardians are automatically added as contacts to the application, this is done by fetching the legal guardian information from the national registry. The user needs to input their email and phone number.
* Every applicant can add additional contacts to their application, but it's not required.

#### School and track (program) selection

* Freshmen need to select at least 2 schools and can also add a third. For each school they must select a track (braut) they want to apply for as well as a backup track (braut til vara).
  * The only exception to this is if the user selects a specialNeeds track (starfsbraut), this info is fetched via dynamic query to GetSecondarySchoolProgramsBySchoolId, if the user selects a specialNeeds track any further school and track selection is optional.
* General applicants need to select at least 1 school with an option to select a second school. For each school they must select a track, there is no option of a backup track.
* If a user selects a specialNeeds track they get an alertMessage informing them that a track they've chosen is intended for students who require special assistance in their studies. This is to ensure that applicants are aware of the special needs track and don't accidentally select it without understanding the implications, as this could lead to their application being rejected by MMS.
* Some tracks have a programApplicationMessage, if this is present it will be shown in an alertMessage under the track selection dropdown.
  * This *should* only be used for tracks that require special extra information such as athletic or music tracks that require information about applicants' extracurricular activities in those areas.
* For every school applicants can optionally select a third language as well as a nordic language if they have a background in a language other than Danish.
  * List of third and nordic languages are fetched from MMS and found in externalData.schools.data
* Schools can add an option for applicants to request a dormitory, this is controlled by the hasDormitory field in the school data fetched from MMS.

#### Additional information

* Applicants can select their mother tongue if different from Icelandic
* Applicants can also provide additional information in a free text field and upload documents if they wish
  * Note that for both those options we want to limit sensitive personal information being shared at this point, this should ideally just be generic information and specifics can be communicated to the admitting school directly if needed.

### Submitted

After the application has been submitted to MMS it awaits processing in this state. During this time the user can decide to delete or edit their application.

### Edit

If a user decides to edit their already submitted application they can do so as long as MMS hasn't started processing the application. When the application moves into edit state the current answers object (i.e. the application as it was at the time of submission to MMS) is copied into answers.copy. Any modification the user makes is then made to the "normal" answers object. If the user decides to cancel their modifications the old answers object stored in answers.copy is restored and the application is moved back into the Submitted state. If a user submits their edits the data in answers.copy is removed and the application is moved into the Submitted state.

### In Review

Once MMS starts processing an application they send a 'REVIEW_STARTED' event to the application system. In this state the user can no longer edit their application. In case MMS cancels their processing of the application they can send a REVIEW_WITHDRAWN event to move the application back to the previous state. Note that in most cases the processing of an application starts when the application period closes.

### In Review (from edit)

Essentially identical to the In Review state, only difference is this state indicates an application was in the edit state when MMS processing started. Note that if a user did not submit their edits to MMS before MMS began their processing those edits are not considered during the processing.

### Completed

Once MMS finishes their processing of an application they send a REVIEW_COMPLETED event to the application system, at this point the application is considered completed and no further actions can be taken.

### Dismissed

If MMS considers an application invalid for whatever reason (usually the applicant obviously applied for the wrong school/track) they can dismiss the application. Once an application has been dismissed it is no longer considered active and the applicant can create a new application from scratch.

## Lifecycle & Notifications

- **Pre-requisites**: pruned after 1 day and not listed to the applicant —
  this state only exists while pre-requisite data is being fetched.
- **Draft**: pruned automatically 7 days after the application is started,
  with no notification — an application still in draft state doesn't confirm
  intent to apply, so it isn't worth reminding the applicant about.
- **Submitted, Edit, In Review, In Review (from edit), Completed, Dismissed**:
  all pruned 90 days after the applicant's selected schools' registration
  period closes (the latest closing date among the schools/tracks picked).
- **Edit**: two reminder notifications are scheduled whenever the state is
  entered (including re-entry, e.g. after MMS withdraws review) — one a week
  before registration closes, one two days before. Each is only scheduled if
  that date is still in the future, so editing an application close to (or
  after) the registration deadline doesn't trigger an already-late reminder
  firing immediately. Each reminder links back to the application and states
  the registration close date.

Registration end dates come from two different sources:
- `answers.selection[].firstProgram/secondProgram.registrationEndDate` — per
  selected school/track, only populated once the applicant has made their
  selection (Draft onward).
- `externalData.applicationPeriodInfo.data.registrationEndDateGeneral` /
  `registrationEndDateFreshman` — period-level dates for general vs freshman
  applicants, available from Pre-requisites onward (before any school is
  selected).

Pruning and the Edit-state reminders both use the first source — the
applicant's own selected schools — not the period-level dates.

## External Services

### MMS 

- [Swagger](https://redocly.github.io/redoc/?url=https://raw.githubusercontent.com/island-is/island.is/refs/heads/main/libs/clients/secondary-school/src/clientConfig.json)
- [Client](https://github.com/island-is/island.is/blob/main/libs/clients/secondary-school/src/lib/secondarySchoolClient.service.ts)

Used to fetch student info (including if the applicant has an active application already, if true the user is stopped from moving beyond pre-requsites), submit application and edit application

### User Profile

Used to fetch email and phone number to be used in the application. This also allows us to send confirmed email and phone number to MMS for use by the selected school(s)

- [Service](https://github.com/island-is/island.is/blob/main/libs/application/template-api-modules/src/lib/modules/shared/api/user-profile/user-profile.service.ts)

### National Registry

Used to fetch base information about the applicant, as well as information about legal guardians. Note: currently uses a mix of v1 and v3 of the national registry service

- [Service](https://github.com/island-is/island.is/blob/main/libs/application/template-api-modules/src/lib/modules/shared/api/national-registry/national-registry.service.ts)

## Testing
Any fake user should be able to submit an application, but applicants under the age of 18 have special handling to add their Legal Guardians as contacts. Furthermore, MMS has pre-flagged some users as Freshmen so those users skip the Freshman/General Applicant choice.

- Birta Hlín ÞÍ Lulic (160-1430)
  - Marked as freshman
  - Has Legal Guardians (can use delegation to act on Birta's behalf)
    - Elmar ÞÍ Þórarinsson (070-1429)
    - Viktoría Ösp ÞÍ Sveinsdóttir (190-1419)
- María Sól ÞÍ Torp (220-1499)
  - Marked as fresman

## Localization

All localisation can be found on Contentful.

- [Secondary School application translation](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/ss.application)
- [Application system translations](https://app.contentful.com/spaces/8k0h54kbe6bj/entries/application.system)

## Project owner

- [Miðstöð menntunar og skólaþjónustu](https://island.is/s/midstod-menntunar-og-skolathjonustu)

## Code owners and maintainers

- [Origo]
  - Jón Arnar
  - Jóhanna Agnes
