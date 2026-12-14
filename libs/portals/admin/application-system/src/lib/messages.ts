import { defineMessages } from 'react-intl'

// Note that no translations exist for this namespace, thus no namespace exists in Contentful.
// Default messages are displayed to users as is.
export const m = defineMessages({
  // General
  applicationSystem: {
    id: 'admin-portal.application-system:name',
    defaultMessage: 'Umsóknakerfi',
  },
  applicationSystemDescription: {
    id: 'admin-portal.application-system:description',
    defaultMessage: 'Tölfræðigögn og umsjá umsóknakerfis',
  },
  overview: {
    id: 'admin-portal.application-system:overview',
    defaultMessage: 'Yfirlit',
  },
  applicationSystemApplications: {
    id: 'admin-portal.application-system:applications',
    defaultMessage: 'Umsóknir',
  },
  applicationSystemApplicationsDescription: {
    id: 'admin-portal.application-system:applicationsDescription',
    defaultMessage:
      'Athugið að til að fá nákvæmari leitarniðurstöður er gott að velja tegund umsóknar. Eingöngu er hægt að leita í kennitölu umsækjanda þegar leitað er í öllum umsóknarflokkum í einu.',
  },
  pleaseEnterValueToBeingSearch: {
    id: 'admin-portal.application-system:pleaseEnterValueToBeingSearch',
    defaultMessage: 'Sláðu inn kennitölu til að byrja leit',
  },
  createDiscount: {
    id: 'admin-portal.application-system:createDiscount',
    defaultMessage: 'Handvirkir kóðar',
  },
  openApplication: {
    id: 'admin-portal.application-system:openApplication',
    defaultMessage: 'Opna umsókn',
  },
  date: {
    id: 'admin-portal.application-system:date',
    defaultMessage: 'Dagsetning',
  },
  dateCreated: {
    id: 'admin-portal.application-system:dateCreated',
    defaultMessage: 'Umsókn stofnuð',
  },
  dateModified: {
    id: 'admin-portal.application-system:dateModified',
    defaultMessage: 'Síðast breytt',
  },
  application: {
    id: 'admin-portal.application-system:application',
    defaultMessage: 'Umsókn',
  },
  applicationType: {
    id: 'admin-portal.application-system:applicationType',
    defaultMessage: 'Tegund umsóknar',
  },
  applicationTypeDropdownPlaceholder: {
    id: 'admin-portal.application-system:applicationTypeDropdownPlaceholder',
    defaultMessage: 'Veldu tegund',
  },
  applicant: {
    id: 'admin-portal.application-system:applicant',
    defaultMessage: 'Umsækjandi',
  },
  procurer: {
    id: 'admin-portal.application-system:procurer',
    defaultMessage: 'Umboðshafi',
  },
  otherData: {
    id: 'admin-portal.application-system:otherData',
    defaultMessage: 'Önnur gögn',
  },
  name: {
    id: 'admin-portal.application-system:name',
    defaultMessage: 'Nafn',
  },
  nationalId: {
    id: 'admin-portal.application-system:nationalId',
    defaultMessage: 'Kennitala',
  },
  applicantNationalId: {
    id: 'admin-portal.application-system:applicantNationalId',
    defaultMessage: 'Kennitala umsækjanda',
  },
  email: {
    id: 'admin-portal.application-system:email',
    defaultMessage: 'Netfang',
  },
  phone: {
    id: 'admin-portal.application-system:phone',
    defaultMessage: 'Sími',
  },
  institution: {
    id: 'admin-portal.application-system:institution',
    defaultMessage: 'Stofnun',
  },
  institutionDropdownPlaceholder: {
    id: 'admin-portal.application-system:institutionDropdownPlaceholder',
    defaultMessage: 'Veldu stofnun',
  },
  status: {
    id: 'admin-portal.application-system:status',
    defaultMessage: 'Staða',
  },
  notFound: {
    id: 'admin-portal.application-system:notFound',
    defaultMessage: 'Engar umsóknir fundust',
  },
  pageLimitReachedTitle: {
    id: 'admin-portal.application-system:pageLimitReachedTitle',
    defaultMessage:
      'ATH. að aðeins er hægt að fletta í gegnum fyrstu {count} umsóknirnar',
  },
  pageLimitReachedDescription: {
    id: 'admin-portal.application-system:pageLimitReachedDescription',
    defaultMessage:
      'Notaðu síurnar hér að neðan til að þrengja niðurstöðurnar og finna eldri umsóknir.',
  },
  pageBeyondLimit: {
    id: 'admin-portal.application-system:pageBeyondLimit',
    defaultMessage: 'Notaðu síuna til að finna þínar umsóknir',
  },
  openApplicationHistory: {
    id: 'admin-portal.application-system:openApplicationHistory',
    defaultMessage: 'Opna umsóknarsögu',
  },
  closeApplicationHistory: {
    id: 'admin-portal.application-system:closeApplicationHistory',
    defaultMessage: 'Loka umsóknarsögu',
  },
  copyLinkToApplication: {
    id: 'admin-portal.application-system:copyLinkToApplication',
    defaultMessage: 'Afrita tengil á umsókn',
  },
  copyApplicationId: {
    id: 'admin-portal.application-system:copyApplicationId',
    defaultMessage: 'Afrita ID á umsókn',
  },
  copyLinkSuccessful: {
    id: 'admin-portal.application-system:copyLinkSuccessful',
    defaultMessage: 'Tengill afritaður',
  },
  copyIdSuccessful: {
    id: 'admin-portal.application-system:copyIdSuccessful',
    defaultMessage: 'ID afritað',
  },
  applicationPruned: {
    id: 'admin-portal.application-system:applicationPruned',
    defaultMessage: 'Öllum gögnum úr þessari umsókn hefur verið eytt.',
  },

  // Tags
  tagsInProgress: {
    id: 'admin-portal.application-system:tags.inProgress',
    defaultMessage: 'Í ferli',
  },
  tagsDone: {
    id: 'admin-portal.application-system:tags.completed',
    defaultMessage: 'Lokið',
  },
  tagsRejected: {
    id: 'admin-portal.application-system:tags.rejected',
    defaultMessage: 'Hafnað',
  },
  tagsApproved: {
    id: 'admin-portal.application-system:tags.approved',
    defaultMessage: 'Samþykkt',
  },
  tagsDraft: {
    id: 'admin-portal.application-system:tags.draft',
    defaultMessage: 'Í vinnslu',
  },
  tagsRequiresAction: {
    id: 'admin-portal.application-system:tags.requiresAction',
    defaultMessage: 'Krefst aðgerða',
  },
  tagsExpired: {
    id: 'admin-portal.application-system:tags.expired',
    defaultMessage: 'Útrunnin',
  },
  tagsAll: {
    id: 'admin-portal.application-system:tags.all',
    defaultMessage: 'Allar',
  },
  newApplication: {
    id: 'admin-portal.application-system:new.application',
    defaultMessage: 'Ný umsókn',
  },
  statistics: {
    id: 'admin-portal.application-system:statistics',
    defaultMessage: 'Tölfræði',
  },
  translations: {
    id: 'admin-portal.application-system:translations',
    defaultMessage: 'Þýðingar',
  },
  translationsDescription: {
    id: 'admin-portal.application-system:translationsDescription',
    defaultMessage: 'Þýðingar á umsóknum',
  },
  translationProgress: {
    id: 'admin-portal.application-system:translationProgress',
    defaultMessage: '{translated} af {total} þýtt',
  },
  translationOpen: {
    id: 'admin-portal.application-system:translationOpen',
    defaultMessage: 'Opna þýðingar',
  },
  sharedTranslationSpaces: {
    id: 'admin-portal.application-system:sharedTranslationSpaces',
    defaultMessage: 'Sameiginleg þýðingasvæði',
  },
  sharedTranslationSpacesDescription: {
    id: 'admin-portal.application-system:sharedTranslationSpacesDescription',
    defaultMessage:
      'Textar sem fleiri en ein umsókn notar, t.d. hnappar og algeng villuboð. Breyting hér birtist í öllum umsóknum sem nota svæðið.',
  },
  sharedTranslationNamespace: {
    id: 'admin-portal.application-system:sharedTranslationNamespace',
    defaultMessage: 'Nafnarammi',
  },
  sharedTranslationUsedBy: {
    id: 'admin-portal.application-system:sharedTranslationUsedBy',
    defaultMessage: 'Notað af',
  },
  sharedTranslationUsedByCount: {
    id: 'admin-portal.application-system:sharedTranslationUsedByCount',
    defaultMessage:
      'Notað af {count} umsóknum. Breytingar birtast í öllum þeim umsóknum.',
  },
  sharedTranslationUsedByAllApplications: {
    id: 'admin-portal.application-system:sharedTranslationUsedByAllApplications',
    defaultMessage:
      'Notað af öllum umsóknum. Breytingar birtast í öllum umsóknum.',
  },
  sharedTranslationNamespaceEmpty: {
    id: 'admin-portal.application-system:sharedTranslationNamespaceEmpty',
    defaultMessage: 'Engir þýðanlegar strengir fundust fyrir þetta svæði.',
  },
  translationBackToList: {
    id: 'admin-portal.application-system:translationBackToList',
    defaultMessage: 'Til baka í yfirlit',
  },
  translationSave: {
    id: 'admin-portal.application-system:translationSave',
    defaultMessage: 'Vista',
  },
  translationSaveAll: {
    id: 'admin-portal.application-system:translationSaveAll',
    defaultMessage: 'Vista allt',
  },
  translationStatesNavHide: {
    id: 'admin-portal.application-system:translationStatesNavHide',
    defaultMessage: 'Fela vallista yfir stöður',
  },
  translationStatesNavShow: {
    id: 'admin-portal.application-system:translationStatesNavShow',
    defaultMessage: 'Sýna vallista yfir stöður',
  },
  translationStatesNavDrawerAriaLabel: {
    id: 'admin-portal.application-system:translationStatesNavDrawerAriaLabel',
    defaultMessage: 'Yfirlit yfir stöður og skjái',
  },
  translationWorkspaceEmptyPreviewTitle: {
    id: 'admin-portal.application-system:translationWorkspaceEmptyPreviewTitle',
    defaultMessage: 'Ekkert til að forskoða',
  },
  translationWorkspaceEmptyPreviewMessage: {
    id: 'admin-portal.application-system:translationWorkspaceEmptyPreviewMessage',
    defaultMessage:
      'Þessi hluti umsóknarinnar inniheldur engin svæði sem hægt er að forskoða.',
  },
  translationWorkspaceLoadFailedTitle: {
    id: 'admin-portal.application-system:translationWorkspaceLoadFailedTitle',
    defaultMessage: 'Ekki tókst að sækja þýðingasvæðið',
  },
  translationWorkspaceNotFound: {
    id: 'admin-portal.application-system:translationWorkspaceNotFound',
    defaultMessage: 'Þýðingasvæðið fannst ekki',
  },
  customFieldPreviewEyebrow: {
    id: 'admin-portal.application-system:customFieldPreviewEyebrow',
    defaultMessage: 'Forskoðun · {componentName}',
  },
  customFieldPreviewFailed: {
    id: 'admin-portal.application-system:customFieldPreviewFailed',
    defaultMessage: 'Ekki tókst að forskoða þennan reit með sýnigögnum.',
  },
  customFieldPreviewFailedNote: {
    id: 'admin-portal.application-system:customFieldPreviewFailedNote',
    defaultMessage:
      'Þetta hefur ekki áhrif á textastrengina sjálfa, þeir eru áfram sýnilegir og breytanlegir hér til hægri.',
  },
  customFieldPreviewShowDetails: {
    id: 'admin-portal.application-system:customFieldPreviewShowDetails',
    defaultMessage: 'Sjá tæknilegar upplýsingar',
  },
  customFieldPreviewHideDetails: {
    id: 'admin-portal.application-system:customFieldPreviewHideDetails',
    defaultMessage: 'Fela tæknilegar upplýsingar',
  },
  translationsLoadFailedTitle: {
    id: 'admin-portal.application-system:translationsLoadFailedTitle',
    defaultMessage: 'Ekki tókst að sækja vistaða textastrengi',
  },
  translationsContentfulTokenRejected: {
    id: 'admin-portal.application-system:translationsContentfulTokenRejected',
    defaultMessage:
      'Aðgangslykill að Contentful kann að vera ógildur. Hafðu samband við Stafrænt Ísland.',
  },
  translationsContentfulUnavailable: {
    id: 'admin-portal.application-system:translationsContentfulUnavailable',
    defaultMessage:
      'Ekki tókst að ná sambandi við Contentful, reyndu aftur síðar.',
  },
  translationsLoadFailedFallback: {
    id: 'admin-portal.application-system:translationsLoadFailedFallback',
    defaultMessage:
      'Reitirnir sýna sjálfgefna texta og vistun breytinga kann að vera óvirk.',
  },
  translationsNamespaceNotExtracted: {
    id: 'admin-portal.application-system:translationsNamespaceNotExtracted',
    defaultMessage:
      'Þetta þýðingasvæði hefur ekki verið sett upp í Contentful. Hafðu samband við Stafrænt Ísland.',
  },
  translationWorkspacePanelOpen: {
    id: 'admin-portal.application-system:translationWorkspacePanelOpen',
    defaultMessage: 'Opna þýðingaborð',
  },
  translationWorkspacePanelClose: {
    id: 'admin-portal.application-system:translationWorkspacePanelClose',
    defaultMessage: 'Loka þýðingaborði',
  },
  roleFormAccordionLabelApplicant: {
    id: 'admin-portal.application-system:roleFormAccordionLabelApplicant',
    defaultMessage: 'Eyðublað umsækjanda',
  },
  roleFormAccordionLabelDelegate: {
    id: 'admin-portal.application-system:roleFormAccordionLabelDelegate',
    defaultMessage: 'Eyðublað umboðsmanns',
  },
  roleFormAccordionLabelGeneric: {
    id: 'admin-portal.application-system:roleFormAccordionLabelGeneric',
    defaultMessage: 'Eyðublað ({role})',
  },
  roleFormLabelAssignee: {
    id: 'admin-portal.application-system:roleFormLabelAssignee',
    defaultMessage: 'Eyðublað tengds aðila',
  },
  roleFormLabelReviewer: {
    id: 'admin-portal.application-system:roleFormLabelReviewer',
    defaultMessage: 'Eyðublað yfirferðaraðila',
  },
  roleFormLabelProcurer: {
    id: 'admin-portal.application-system:roleFormLabelProcurer',
    defaultMessage: 'Eyðublað málsvara',
  },
  roleFormLabelBuyer: {
    id: 'admin-portal.application-system:roleFormLabelBuyer',
    defaultMessage: 'Eyðublað kaupanda',
  },
  roleFormLabelActor: {
    id: 'admin-portal.application-system:roleFormLabelActor',
    defaultMessage: 'Eyðublað aðila',
  },
  roleFormLabelVmst: {
    id: 'admin-portal.application-system:roleFormLabelVmst',
    defaultMessage: 'Eyðublað Vinnumálastofnunar',
  },
  translationSaveFailed: {
    id: 'admin-portal.application-system:translationSaveFailed',
    defaultMessage: 'Ekki tókst að vista. {detail}',
  },
  translationSaveBlockedLoadFailed: {
    id: 'admin-portal.application-system:translationSaveBlockedLoadFailed',
    defaultMessage:
      'Vistaðir textastrengir voru ekki sóttir og því er ekki hægt að vista breytingar.',
  },
  translationSaveNoData: {
    id: 'admin-portal.application-system:translationSaveNoData',
    defaultMessage: 'Engin gögn komu til baka frá vefþjónustu.',
  },
  translationSaveAccessForbidden: {
    id: 'admin-portal.application-system:translationSaveAccessForbidden',
    defaultMessage: 'Þú hefur ekki aðgang að því að breyta þessum þýðingum.',
  },
  translationWritesDisabled: {
    id: 'admin-portal.application-system:translationWritesDisabled',
    defaultMessage: 'Lokað er fyrir breytingar á textastrengjum umsókna.',
  },
  sharedTranslationSpacesLoadFailed: {
    id: 'admin-portal.application-system:sharedTranslationSpacesLoadFailed',
    defaultMessage:
      'Ekki tókst að sækja sameiginleg þýðingasvæði, reyndu aftur síðar.',
  },
  translationValidationErrors: {
    id: 'admin-portal.application-system:translationValidationErrors',
    defaultMessage: 'Villumeldingar',
  },
  translationGoogleTranslate: {
    id: 'admin-portal.application-system:translationGoogleTranslate',
    defaultMessage: 'Þýða með Google',
  },
  translationGoogleTranslateAll: {
    id: 'admin-portal.application-system:translationGoogleTranslateAll',
    defaultMessage: 'Þýða alla texta í einu með Google',
  },
  translationGoogleTranslateAllTooltip: {
    id: 'admin-portal.application-system:translationGoogleTranslateAllTooltip',
    defaultMessage:
      'Þýðingar gerðar með Google Translate geta verið ófullkomnar og þarf að yfirfara þær',
  },
  translationGoogleTranslateFailed: {
    id: 'admin-portal.application-system:translationGoogleTranslateFailed',
    defaultMessage: 'Ekki tókst að þýða með Google',
  },
  translationStringsScopeScreen: {
    id: 'admin-portal.application-system:translationStringsScopeScreen',
    defaultMessage: 'Textar á skjá',
  },
  translationStringsScopeApplication: {
    id: 'admin-portal.application-system:translationStringsScopeApplication',
    defaultMessage: 'Allir textar í umsókn',
  },
  translationEditIcelandicToggle: {
    id: 'admin-portal.application-system:translationEditIcelandicToggle',
    defaultMessage: 'Breyta íslenskum textum',
  },
  translationReferenceLabelIcelandic: {
    id: 'admin-portal.application-system:translationReferenceLabelIcelandic',
    defaultMessage: 'Íslenska',
  },
  translationDefaultMessageLabel: {
    id: 'admin-portal.application-system:translationDefaultMessageLabel',
    defaultMessage: 'Frumtexti',
  },
  translationValueLabel: {
    id: 'admin-portal.application-system:translationValueLabel',
    defaultMessage: 'Þýðing',
  },
  translationStringsEmptyScreen: {
    id: 'admin-portal.application-system:translationStringsEmptyScreen',
    defaultMessage: 'Engir þýðanlegir textar fundust fyrir þennan skjá.',
  },
  translationStringsEmptyApplication: {
    id: 'admin-portal.application-system:translationStringsEmptyApplication',
    defaultMessage: 'Engir þýðanlegir textar fundust fyrir þetta umsóknarform.',
  },
  translationValidationErrorTag: {
    id: 'admin-portal.application-system:translationValidationErrorTag',
    defaultMessage: 'Villa',
  },
  translationValidationFieldSubtitle: {
    id: 'admin-portal.application-system:translationValidationFieldSubtitle',
    defaultMessage: 'Reitur: {field}',
  },
  translationValidationEmpty: {
    id: 'admin-portal.application-system:translationValidationEmpty',
    defaultMessage: 'Engar villumeldingar fundust fyrir þetta sniðmát.',
  },
  translationStringsScreenSelectHint: {
    id: 'admin-portal.application-system:translationStringsScreenSelectHint',
    defaultMessage:
      'Veldu skjá í flipanum Stöður til að skoða texta hans, eða skoðaðu allan texta sniðmátsins með því að nota „{applicationScope}“.',
  },
  translationStringsApplicationEmptyHint: {
    id: 'admin-portal.application-system:translationStringsApplicationEmptyHint',
    defaultMessage: 'Engir þýðanlegir textar fundust fyrir þetta umsóknarform.',
  },
  translationStringsListEmpty: {
    id: 'admin-portal.application-system:translationStringsListEmpty',
    defaultMessage: 'Engir þýðanlegir textar fundust.',
  },
  translationReview: {
    id: 'admin-portal.application-system:translationReview',
    defaultMessage: 'Samþykkja',
  },
  translationReviewAll: {
    id: 'admin-portal.application-system:translationReviewAll',
    defaultMessage: 'Samþykkja allt',
  },
  statisticsDescription: {
    id: 'admin-portal.application-system:statisticsDescription',
    defaultMessage:
      'Staður til að sækja tölfræði um umsóknir og skoða gröf tengd þeim.',
  },
  translationStatesTab: {
    id: 'admin-portal.application-system:translationStatesTab',
    defaultMessage: 'Skjáir / Stöður',
  },
  translationStringsTab: {
    id: 'admin-portal.application-system:translationStringsTab',
    defaultMessage: 'Textar',
  },
  translationWorkspaceTabsAriaLabel: {
    id: 'admin-portal.application-system:translationWorkspaceTabsAriaLabel',
    defaultMessage: 'Flokkar þýðingaborðs',
  },
  translationScreenStatusColumn: {
    id: 'admin-portal.application-system:translationScreenStatusColumn',
    defaultMessage: 'Skjár - staða',
  },
  translationStringsColumn: {
    id: 'admin-portal.application-system:translationStringsColumn',
    defaultMessage: 'Strengir',
  },

  // Filters
  clearFilter: {
    id: 'admin-portal.application-system:clearFilter',
    defaultMessage: 'Hreinsa síu',
  },
  clearAllFilters: {
    id: 'admin-portal.application-system:clearAllFilters',
    defaultMessage: 'Hreinsa allar síur',
  },
  openFilter: {
    id: 'admin-portal.application-system:openFilter',
    defaultMessage: 'Opna síu',
  },
  closeFilter: {
    id: 'admin-portal.application-system:closeFilter',
    defaultMessage: 'Loka síu',
  },
  filter: {
    id: 'admin-portal.application-system:filter',
    defaultMessage: 'Sía',
  },
  filterResults: {
    id: 'admin-portal.application-system:filterResults',
    defaultMessage: 'Sjá niðurstöður',
  },
  clearSelected: {
    id: 'admin-portal.application-system:clearSelected',
    defaultMessage: 'Hreinsa val',
  },
  searchPlaceholder: {
    id: 'admin-portal.application-system:searchPlaceholder',
    defaultMessage: 'Sláðu inn kennitölu',
  },
  searchApplicantPlaceholder: {
    id: 'admin-portal.application-system:searchApplicantPlaceholder',
    defaultMessage: 'Kennitala umsækjanda',
  },
  searchApplicantError: {
    id: 'admin-portal.application-system:searchApplicantError',
    defaultMessage: 'Kennitala verður að vera 10 tölustafir',
  },
  searchStrPlaceholder: {
    id: 'admin-portal.application-system:searchStrPlaceholder',
    defaultMessage: 'Sláðu inn leitarorð',
  },
  datePlaceholder: {
    id: 'admin-portal.application-system:datePlaceholder',
    defaultMessage: 'Veldu dagsetningu',
  },
  searchStr: {
    id: 'admin-portal.application-system:searchStr',
    defaultMessage: 'Leitarorð',
  },
  filterFrom: {
    id: 'admin-portal.application-system:filterFrom',
    defaultMessage: 'Frá',
  },
  filterTo: {
    id: 'admin-portal.application-system:filterTo',
    defaultMessage: 'Til',
  },
  resultCount: {
    id: 'admin-portal.application-system:resultCount',
    defaultMessage: '{count} umsóknir fundust',
  },
  tableHeaderInstitution: {
    id: 'admin-portal.application-system:tableHeaderInstitution',
    defaultMessage: 'Stofnun',
  },
  tableHeaderType: {
    id: 'admin-portal.application-system:tableHeaderType',
    defaultMessage: 'Týpa',
  },
  tableHeaderTotal: {
    id: 'admin-portal.application-system:tableHeaderTotal',
    defaultMessage: 'Samtals',
  },
  tableHeaderDraft: {
    id: 'admin-portal.application-system:tableHeaderDraft',
    defaultMessage: 'Drög',
  },
  tableHeaderInProgress: {
    id: 'admin-portal.application-system:tableHeaderInProgress',
    defaultMessage: 'Í vinnslu',
  },
  tableHeaderCompleted: {
    id: 'admin-portal.application-system:tableHeaderCompleted',
    defaultMessage: 'Lokið',
  },
  tableHeaderApproved: {
    id: 'admin-portal.application-system:tableHeaderApproved',
    defaultMessage: 'Samþykkt',
  },
  tableHeaderRejected: {
    id: 'admin-portal.application-system:tableHeaderRejected',
    defaultMessage: 'Hafnað',
  },
  noData: {
    id: 'admin-portal.application-system:noData',
    defaultMessage: 'Engin gögn fundust á tímabilinu...',
  },
  translationSaveDraft: {
    id: 'admin-portal.application-system:translationSaveDraft',
    defaultMessage: 'Vista breytingar',
  },
  translationMoreActions: {
    id: 'admin-portal.application-system:translationMoreActions',
    defaultMessage: 'Fleiri valkostir',
  },
  translationPublish: {
    id: 'admin-portal.application-system:translationPublish',
    defaultMessage: 'Gefa út',
  },
  translationPublishConfirm: {
    id: 'admin-portal.application-system:translationPublishConfirm',
    defaultMessage:
      'Ertu viss um að þú viljir birta þessar þýðingar? Þær verða sýnilegar notendum.',
  },
  translationPublishCancel: {
    id: 'admin-portal.application-system:translationPublishCancel',
    defaultMessage: 'Hætta við',
  },
  translationUnsavedChangesTitle: {
    id: 'admin-portal.application-system:translationUnsavedChangesTitle',
    defaultMessage: 'Óvistaðar breytingar',
  },
  translationUnsavedChangesMessage: {
    id: 'admin-portal.application-system:translationUnsavedChangesMessage',
    defaultMessage:
      'Þú átt óvistaðar breytingar. Viltu vista þær áður en þú ferð?',
  },
  translationUnsavedChangesDiscard: {
    id: 'admin-portal.application-system:translationUnsavedChangesDiscard',
    defaultMessage: 'Fara án vistunar',
  },
  translationPublishSuccess: {
    id: 'admin-portal.application-system:translationPublishSuccess',
    defaultMessage: 'Þýðingar hafa verið birtar.',
  },
  translationPublishFailed: {
    id: 'admin-portal.application-system:translationPublishFailed',
    defaultMessage: 'Ekki tókst að birta þýðingar. {detail}',
  },
  translationPublishHistory: {
    id: 'admin-portal.application-system:translationPublishHistory',
    defaultMessage: 'Útgáfusaga',
  },
  translationRollback: {
    id: 'admin-portal.application-system:translationRollback',
    defaultMessage: 'Endurheimta',
  },
  translationRollbackConfirm: {
    id: 'admin-portal.application-system:translationRollbackConfirm',
    defaultMessage:
      'Ertu viss um að þú viljir endurheimta þessa útgáfu? Núverandi útgefnar þýðingar verða yfirskrifaðar.',
  },
  translationRollbackDiscardsDrafts: {
    id: 'admin-portal.application-system:translationRollbackDiscardsDrafts',
    defaultMessage:
      'Þú átt {count, plural, one {# óvistaða breytingu} other {# óvistaðar breytingar}} sem tapast.',
  },
  translationRollbackSuccess: {
    id: 'admin-portal.application-system:translationRollbackSuccess',
    defaultMessage: 'Þýðingar hafa verið endurheimtar.',
  },
  translationRollbackFailed: {
    id: 'admin-portal.application-system:translationRollbackFailed',
    defaultMessage: 'Ekki tókst að endurheimta þýðingar. {detail}',
  },
  translationDraft: {
    id: 'admin-portal.application-system:translationDraft',
    defaultMessage: 'Drög',
  },
  translationPublished: {
    id: 'admin-portal.application-system:translationPublished',
    defaultMessage: 'Birt',
  },
  translationNoPublishHistory: {
    id: 'admin-portal.application-system:translationNoPublishHistory',
    defaultMessage: 'Engin útgáfusaga.',
  },
  translationCurrentVersion: {
    id: 'admin-portal.application-system:translationCurrentVersion',
    defaultMessage: 'Núverandi',
  },
  translationPublishedByLabel: {
    id: 'admin-portal.application-system:translationPublishedByLabel',
    defaultMessage: 'Útgefandi: {name}',
  },
  translationOnBehalfOfLabel: {
    id: 'admin-portal.application-system:translationOnBehalfOfLabel',
    defaultMessage: 'Fyrir hönd: {name}',
  },
  translationRolledBackToLabel: {
    id: 'admin-portal.application-system:translationRolledBackToLabel',
    defaultMessage: 'Endurheimt útgáfa frá {date}',
  },
  translationPublisherNameUnavailableLabel: {
    id: 'admin-portal.application-system:translationPublisherNameUnavailableLabel',
    defaultMessage: 'Nafn útgefanda ekki fáanlegt',
  },
  translationPublishHistoryShowMore: {
    id: 'admin-portal.application-system:translationPublishHistoryShowMore',
    defaultMessage: 'Sýna fleiri',
  },
  translationPublishedByUnknownLabel: {
    id: 'admin-portal.application-system:translationPublishedByUnknownLabel',
    defaultMessage: 'Nafn útgefanda ekki skráð',
  },
  translationWorkspaceOverviewPreviewHint: {
    id: 'admin-portal.application-system:translationWorkspaceOverviewPreviewHint',
    defaultMessage:
      'Raðir í yfirliti koma fram út frá svörum í umsókn. Þýðingahamur sýnir aðeins útlit; texta sem birtist mögulega hér má finna undir "Strengir" -> "Texti í allri umsókninni"',
  },
  translationWorkspaceOverviewPreviewStubKey: {
    id: 'admin-portal.application-system:translationWorkspaceOverviewPreviewStubKey',
    defaultMessage: 'Dálkur',
  },
  translationWorkspaceOverviewPreviewStubValue: {
    id: 'admin-portal.application-system:translationWorkspaceOverviewPreviewStubValue',
    defaultMessage: 'Gildi',
  },
  translationsAccessForbidden: {
    id: 'admin-portal.application-system:translationsAccessForbidden',
    defaultMessage: 'Þú hefur ekki aðgang að því að skoða þýðingar umsókna.',
  },
  translationsSlugColumn: {
    id: 'admin-portal.application-system:translationsSlugColumn',
    defaultMessage: 'Heiti slóðar',
  },
  translationsUsedByCount: {
    id: 'admin-portal.application-system:translationsUsedByCount',
    defaultMessage: '{count, plural, one {# umsókn} other {# umsóknir}}',
  },
  translationsUsedByAllApplications: {
    id: 'admin-portal.application-system:translationsUsedByAllApplications',
    defaultMessage: 'Allar umsóknir',
  },
  origin: {
    id: 'admin-portal.application-system:origin',
    defaultMessage: 'Uppruni',
  },
  originDropdownPlaceholder: {
    id: 'admin-portal.application-system:originDropdownPlaceholder',
    defaultMessage: 'Veldu uppruna',
  },
  tableHeaderOrigin: {
    id: 'admin-portal.application-system:tableHeaderOrigin',
    defaultMessage: 'Uppruni',
  },
  originFormSystem: {
    id: 'admin-portal.application-system:originFormSystem',
    defaultMessage: 'Umsóknasmiður',
  },
  originApplicationSystem: {
    id: 'admin-portal.application-system:originApplicationSystem',
    defaultMessage: 'Umsóknakerfi',
  },
})
