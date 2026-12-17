import { defineMessages } from 'react-intl'

export const edMessage = defineMessages({
  courseName: {
    id: 'sp.education-secondary-school:course-name',
    defaultMessage: 'Námsgrein',
  },
  courseId: {
    id: 'sp.education-secondary-school:course-id',
    defaultMessage: 'Brautarheiti',
  },
  units: {
    id: 'sp.education-secondary-school:units',
    defaultMessage: 'Einingar',
  },
  grade: {
    id: 'sp.education-secondary-school:grade',
    defaultMessage: 'Einkunn',
  },
  dateShort: {
    id: 'sp.education-secondary-school:date-short',
    defaultMessage: 'Dags.',
  },
  status: {
    id: 'sp.education-secondary-school:status',
    defaultMessage: 'Staða',
  },
  total: {
    id: 'sp.education-secondary-school:total',
    defaultMessage: 'Samtals',
  },
  view: {
    id: 'sp.education-secondary-school:view',
    defaultMessage: 'Skoða',
  },
  viewCareer: {
    id: 'sp.education-secondary-school:view-career',
    defaultMessage: 'Skoða námsferil',
  },
  graduations: {
    id: 'sp.education-secondary-school:graduations',
    defaultMessage: 'Útskriftir',
  },
  graduationData: {
    id: 'sp.education-secondary-school:graduation-data',
    defaultMessage: 'Útskriftargögn nemanda.',
  },
  graduationPath: {
    id: 'sp.education-secondary-school:graduation-path',
    defaultMessage: 'Námsbraut.',
  },
  school: {
    id: 'sp.education-secondary-school:school',
    defaultMessage: 'Skóli',
  },
  graduationDate: {
    id: 'sp.education-secondary-school:graduation-date',
    defaultMessage: 'Dagsetning úskriftar',
  },
  overview: {
    id: 'sp.education-secondary-school:overview',
    defaultMessage: 'Yfirlit',
  },
  gradFooter: {
    id: 'sp.education-secondary-school:grad-footer',
    defaultMessage:
      'Ef upplýsingar hér eru ekki réttar er bent á að hafa samband við þjónustuaðila, MMS.',
  },
  careerIntro: {
    id: 'sp.education-secondary-school:career-intro',
    defaultMessage:
      'Hér getur þú séð yfirlit yfir námsferil þinn úr framhaldsskóla',
  },
})

export const primarySchoolMessages = defineMessages({
  studentListIntro: {
    id: 'sp.education-primary-school:student-list-intro',
    defaultMessage:
      'Hér getur þú fundið yfirlit yfir grunnskólanám barna þinna.',
  },
  studentListCta: {
    id: 'sp.education-primary-school:student-list-cta',
    defaultMessage: 'Skoða upplýsingar',
  },
  studentHubIntro: {
    id: 'sp.education-primary-school:student-hub-intro',
    defaultMessage: 'Hér getur þú fundið yfirlit, námsmat og heimildir',
  },
  assessmentTitle: {
    id: 'sp.education-primary-school:assessment-title',
    defaultMessage: 'Námsmat',
  },
  // Overview screen
  studentLabel: {
    id: 'sp.education-primary-school:student-label',
    defaultMessage: 'Nemandi',
  },
  schoolLabel: {
    id: 'sp.education-primary-school:school-label',
    defaultMessage: 'Grunnskóli',
  },
  changeSchool: {
    id: 'sp.education-primary-school:change-school',
    defaultMessage: 'Breyta skólavist',
  },
  changeSchoolUrl: {
    id: 'sp.education-primary-school:change-school-url',
    defaultMessage: '/umsoknir/grunnskoli',
  },
  contactTeacher: {
    id: 'sp.education-primary-school:contact-teacher',
    defaultMessage: 'Umsjónarkennari',
  },
  homeRoom: {
    id: 'sp.education-primary-school:home-room',
    defaultMessage: 'Umsjónarbekkur',
  },
  // Assessment screen
  schoolYear: {
    id: 'sp.education-primary-school:school-year',
    defaultMessage: 'Skólaár',
  },
  gradeLevel: {
    id: 'sp.education-primary-school:grade-level',
    defaultMessage: 'Bekkur',
  },
  gradeLevelFormatted: {
    id: 'sp.education-primary-school:grade-level-formatted',
    defaultMessage: '{grade}. bekkur',
  },
  examSitting: {
    id: 'sp.education-primary-school:exam-sitting',
    defaultMessage: 'Lagt fyrir',
  },
  viewResults: {
    id: 'sp.education-primary-school:view-results',
    defaultMessage: 'Sjá niðurstöður',
  },
  downloadResults: {
    id: 'sp.education-primary-school:download-results',
    defaultMessage: 'Niðurstöður',
  },
  child: {
    id: 'sp.education-primary-school:child',
    defaultMessage: 'Barn',
  },
  assessmentNoData: {
    id: 'sp.education-primary-school:assessment-no-data',
    defaultMessage:
      'Ef þú telur þig eiga gögn sem ættu að birtast hér, vinsamlegast hafðu samband við þjónustuaðila.',
  },
})

/**
 * Lykilupplýsingar skólabarns — Aðstandendur, Tungumálaumhverfi,
 * Heilsufarsupplýsingar. Labels follow the MMS contract v0.2 ticket; final copy
 * to be confirmed against Figma.
 */
export const primarySchoolKeyInfoMessages = defineMessages({
  // Shared
  saveSuccess: {
    id: 'sp.education-primary-school:key-info-save-success',
    // Wording fixed by contract v0.3 §2.5/§7.6: the change is live immediately
    // and the school has access to it, but no notification is sent, so nothing
    // here may imply the school is told.
    defaultMessage:
      'Breytingin er vistuð strax og skólinn hefur aðgang að henni.',
  },
  requestId: {
    id: 'sp.education-primary-school:key-info-request-id',
    defaultMessage: 'Villunúmer: {requestId}',
  },
  remove: {
    id: 'sp.education-primary-school:key-info-remove',
    defaultMessage: 'Fjarlægja',
  },
  save: {
    id: 'sp.education-primary-school:key-info-save',
    defaultMessage: 'Vista',
  },
  cancel: {
    id: 'sp.education-primary-school:key-info-cancel',
    defaultMessage: 'Hætta við',
  },
  confirm: {
    id: 'sp.education-primary-school:key-info-confirm',
    defaultMessage: 'Staðfesta',
  },
  yes: {
    id: 'sp.education-primary-school:key-info-yes',
    defaultMessage: 'Já',
  },
  no: {
    id: 'sp.education-primary-school:key-info-no',
    defaultMessage: 'Nei',
  },

  // 1. Aðstandendur
  emergencyContactsTitle: {
    id: 'sp.education-primary-school:key-info-emergency-contacts-title',
    defaultMessage: 'Aðstandendur',
  },
  contactAdd: {
    id: 'sp.education-primary-school:key-info-contact-add',
    defaultMessage: 'Bæta við aðstandanda',
  },
  contactAddTitle: {
    id: 'sp.education-primary-school:key-info-contact-add-title',
    defaultMessage: 'Bæta við aðstandendum barns',
  },
  contactAddIntro: {
    id: 'sp.education-primary-school:key-info-contact-add-intro',
    defaultMessage: 'Leitaðu eftir aðstandenda með kennitölu',
  },
  contactEditTitle: {
    id: 'sp.education-primary-school:key-info-contact-edit-title',
    defaultMessage: 'Breyta tengslum',
  },
  contactEditIntro: {
    id: 'sp.education-primary-school:key-info-contact-edit-intro',
    defaultMessage: 'Hér getur þú uppfært tengsl aðstandanda við barnið.',
  },
  contactNationalId: {
    id: 'sp.education-primary-school:key-info-contact-national-id',
    defaultMessage: 'Kennitala',
  },
  contactNationalIdInvalid: {
    id: 'sp.education-primary-school:key-info-contact-national-id-invalid',
    defaultMessage: 'Ógild kennitala',
  },
  contactPersonNotFound: {
    id: 'sp.education-primary-school:key-info-contact-person-not-found',
    defaultMessage: 'Einstaklingur fannst ekki í þjóðskrá',
  },
  contactRelationPrompt: {
    id: 'sp.education-primary-school:key-info-contact-relation-prompt',
    defaultMessage: 'Skráðu tengsl við barn',
  },
  contactRegisteredBy: {
    id: 'sp.education-primary-school:key-info-contact-registered-by',
    defaultMessage: 'Skráð af',
  },
  contactRegisteredNote: {
    id: 'sp.education-primary-school:key-info-contact-registered-note',
    defaultMessage:
      'Skráð af hinum forsjáraðila. Aðeins sá sem skráði getur breytt.',
  },
  fieldRequired: {
    id: 'sp.education-primary-school:key-info-field-required',
    defaultMessage: 'Þennan reit þarf að fylla út',
  },
  contactRemoveSuccess: {
    id: 'sp.education-primary-school:key-info-contact-remove-success',
    defaultMessage: 'Aðstandandi fjarlægður',
  },
  contactNotEditable: {
    id: 'sp.education-primary-school:key-info-contact-not-editable',
    defaultMessage: 'Þú getur ekki breytt þessum aðstandanda',
  },
  contactsEmpty: {
    id: 'sp.education-primary-school:key-info-contacts-empty',
    defaultMessage: 'Engir aðstandendur eru skráðir.',
  },
  contactsEmptyDescription: {
    id: 'sp.education-primary-school:key-info-contacts-empty-description',
    defaultMessage: 'Þú getur bætt við aðstandanda barnsins hér fyrir neðan.',
  },
  languageProfileEmpty: {
    id: 'sp.education-primary-school:key-info-language-profile-empty',
    defaultMessage: 'Engar upplýsingar um tungumálaumhverfi eru skráðar.',
  },
  languageProfileEmptyDescription: {
    id: 'sp.education-primary-school:key-info-language-profile-empty-description',
    defaultMessage: 'Þú getur skráð upplýsingarnar með því að smella á Breyta.',
  },
  healthProfileEmpty: {
    id: 'sp.education-primary-school:key-info-health-profile-empty',
    defaultMessage: 'Engar heilsufarsupplýsingar eru skráðar.',
  },
  healthProfileEmptyDescription: {
    id: 'sp.education-primary-school:key-info-health-profile-empty-description',
    defaultMessage: 'Þú getur skráð upplýsingarnar með því að smella á Breyta.',
  },
  contactInfoNotice: {
    id: 'sp.education-primary-school:key-info-contact-info-notice',
    defaultMessage:
      'Aðstandendur uppfæra sjálfir símanúmer og netfang á Mínum síðum.',
  },
  contactRemoveTitle: {
    id: 'sp.education-primary-school:key-info-contact-remove-title',
    defaultMessage: 'Fjarlægja aðstandanda',
  },
  contactRemoveText: {
    id: 'sp.education-primary-school:key-info-contact-remove-text',
    defaultMessage:
      'Ertu viss um að þú viljir fjarlægja {name} sem aðstandanda? Þú getur bætt viðkomandi við aftur ef þörf er á.',
  },

  // 2. Tungumálaumhverfi
  languageProfileTitle: {
    id: 'sp.education-primary-school:key-info-language-title',
    defaultMessage: 'Tungumálaumhverfi',
  },
  languageEditTitle: {
    id: 'sp.education-primary-school:key-info-language-edit-title',
    defaultMessage: 'Breyta tungumálaumhverfi',
  },
  languageEditIntro: {
    id: 'sp.education-primary-school:key-info-language-edit-intro',
    defaultMessage: 'Skráðu tungumálaumhverfi fyrir barn',
  },
  languageEnvironment: {
    id: 'sp.education-primary-school:key-info-language-environment',
    defaultMessage: 'Tungumálaumhverfi',
  },
  childLanguages: {
    id: 'sp.education-primary-school:key-info-child-languages',
    defaultMessage: 'Tungumál barns',
  },
  preferredLanguage: {
    id: 'sp.education-primary-school:key-info-preferred-language',
    defaultMessage: 'Aðaltungumál barns',
  },
  interpreter: {
    id: 'sp.education-primary-school:key-info-interpreter',
    defaultMessage: 'Túlkur í samskiptum við skóla',
  },
  interpreterInfo: {
    id: 'sp.education-primary-school:key-info-interpreter-info',
    defaultMessage: 'Forsjáraðili þarf túlk í samskiptum við skóla',
  },
  signLanguage: {
    id: 'sp.education-primary-school:key-info-sign-language',
    defaultMessage: 'Táknmál',
  },
  signLanguageInfo: {
    id: 'sp.education-primary-school:key-info-sign-language-info',
    defaultMessage: 'Barn notar táknmál',
  },

  // 3. Heilsufarsupplýsingar
  healthProfileTitle: {
    id: 'sp.education-primary-school:key-info-health-title',
    defaultMessage: 'Heilsufarsupplýsingar',
  },
  healthEditTitle: {
    id: 'sp.education-primary-school:key-info-health-edit-title',
    defaultMessage: 'Breyta heilsufarsupplýsingum',
  },
  healthEditIntro: {
    id: 'sp.education-primary-school:key-info-health-edit-intro',
    defaultMessage: 'Skráðu heilsufarsupplýsingar fyrir barn',
  },
  foodAllergies: {
    id: 'sp.education-primary-school:key-info-food-allergies',
    defaultMessage: 'Fæðuofnæmi og óþol',
  },
  otherAllergies: {
    id: 'sp.education-primary-school:key-info-other-allergies',
    defaultMessage: 'Annað ofnæmi',
  },
  foodAllergyChoose: {
    id: 'sp.education-primary-school:key-info-allergy-choose',
    defaultMessage: 'Veldu ofnæmi og óþol',
  },
  otherAllergyChoose: {
    id: 'sp.education-primary-school:key-info-other-allergy-choose',
    defaultMessage: 'Veldu annað ofnæmi',
  },
  epipen: {
    id: 'sp.education-primary-school:key-info-epipen',
    defaultMessage: 'Adrenalínpenni',
  },
  medicalDiagnoses: {
    id: 'sp.education-primary-school:key-info-medical-diagnoses',
    defaultMessage: 'Sjúkdómsgreiningar sem skipta máli í skóla',
  },
  medicationAssistance: {
    id: 'sp.education-primary-school:key-info-medication-assistance',
    defaultMessage: 'Aðstoð við lyfjagjöf á skólatíma',
  },
  saveError: {
    id: 'sp.education-primary-school:key-info-save-error',
    defaultMessage: 'Ekki tókst að vista breytingar. Reyndu aftur.',
  },
  // Specific failures MMS reports with a code (contract v0.2 §5); anything else
  // falls back to saveError.
  errorAgentExists: {
    id: 'sp.education-primary-school:key-info-error-agent-exists',
    defaultMessage: 'Þessi einstaklingur er þegar skráður sem aðstandandi.',
  },
  errorIsGuardian: {
    id: 'sp.education-primary-school:key-info-error-is-guardian',
    defaultMessage:
      'Forsjáraðilar barnsins eru skráðir hjá skólanum og þarf ekki að skrá sem aðstandendur.',
  },
})

export const uniMessages = defineMessages({
  degree: {
    id: 'sp.education-graduation:education-grad-detail-degree',
    defaultMessage: 'Gráða',
  },
  graduationIntro: {
    id: 'sp.education-graduation:education-graduation-intro',
    defaultMessage:
      'Hér getur þú fundið yfirlit yfir brautskráningar frá háskólanámi',
    description: 'education graduation intro',
  },
  seeDetails: {
    id: 'sp.education-graduation:details',
    defaultMessage: 'Skoða',
  },
  program: {
    id: 'sp.education-graduation:education-grad-detail-program',
    defaultMessage: 'Námsleið',
  },
  faculty: {
    id: 'sp.education-graduation:education-grad-detail-faculty',
    defaultMessage: 'Deild',
  },
  school: {
    id: 'sp.education-graduation:education-grad-detail-school',
    defaultMessage: 'Svið',
  },
  institution: {
    id: 'sp.education-graduation:education-grad-detail-institution',
    defaultMessage: 'Stofnun',
  },
  graduationFiles: {
    id: 'sp.education-graduation:graduation-files',
    defaultMessage: 'Brautskráningargögn',
  },
  microCredentialsIntro: {
    id: 'sp.education-graduation:micro-credentials-intro',
    defaultMessage: 'Hér getur þú fundið yfirlit yfir örnám frá háskólanámi',
    description: 'Micro-credentials list intro',
  },
  studyLevel: {
    id: 'sp.education-graduation:study-level',
    defaultMessage: 'Námsstig',
    description:
      'Level of study label (used instead of degree for micro-credentials)',
  },
})

export const educationOverviewMessages = defineMessages({
  intro: {
    id: 'sp.education-overview:intro',
    defaultMessage:
      'Hér er yfirlit yfir skólagöngu þína. Einnig sjást hér upplýsingar um skólagöngu barna í þinni forsjá upp að 18 ára aldri. Skólagögn eru ekki öll aðgengileg á rafrænan hátt enn sem komið er en þau munu birtast hér eftir því sem fram vindur.',
    description: 'Education overview (landing page) intro',
  },
  noDataTag: {
    id: 'sp.education-overview:no-data-tag',
    defaultMessage: 'Engin gögn',
    description: 'Tag on the empty education overview',
  },
  noData: {
    id: 'sp.education-overview:no-data',
    defaultMessage: 'Engar upplýsingar um menntun fundust',
    description: 'Title of the empty education overview',
  },
  noDataMessage: {
    id: 'sp.education-overview:no-data-message',
    defaultMessage:
      'Við fundum hvorki upplýsingar um nám þitt né tengiliðaskráningu hjá skólum. Ef þú hefur lokið námi sem ætti að birtast hér skaltu hafa samband við viðkomandi skóla.',
    description:
      'Shown when there is neither contact information nor education history',
  },
  contactTitle: {
    id: 'sp.education-overview:contact-title',
    defaultMessage: 'Ég sem tengiliður',
    description: 'Title of the own contact information section',
  },
  contactDescription: {
    id: 'sp.education-overview:contact-description',
    defaultMessage:
      'Þessar upplýsingar sjá skólar barna sem eru í þinni forsjá eða þú hefur verið skráður sem aðstandandi hjá. Þær eru notaðar til að hafa samband við þig ef svo ber undir.',
    description: 'Description of the own contact information section',
  },
  contactSource: {
    id: 'sp.education-overview:contact-source',
    defaultMessage:
      'Upplýsingar eru geymdar í nemendagrunni MMS og sóttar þaðan.',
    description: 'Notice on where the contact information is stored',
  },
  contactEditTitle: {
    id: 'sp.education-overview:contact-edit-title',
    defaultMessage: 'Breyta tengiliðaupplýsingum',
    description: 'Title of the own contact information edit screen',
  },
  registeredTitle: {
    id: 'sp.education-overview:registered-title',
    defaultMessage: 'Þú ert skráð/ur sem forsjáraðili eða aðstandandi barns',
    description: 'Title of the notice shown when no contact info is recorded',
  },
  registeredMessage: {
    id: 'sp.education-overview:registered-message',
    defaultMessage:
      'Skráðu símanúmer og netfang svo skólinn geti haft samband við þig ef svo ber undir.',
    description: 'Notice shown when no contact info is recorded',
  },
  saveSuccess: {
    id: 'sp.education-overview:save-success',
    defaultMessage: 'Breytingin hefur verið vistuð.',
    description: 'Toast shown after the own contact info is saved',
  },
  phoneInvalid: {
    id: 'sp.education-overview:phone-invalid',
    defaultMessage: 'Símanúmerið er ekki á réttu sniði',
    description: 'Shown when MMS rejects the phone number',
  },
  emailInvalid: {
    id: 'sp.education-overview:email-invalid',
    defaultMessage: 'Netfangið er ekki gilt',
    description: 'Shown when MMS rejects the email',
  },
  clearTitle: {
    id: 'sp.education-overview:clear-title',
    defaultMessage: 'Eyða skráningu',
    description: 'Title of the modal shown before saving a cleared field',
  },
  clearText: {
    id: 'sp.education-overview:clear-text',
    defaultMessage:
      'Ertu viss um að þú viljir eyða {fields, select, phone {símanúmerinu} email {netfanginu} other {símanúmerinu og netfanginu}}? Skólinn sér þá ekki lengur þessar upplýsingar.',
    description:
      'Shown before saving when a stored phone and/or email was emptied; saving empty deletes the value (contract v0.4 §7.3)',
  },
  registerButton: {
    id: 'sp.education-overview:register-button',
    defaultMessage: 'Skrá upplýsingar',
    description: 'Button that opens the contact information edit screen',
  },
  historyTitle: {
    id: 'sp.education-overview:history-title',
    defaultMessage: 'Námsferill',
    description: 'Heading of the education history section on the overview',
  },
  historyEmpty: {
    id: 'sp.education-overview:history-empty',
    defaultMessage: 'Engar upplýsingar um námsferil fundust.',
    description: 'Shown when no school level has education history',
  },
  historyLoading: {
    id: 'sp.education-overview:history-loading',
    defaultMessage: 'Sæki upplýsingar um námsferil',
    description: 'Announced to screen readers while education history loads',
  },
  historyGraduated: {
    id: 'sp.education-overview:history-graduated',
    defaultMessage: 'Brautskráning {date}',
    description: 'Graduation date line on an education history card',
  },
  historyAllUniversity: {
    id: 'sp.education-overview:history-all-university',
    defaultMessage: 'Allt háskólanám',
    description: 'Link from the university section to all graduations',
  },
  historyAllDiplomas: {
    id: 'sp.education-overview:history-all-diplomas',
    defaultMessage: 'Öll prófskírteini',
    description: 'Link from the upper secondary section to all diplomas',
  },
  historyPrimaryNote: {
    id: 'sp.education-overview:history-primary-note',
    defaultMessage: 'Hér birtast aðeins niðurstöður samræmdra könnunarprófa.',
    description: 'Note under the primary school heading in education history',
  },
  quickLinksLabel: {
    id: 'sp.education-overview:quick-links-label',
    defaultMessage: 'Flýtileiðir',
    description: 'Accessible name of the quick links under the intro',
  },
  quickLinkAssessment: {
    id: 'sp.education-overview:quick-link-assessment',
    defaultMessage: 'Námsmat',
    description: 'Quick link to the primary school assessment page',
  },
  quickLinkDiplomas: {
    id: 'sp.education-overview:quick-link-diplomas',
    defaultMessage: 'Prófskírteini',
    description: 'Quick link to the upper secondary school diplomas page',
  },
  quickLinkUniversity: {
    id: 'sp.education-overview:quick-link-university',
    defaultMessage: 'Háskólanám',
    description: 'Quick link to the university graduations page',
  },
  notRegistered: {
    id: 'sp.education-overview:not-registered',
    defaultMessage: 'Ekkert skráð',
    description:
      'Shown in place of a phone number or email that is not recorded',
  },
})
