import { defineMessages } from 'react-intl'

export const m = defineMessages({
  chooseDelegation: {
    id: 'sp.access-control-delegations:choose-tabs',
    defaultMessage: 'Veldu umboð',
    description: 'Choose delegation',
  },
  noOutgoingDelegations: {
    id: 'sp.access-control-delegations:empty-outgoing',
    defaultMessage: 'Umboð sem þú hefur veitt öðrum munu birtast hér.',
  },
  noIncomingDelegations: {
    id: 'sp.access-control-delegations:empty-incoming',
    defaultMessage: 'Þegar aðrir hafa veitt þér umboð birtast þau hér.',
  },
  noDelegationsImageAlt: {
    id: 'sp.access-control-delegations:empty-image-alt',
    defaultMessage: 'Mynd af handarbandi',
  },
  searchPlaceholder: {
    id: 'sp.access-control-delegations:search-placeholder',
    defaultMessage: 'Leita eftir nafni eða kt.',
  },
  searchAllPlaceholder: {
    id: 'sp.access-control-delegations:search-all-placeholder',
    defaultMessage: 'Leita í öllum umboðum',
  },
  delegationTypeCustom: {
    id: 'sp.access-control-delegations:delegation-type-custom',
    defaultMessage: 'Umboð',
  },
  delegationTypeLegalGuardian: {
    id: 'sp.access-control-delegations:delegation-type-legal-guardian',
    defaultMessage: 'Forsjá',
  },
  delegationTypeGeneralMandate: {
    id: 'sp.access-control-delegations:delegation-type-general-mandate',
    defaultMessage: 'Allsherjarumboð',
  },
  delegationTypeGeneralMandateOutgoing: {
    id: 'sp.access-control-delegations:delegation-type-general-mandate-outgoing',
    defaultMessage: 'Allsherjarumboð þú hefur veitt öðrum',
  },
  delegationTypeGeneralMandateIncoming: {
    id: 'sp.access-control-delegations:delegation-type-general-mandate-incoming',
    defaultMessage: 'Allsherjarumboð sem þú hefur fengið',
  },
  delegationTypeProcurationHolder: {
    id: 'sp.access-control-delegations:delegation-type-procuration-holder',
    defaultMessage: 'Prókúra',
  },
  delegationTypePersonalRepresentative: {
    id: 'sp.access-control-delegations:delegation-type-personal-representative',
    defaultMessage: 'Pers. talsmaður',
  },
  delegationTypeCustomDesc: {
    id: 'sp.access-control-delegations:delegation-type-custom-desc',
    defaultMessage: 'Umboð sem eru veitt í aðgangstýringarkerfi Ísland.is',
  },
  delegationTypeLegalGuardianDesc: {
    id: 'sp.access-control-delegations:delegation-type-legal-guardian-desc',
    defaultMessage: 'Eru sótt úr forsjárskrá Þjóðskrár',
  },
  delegationTypeProcurationHolderDesc: {
    id: 'sp.access-control-delegations:delegation-type-procuration-holder-desc',
    defaultMessage: 'Eru sótt úr fyrirtækjaskrá Skattsins',
  },
  delegationTypePersonalRepresentativeDesc: {
    id: 'sp.access-control-delegations:delegation-type-personal-representative-desc',
    defaultMessage: 'Samningar frá Réttindagæslu fatlaðra',
  },
  outgoingDelegationsHeader: {
    id: 'sp.access-control-delegations:outgoing-delegations-header',
    defaultMessage: 'Umboð frá þér',
  },
  incomingDelegationsHeader: {
    id: 'sp.access-control-delegations:incoming-delegations-header',
    defaultMessage: 'Umboð til þín',
  },
  outgoingDelegationsTitle: {
    id: 'sp.access-control-delegations:outgoing-delegations-title',
    defaultMessage: 'Umboð sem þú hefur veitt öðrum',
  },
  incomingCustomDelegationsTitle: {
    id: 'sp.access-control-delegations:incoming-custom-delegations-title',
    defaultMessage: 'Umboð sem þér hefur verið veitt',
  },
  accessControl: {
    id: 'sp.access-control-delegations:accessControl',
    defaultMessage: 'Aðgangsstýring',
  },
  digitalDelegations: {
    id: 'sp.access-control-delegations:digital-delegations',
    defaultMessage: 'Rafræn umboð',
  },
  myDelegations: {
    id: 'sp.access-control-delegations:my-delegations',
    defaultMessage: 'Mín umboð',
  },
  serviceCategories: {
    id: 'sp.access-control-delegations:serviceCategories',
    defaultMessage: 'Þjónustuflokkar',
  },
  categoryDetails: {
    id: 'sp.access-control-delegations:categoryDetails',
    defaultMessage: 'Þjónustuflokkur',
  },
  faq: {
    id: 'sp.access-control-delegations:faq',
    defaultMessage: 'Algengar spurningar og svör',
  },
  serviceCategoriesDescription: {
    id: 'sp.access-control-delegations:serviceCategoriesDescription',
    defaultMessage:
      'Hér má sjá yfirlit yfir þjónustuflokka og réttindi sem þeim tengjast.',
  },
  whichDelegationsSuit: {
    id: 'sp.access-control-delegations:whichDelegationsSuit',
    defaultMessage: 'Hvaða umboð henta í hvaða tilvikum?',
  },
  delegationTypes: {
    id: 'sp.access-control-delegations:delegationTypes',
    defaultMessage: 'Tegundir umboða',
  },
  delegationsThatSuit: {
    id: 'sp.access-control-delegations:delegationsThatSuit',
    defaultMessage: 'Rafræn umboð sem henta',
  },
  errorTitle: {
    id: 'sp.access-control-delegations:errorTitle',
    defaultMessage: 'Villa kom upp',
  },
  errorLoadingCategories: {
    id: 'sp.access-control-delegations:errorLoadingCategories',
    defaultMessage: 'Ekki tókst að sækja þjónustuflokka',
  },
  noCategoriesAvailable: {
    id: 'sp.access-control-delegations:noCategoriesAvailable',
    defaultMessage: 'Engir þjónustuflokkar í boði',
  },
  noScopesInCategory: {
    id: 'sp.access-control-delegations:noScopesInCategory',
    defaultMessage: 'Engin réttindi í þessum flokki',
  },
  viewPermissions: {
    id: 'sp.access-control-delegations:viewPermissions',
    defaultMessage: 'Skoða réttindi',
  },
  loadingPermissions: {
    id: 'sp.access-control-delegations:loadingPermissions',
    defaultMessage: 'Sæki réttindi...',
  },
  errorLoadingPermissions: {
    id: 'sp.access-control-delegations:errorLoadingPermissions',
    defaultMessage: 'Ekki tókst að sækja réttindi',
  },
  noPermissionsAvailable: {
    id: 'sp.access-control-delegations:noPermissionsAvailable',
    defaultMessage: 'Engin réttindi í boði',
  },
  accessControlDelegationsIncoming: {
    id: 'sp.access-control-delegations:to-me',
    defaultMessage: 'Til mín',
  },
  accessControlDelegationsOutgoing: {
    id: 'sp.access-control-delegations:from-me',
    defaultMessage: 'Frá mér',
  },
  accessControlAccess: {
    id: 'sp.access-control-delegations:accessControlAccess',
    defaultMessage: 'Aðgangur',
  },
  allDomains: {
    id: 'sp.access-control-delegations:all-domains',
    defaultMessage: 'Öll kerfi',
  },
  domain: {
    id: 'sp.access-control-delegations:domain',
    defaultMessage: 'Kerfi',
  },
  chooseDomain: {
    id: 'sp.access-control-delegations:choose-domain',
    defaultMessage: 'Veldu kerfi',
  },
  expired: {
    id: 'sp.access-control-delegations:expired',
    defaultMessage: 'Útrunnið',
  },
  variableValidity: {
    id: 'sp.access-control-delegations:home-view-varies',
    defaultMessage: 'Breytilegur',
  },
  validityPeriod: {
    id: 'sp.access-control-delegations:validity-period',
    defaultMessage: 'Gildistími',
  },
  sameValidityPeriod: {
    id: 'sp.access-control-delegations:same-validity-period',
    defaultMessage: 'Sami gildistími fyrir öll réttindi',
  },
  delegationInSystem: {
    id: 'sp.access-control-delegations:delegation-in-system',
    defaultMessage: 'Umboð í kerfi',
  },
  accessHolder: {
    id: 'sp.access-control-delegations:access-holder',
    defaultMessage: 'Aðgangshafi',
  },
  accessOwner: {
    id: 'sp.access-control-delegations:delegation-to',
    defaultMessage: 'Aðgangsveitandi',
  },
  createdBy: {
    id: 'sp.access-control-delegations:created-by',
    defaultMessage: 'Skráð af',
  },
  accessScopes: {
    id: 'sp.access-control-delegations:access-title',
    defaultMessage: 'Réttindi',
  },
  selectedScopesWithValidityPeriod: {
    id: 'sp.access-control-delegations:selected-scopes-with-validity-period',
    defaultMessage: 'Umboð sem eru valin ásamt gildistíma',
  },
  accessScopesIntro: {
    id: 'sp.access-control-delegations:access-intro',
    defaultMessage:
      'Reyndu að lágmarka þau réttindi sem þú vilt veita viðkomandi eins mikið og mögulegt er.',
  },
  accessPeriod: {
    id: 'sp.access-control-delegations:access-period',
    defaultMessage: 'Gildistími',
  },
  accessConfirmModalTitle: {
    id: 'sp.access-control-delegations:access-confirm-modal-title',
    defaultMessage: 'Þú ert að veita aðgang',
  },
  confirmError: {
    id: 'sp.access-control-delegations:confirm-error',
    defaultMessage:
      'Ekki tókst að vista réttindi. Vinsamlegast reyndu aftur síðar',
  },
  deleteAccess: {
    id: 'sp.access-control-delegations:delete-access',
    defaultMessage: 'Eyða aðgangi',
  },
  accessRemoveModalTitle: {
    id: 'sp.access-control-delegations:access-remove-modal-content',
    defaultMessage: 'Ertu viss um að þú viljir eyða þessum aðgangi?',
  },
  deleteSuccess: {
    id: 'sp.access-control-delegations:delete-success',
    defaultMessage: 'Aðgangi eytt',
  },
  deleteError: {
    id: 'sp.access-control-delegations:delete-error',
    defaultMessage:
      'Ekki tókst að eyða umboði. Vinsamlegast reyndu aftur síðar',
  },
  deleteDelegationsFailed: {
    id: 'sp.access-control-delegations:delete-delegations-failed',
    defaultMessage: 'Ekki tókst að eyða eftirfarandi umboðum: {delegations}',
  },
  dateError: {
    id: 'sp.access-control-delegations:date-error',
    defaultMessage: 'Nauðsynlegt er að velja dagsetningu fyrir hvert umboð',
  },
  newAccess: {
    id: 'sp.access-control-delegations:new-delegation',
    defaultMessage: 'Nýtt umboð',
  },
  grantDelegation: {
    id: 'sp.access-control-delegations:grant-delegation',
    defaultMessage: 'Veita umboð',
  },
  accessControlIntro: {
    id: 'sp.access-control-delegations:header-intro-individual',
    defaultMessage:
      'Hérna getur þú veitt öðrum umboð og skoðað umboð sem aðrir hafa veitt þér. Þú getur eytt umboðum eða bætt við nýjum.',
  },
  accessControlIntroOnlyOutgoing: {
    id: 'sp.access-control-delegations:header-intro-only-outgoing',
    defaultMessage:
      'Hérna kemur listi yfir þau umboð sem þú hefur gefið öðrum. Þú getur eytt umboðum eða bætt við nýjum.',
  },
  saveAccess: {
    id: 'sp.access-control-delegations:empty-new-access',
    defaultMessage: 'Veita aðgang',
  },
  permission: {
    id: 'sp.access-control-delegations:access-explanation',
    defaultMessage: 'Heimild',
  },
  category: {
    id: 'sp.access-control-delegations:access-access',
    defaultMessage: 'Flokkur',
  },
  grantTitle: {
    id: 'sp.access-control-delegations:grant-title',
    defaultMessage: 'Veita aðgang',
  },
  grantIntro: {
    id: 'sp.access-control-delegations:grant-intro',
    defaultMessage:
      'Hér getur þú gefið öðrum aðgang til að sýsla með þín gögn hjá island.is',
  },
  grantFormAccessHolder: {
    id: 'sp.access-control-delegations:grant-form-access-holder',
    defaultMessage: 'Kennitala aðgangshafa',
  },
  grantIdentityError: {
    id: 'sp.access-control-delegations:grant-identity-error',
    defaultMessage: 'Enginn notandi fannst með þessa kennitölu.',
  },
  grantCreateError: {
    id: 'sp.access-control-delegations:grant-create-error',
    defaultMessage: 'Ekki tókst að búa til aðgang fyrir þennan notanda.',
  },
  grantDeceasedTitle: {
    id: 'sp.access-control-delegations:grant-deceased-title',
    defaultMessage: 'Ekki er hægt að stofna umboð',
  },
  grantDeceasedMessage: {
    id: 'sp.access-control-delegations:grant-deceased-message',
    defaultMessage: 'Ekki er hægt að veita umboð til látins einstaklings.',
  },
  grantRequiredSsn: {
    id: 'sp.access-control-delegations:grant-required-ssn',
    defaultMessage: 'Þú þarft að setja inn kennitölu',
  },
  grantInvalidSsn: {
    id: 'sp.access-control-delegations:grant-invalid-ssn',
    defaultMessage: 'Kennitalan er ekki gild kennitala',
  },
  grantSameSsn: {
    id: 'sp.access-control-delegations:grant-same-ssn',
    defaultMessage: 'Ekki má veita sjálfum sér umboð',
  },
  grantActorSsn: {
    id: 'sp.access-control-delegations:grant-actor-ssn',
    defaultMessage: 'Sem umboðshafi má ekki veita sjálfum sér umboð',
  },
  grantCompanySsn: {
    id: 'sp.access-control-delegations:grant-company-ssn',
    defaultMessage: 'Ekki má veita fyrirtækjum umboð',
  },
  grantRequiredDomain: {
    id: 'sp.access-control-delegations:grant-required-domain',
    defaultMessage: 'Skylda er að velja aðgangsstýringu',
  },
  grantNextStepDescription: {
    id: 'sp.access-control-delegations:next-step-description',
    defaultMessage:
      'Í næsta skrefi velurðu hvaða gögn viðkomandi getur skoðað eða sýslað með.',
  },
  grantChoosePermissions: {
    id: 'sp.access-control-delegations:choose-access-rights',
    defaultMessage: 'Velja réttindi',
  },
  grantChoosePeriod: {
    id: 'sp.access-control-delegations:choose-period',
    defaultMessage: 'Velja gildistíma umboðs',
  },
  grantAddMorePeople: {
    id: 'sp.access-control-delegations:grant-add-more-people',
    defaultMessage: 'Bæta við fleiri einstaklingum',
  },
  grantRemovePerson: {
    id: 'sp.access-control-delegations:grant-remove-person',
    defaultMessage: 'Fjarlægja',
  },
  closeModal: {
    id: 'sp.access-control-delegations:close-modal',
    defaultMessage: 'Loka glugga',
  },
  validTo: {
    id: 'sp.access-control-delegations:access-valid-to',
    defaultMessage: 'Í gildi til',
  },
  noValidToDate: {
    id: 'sp.access-control-delegations:no-valid-to-date',
    defaultMessage: 'Gildistími óendanlegur',
  },
  referenceId: {
    id: 'sp.access-control-delegations:reference-id',
    defaultMessage: 'Númer máls í Zendesk',
  },
  accessCreationSuccess: {
    id: 'sp.access-control-delegations:access-creation-success',
    defaultMessage: 'Umboð stofnað',
  },
  viewDelegationModalTitle: {
    id: 'sp.access-control-delegations:view-delegation-modal-title',
    defaultMessage: 'Upplýsingar um umboð',
  },
  // New delegation grant flow
  grantAccessNewTitle: {
    id: 'sp.access-control-delegations:grant-access-new-title',
    defaultMessage: 'Veita umboð',
  },
  editAccessTitle: {
    id: 'sp.access-control-delegations:edit-access-title',
    defaultMessage: 'Breyta umboði',
  },
  chooseRecipientsTitle: {
    id: 'sp.access-control-delegations:choose-recipients-title',
    defaultMessage: 'Hver á að fá umboðið?',
  },
  chooseRecipientsLabel: {
    id: 'sp.access-control-delegations:choose-recipients-label',
    defaultMessage: 'Velja umboðsaðila',
  },
  choosePermmissionsButtonLabel: {
    id: 'sp.access-control-delegations:choose-permissions-button-label',
    defaultMessage: 'Velja umboð til að veita',
  },
  choosePermissionsTitle: {
    id: 'sp.access-control-delegations:choose-permissions-title',
    defaultMessage: 'Hvaða réttindi viltu veita viðkomandi?',
  },
  choosePermissionsLabel: {
    id: 'sp.access-control-delegations:choose-permissions-label',
    defaultMessage: 'Velja réttindi',
  },
  choosePeriodButtonLabel: {
    id: 'sp.access-control-delegations:choose-period-button-label',
    defaultMessage: 'Velja gildistíma',
  },
  chooseRecipientsButtonLabel: {
    id: 'sp.access-control-delegations:choose-recipients-button-label',
    defaultMessage: 'Velja umboðsaðila',
  },
  choosePeriodTitle: {
    id: 'sp.access-control-delegations:choose-period-title',
    defaultMessage: 'Hversu lengi á umboðið að gilda?',
  },
  choosePeriodLabel: {
    id: 'sp.access-control-delegations:choose-period-label',
    defaultMessage: 'Velja gildistíma',
  },
  confirmAccessButtonLabel: {
    id: 'sp.access-control-delegations:confirm-access-button-label',
    defaultMessage: 'Staðfesta skráningu umboðs',
  },
  deleteWarningStepLabel: {
    id: 'sp.access-control-delegations:delete-warning-step-label',
    defaultMessage: 'Eyða umboði',
  },
  continueStepLabel: {
    id: 'sp.access-control-delegations:continue-step-label',
    defaultMessage: 'Halda áfram',
  },
  deleteWarningTitle: {
    id: 'sp.access-control-delegations:title-delete-warning',
    defaultMessage: 'Viltu eyða umboðinu?',
  },
  deleteWarningBody: {
    id: 'sp.access-control-delegations:delete-warning-body',
    defaultMessage: 'Ef öll réttindi eru fjarlægð verður umboðinu eytt.',
  },
  deleteWarningButton: {
    id: 'sp.access-control-delegations:delete-warning-button',
    defaultMessage: 'Eyða umboði',
  },
  confirmAccessModalTitle: {
    id: 'sp.access-control-delegations:confirm-access-modal-title',
    defaultMessage: 'Staðfesta veitingu á nýju umboði',
  },
  confirmEditAccessModalTitle: {
    id: 'sp.access-control-delegations:confirm-edit-access-modal-title',
    defaultMessage: 'Staðfesta breytingar á umboði',
  },
  searchScopesPlaceholder: {
    id: 'sp.access-control-delegations:search-scopes-placeholder',
    defaultMessage: 'Leita að umboði',
  },
  filterClearAll: {
    id: 'sp.access-control-delegations:filter-clear-all',
    defaultMessage: 'Hreinsa allar síur',
  },
  filterClear: {
    id: 'sp.access-control-delegations:filter-clear',
    defaultMessage: 'Hreinsa síu',
  },
  filterTags: {
    id: 'sp.access-control-delegations:filter-tags',
    defaultMessage: 'Tags',
  },
  filterDomains: {
    id: 'sp.access-control-delegations:filter-domains',
    defaultMessage: 'Stofnanir',
  },
  filterOpen: {
    id: 'sp.access-control-delegations:filter-open',
    defaultMessage: 'Opna síu',
  },
  grantAccessStepsTitle: {
    id: 'sp.access-control-delegations:grant-access-scopes-title',
    defaultMessage: 'Veita nýtt umboð',
  },
  grantAccessStepsIntro: {
    id: 'sp.access-control-delegations:grant-access-scopes-intro',
    defaultMessage:
      'Hérna getur þú, í þremur skrefum, veitt einstaklingum umboð til að sinna þínum erindum á vefsvæðum opinberra stofnana',
  },
  editAccessStepsTitle: {
    id: 'sp.access-control-delegations:edit-access-steps-title',
    defaultMessage: 'Breyta umboði',
  },
  editAccessStepsIntro: {
    id: 'sp.access-control-delegations:edit-access-steps-intro',
    defaultMessage:
      'Hérna getur þú bætt við umboðum, fjarlægt eða breytt gildistíma.',
  },
  accessPeriodSame: {
    id: 'sp.access-control-delegations:access-period-same',
    defaultMessage: 'Ég vil hafa sama gildistíma á öllum umboðum',
  },
  accessPeriodDifferent: {
    id: 'sp.access-control-delegations:access-period-different',
    defaultMessage: 'Ég vil hafa mismunandi gildistíma fyrir mismunandi umboð',
  },

  nationalId: {
    id: 'sp.access-control-delegations:national-id',
    defaultMessage: 'Kennitala',
  },
  delegationNr: {
    id: 'sp.access-control-delegations:delegation-nr',
    defaultMessage: 'Umboð {index}',
  },
  backButton: {
    id: 'sp.access-control-delegations:back-button',
    defaultMessage: 'Til baka',
  },

  // Table messages
  name: {
    id: 'sp.access-control-delegations:name',
    defaultMessage: 'Nafn',
  },
  numberOfDelegations: {
    id: 'sp.access-control-delegations:number-of-delegations',
    defaultMessage: 'Fjöldi umboða',
  },
  totalRights: {
    id: 'sp.access-control-delegations:total-rights',
    defaultMessage: 'Heildarfjöldi réttinda',
  },
  domains: {
    id: 'sp.access-control-delegations:domains',
    defaultMessage: 'Lén',
  },
  scopeDisplayName: {
    id: 'sp.access-control-delegations:scope-display-name',
    defaultMessage: 'Heiti réttinda',
  },
  validFrom: {
    id: 'sp.access-control-delegations:valid-from',
    defaultMessage: 'Gildir frá',
  },
  noDelegations: {
    id: 'sp.access-control-delegations:no-delegations',
    defaultMessage: 'Engin umboð fundust',
  },
  switch: {
    id: 'sp.access-control-delegations:switch',
    defaultMessage: 'Skipta',
  },
  procurationHolder: {
    id: 'sp.access-control-delegations:procuration-holder',
    defaultMessage: 'Prókúruhafi',
  },
  legalGuardian: {
    id: 'sp.access-control-delegations:legal-guardian',
    defaultMessage: 'Forsjá barns 16-19 ára',
  },
  legalGuardianMinor: {
    id: 'sp.access-control-delegations:legal-guardian-minor',
    defaultMessage: 'Forsjá barns 0-15 ára',
  },
  legalGuardianTableTitle: {
    id: 'sp.access-control-delegations:legal-guardian-table-title',
    defaultMessage: 'Börn í þinni forsjá',
  },
  procurationHolderTableTitle: {
    id: 'sp.access-control-delegations:procuration-holder-table-title',
    defaultMessage: 'Fyrirtæki þar sem þú ert prókúruhafi',
  },
  registry: {
    id: 'sp.access-control-delegations:registry',
    defaultMessage: 'Þjóðskrá',
  },
  revenueAndCustoms: {
    id: 'sp.access-control-delegations:revenue-and-customs',
    defaultMessage: 'Skatturinn',
  },
  read: {
    id: 'sp.access-control-delegations:read',
    defaultMessage: 'Skoða',
  },
  readAndWrite: {
    id: 'sp.access-control-delegations:read-and-write',
    defaultMessage: 'Skoða og breyta',
  },
  confirmDelegationExpiredTitle: {
    id: 'sp.access-control-delegations:confirm-delegation-expired-title',
    defaultMessage: 'Staðfestingin er útrunnin',
  },
  confirmDelegationExpiredMessage: {
    id: 'sp.access-control-delegations:confirm-delegation-expired-message',
    defaultMessage:
      'Umboðið var ekki staðfest í tæka tíð og tók því ekki gildi. Þú getur reynt aftur.',
  },
  confirmDelegationFailedMessage: {
    id: 'sp.access-control-delegations:confirm-delegation-failed-message',
    defaultMessage:
      'Ekki tókst að staðfesta umboðið og það var ekki veitt. Þú getur reynt aftur.',
  },
  stepUpTitle: {
    id: 'sp.access-control-delegations:step-up-title',
    defaultMessage: 'Staðfestu beiðnina',
  },
  stepUpFailedTitle: {
    id: 'sp.access-control-delegations:step-up-failed-title',
    defaultMessage: 'Auðkenning tókst ekki',
  },
  stepUpContext: {
    id: 'sp.access-control-delegations:step-up-context',
    defaultMessage: 'Beiðni um viðkvæmt umboð',
  },
  stepUpMethodSim: {
    id: 'sp.access-control-delegations:step-up-method-sim',
    defaultMessage: 'Rafræn skilríki í síma',
  },
  stepUpMethodApp: {
    id: 'sp.access-control-delegations:step-up-method-app',
    defaultMessage: 'Auðkennisappið',
  },
  stepUpBack: {
    id: 'sp.access-control-delegations:step-up-back',
    defaultMessage: 'Til baka',
  },
  stepUpRetry: {
    id: 'sp.access-control-delegations:step-up-retry',
    defaultMessage: 'Reyna aftur',
  },
  stepUpConfirmed: {
    id: 'sp.access-control-delegations:step-up-confirmed',
    defaultMessage: 'Umboðið hefur tekið gildi',
  },
  stepUpYourSecurityCode: {
    id: 'sp.access-control-delegations:step-up-your-security-code',
    defaultMessage: 'Öryggistalan þín er:',
  },
  stepUpSecurityCodeConfirmMessage: {
    id: 'sp.access-control-delegations:step-up-security-code-confirm-message',
    defaultMessage: 'Staðfestu ef sama tala birtist í símanum þínum.',
  },
  stepUpSecurityCodeConfirmMessageApp: {
    id: 'sp.access-control-delegations:step-up-security-code-confirm-message-app',
    defaultMessage: 'Staðfestu ef sama tala birtist í Auðkennisappinu.',
  },
  stepUpSecurityCodeConfirmSubtitle: {
    id: 'sp.access-control-delegations:step-up-security-code-confirm-subtitle',
    defaultMessage: 'Öryggistalan er ekki PIN-númer skilríkjanna.',
  },
  stepUpDeniedTitle: {
    id: 'sp.access-control-delegations:step-up-denied-title',
    defaultMessage: 'Hætt við auðkenningu',
  },
  stepUpDenied: {
    id: 'sp.access-control-delegations:step-up-denied',
    defaultMessage:
      'Hætt var við auðkenninguna og beiðnin hefur ekki verið samþykkt.',
  },
  stepUpTimedOutTitle: {
    id: 'sp.access-control-delegations:step-up-timed-out-title',
    defaultMessage: 'Tíminn rann út',
  },
  stepUpTimedOut: {
    id: 'sp.access-control-delegations:step-up-timed-out',
    defaultMessage:
      'Auðkenningin var ekki staðfest í tæka tíð og beiðnin hefur ekki verið samþykkt.',
  },
  stepUpUnavailableTitle: {
    id: 'sp.access-control-delegations:step-up-unavailable-title',
    defaultMessage: 'Ekki hægt að staðfesta',
  },
  stepUpUnavailable: {
    id: 'sp.access-control-delegations:step-up-unavailable',
    defaultMessage:
      'Ekki er hægt að staðfesta umboðið með rafrænum skilríkjum, t.d. ef þú skráðir þig inn með skilríkjum á korti eða staðfesting er ekki í boði eins og er. Umboðið var ekki veitt.',
  },
  sensitiveScopeTag: {
    id: 'sp.access-control-delegations:sensitive-scope-tag',
    defaultMessage: 'Viðkvæmt',
  },
  sensitiveScopeTooltip: {
    id: 'sp.access-control-delegations:sensitive-scope-tooltip',
    defaultMessage:
      'Þessi réttindi veita aðgang að viðkvæmum upplýsingum. Þú þarft að staðfesta umboðið með rafrænum skilríkjum.',
  },
  sensitiveScopesUnavailableTitle: {
    id: 'sp.access-control-delegations:sensitive-scopes-unavailable-title',
    defaultMessage: 'Viðkvæm réttindi eru ekki í boði',
  },
  sensitiveScopesUnavailableMessage: {
    id: 'sp.access-control-delegations:sensitive-scopes-unavailable-message',
    defaultMessage:
      'Þú skráðir þig inn með skilríkjum á korti. Réttindi merkt „Viðkvæmt“ þarf að staðfesta með rafrænum skilríkjum í síma eða Auðkennisappinu og því er aðeins hægt að veita þau eftir innskráningu með þeim.',
  },
  sensitiveScopesNotAvailableMessage: {
    id: 'sp.access-control-delegations:sensitive-scopes-not-available-message',
    defaultMessage:
      'Réttindi merkt „Viðkvæmt“ er ekki hægt að veita eins og er. Reyndu aftur síðar.',
  },
  sensitiveScopesSelectedTitle: {
    id: 'sp.access-control-delegations:sensitive-scopes-selected-title',
    defaultMessage: 'Þarfnast samþykkis með rafrænum skilríkjum',
  },
  confirmAccessSensitiveStepUpMessage: {
    id: 'sp.access-control-delegations:confirm-access-sensitive-step-up-message',
    defaultMessage: 'Þar sem umboðið inniheldur viðkvæm réttindi.',
  },
  confirmAccessAuthenticateButton: {
    id: 'sp.access-control-delegations:confirm-access-authenticate-button',
    defaultMessage: 'Auðkenna',
  },
  confirmAccessButton: {
    id: 'sp.access-control-delegations:confirm-access-button',
    defaultMessage: 'Staðfesta umboð',
  },
  headerName: {
    id: 'sp.access-control-delegations:header-name',
    defaultMessage: 'Nafn',
  },
  headerCompanyName: {
    id: 'sp.access-control-delegations:header-company-name',
    defaultMessage: 'Heiti',
  },
  headerDomain: {
    id: 'sp.access-control-delegations:header-domain',
    defaultMessage: 'Stofnun',
  },
  headerDelegationType: {
    id: 'sp.access-control-delegations:header-delegation-type',
    defaultMessage: 'Tegund umboðs',
  },
  headerValidityPeriod: {
    id: 'sp.access-control-delegations:header-validity-period',
    defaultMessage: 'Gildistími',
  },
  headerRegisteredDate: {
    id: 'sp.access-control-delegations:header-registered-date',
    defaultMessage: 'Skráð dags.',
  },
  headerScopeName: {
    id: 'sp.access-control-delegations:header-scope-name',
    defaultMessage: 'Heiti umboðs',
  },
  headerDescription: {
    id: 'sp.access-control-delegations:header-description',
    defaultMessage: 'Lýsing á umboði',
  },
  headerPermissionType: {
    id: 'sp.access-control-delegations:header-permission-type',
    defaultMessage: 'Tegund réttinda',
  },
  selectAll: {
    id: 'sp.access-control-delegations:select-all',
    defaultMessage: 'Velja allt',
  },
  noDelegationsFound: {
    id: 'sp.access-control-delegations:no-delegations-found',
    defaultMessage: 'Engin rafræn umboð fundust',
  },

  // Request a delegation ("Beiðni um umboð")
  requestDelegationNavTitle: {
    id: 'sp.access-control-delegations:request-delegation-nav-title',
    defaultMessage: 'Biðja um umboð',
  },
  delegationRequestsNavTitle: {
    id: 'sp.access-control-delegations:delegation-requests-nav-title',
    defaultMessage: 'Umboðsbeiðnir',
  },
  delegationRequestsPageTitle: {
    id: 'sp.access-control-delegations:delegation-requests-page-title',
    defaultMessage: 'Umboðsbeiðnir',
  },
  delegationRequestsPageIntro: {
    id: 'sp.access-control-delegations:delegation-requests-page-intro',
    defaultMessage:
      'Yfirlit yfir rafræn umboð sem þú hefur veitt öðrum og aðrir hafa veitt þér.',
  },
  noRequestsFound: {
    id: 'sp.access-control-delegations:no-requests-found',
    defaultMessage: 'Engar umboðsbeiðnir',
  },
  noRequestsFoundMessage: {
    id: 'sp.access-control-delegations:no-requests-found-message',
    defaultMessage:
      'Hér birtast umboðsbeiðnir sem þú sendir öðrum og beiðnir sem aðrir senda þér.',
  },
  searchAllRequestsPlaceholder: {
    id: 'sp.access-control-delegations:search-all-requests-placeholder',
    defaultMessage: 'Leita í öllum beiðnum',
  },
  requestsAlertTitle: {
    id: 'sp.access-control-delegations:requests-alert-title',
    defaultMessage: 'Beiðni um umboð',
  },
  requestsAlertMessage: {
    id: 'sp.access-control-delegations:requests-alert-message',
    defaultMessage:
      'Þú átt óskoðaða beiðni um umboð. Smelltu á hlekkinn til að skoða.',
  },
  requestsAlertLink: {
    id: 'sp.access-control-delegations:requests-alert-link',
    defaultMessage: 'Skoða umboðsbeiðnir',
  },
  incomingRequestsSectionTitle: {
    id: 'sp.access-control-delegations:incoming-requests-section-title',
    defaultMessage: 'Beiðnir um umboð',
  },
  incomingRequestsSectionSubtitle: {
    id: 'sp.access-control-delegations:incoming-requests-section-subtitle',
    defaultMessage:
      'Eftirfarandi aðilar hafa beðið um rafrænt umboð fyrir þína hönd.',
  },
  outgoingRequestsSectionTitle: {
    id: 'sp.access-control-delegations:outgoing-requests-section-title',
    defaultMessage: 'Sendar beiðnir',
  },
  outgoingRequestsSectionSubtitle: {
    id: 'sp.access-control-delegations:outgoing-requests-section-subtitle',
    defaultMessage:
      'Beiðnir til aðila sem þú hefur sent um rafrænt umboð fyrir.',
  },
  colDateReceived: {
    id: 'sp.access-control-delegations:col-date-received',
    defaultMessage: 'Dags. móttekin',
  },
  colDateSent: {
    id: 'sp.access-control-delegations:col-date-sent',
    defaultMessage: 'Dags. sent',
  },
  reviewBeidniButton: {
    id: 'sp.access-control-delegations:review-beidni-button',
    defaultMessage: 'Skoða beiðni',
  },
  requestTagApproved: {
    id: 'sp.access-control-delegations:request-tag-approved',
    defaultMessage: 'Beiðni samþykkt',
  },
  requestTagRejected: {
    id: 'sp.access-control-delegations:request-tag-rejected',
    defaultMessage: 'Beiðni hafnað',
  },
  requestTagExpired: {
    id: 'sp.access-control-delegations:request-tag-expired',
    defaultMessage: 'Beiðni útrunnin',
  },
  requestTagCancelled: {
    id: 'sp.access-control-delegations:request-tag-cancelled',
    defaultMessage: 'Beiðni afturkölluð',
  },
  requestTagAwaitingConfirmation: {
    id: 'sp.access-control-delegations:request-tag-awaiting-confirmation',
    defaultMessage: 'Bíður staðfestingar',
  },
  requestDelegationTitle: {
    id: 'sp.access-control-delegations:request-delegation-title',
    defaultMessage: 'Biðja um umboð',
  },
  requestDelegationIntro: {
    id: 'sp.access-control-delegations:request-delegation-intro',
    defaultMessage:
      'Hérna getur þú beðið einstakling eða fyrirtæki um umboð til að sinna erindum fyrir þeirra hönd á Ísland.is.',
  },
  requestChooseGranterTitle: {
    id: 'sp.access-control-delegations:request-choose-granter-title',
    defaultMessage: 'Hvern viltu biðja um umboð?',
  },
  requestChooseGranterLabel: {
    id: 'sp.access-control-delegations:request-choose-granter-label',
    defaultMessage: 'Velja umboðsgjafa',
  },
  requestGranterNationalIdLabel: {
    id: 'sp.access-control-delegations:request-granter-national-id-label',
    defaultMessage: 'Kennitala umboðsveitanda',
  },
  requestSameSsnError: {
    id: 'sp.access-control-delegations:request-same-ssn-error',
    defaultMessage: 'Ekki er hægt að biðja sjálfan sig um umboð',
  },
  requestChangeGranterTypeClearScopes: {
    id: 'sp.access-control-delegations:request-change-granter-type-clear-scopes',
    defaultMessage:
      'Þú hefur valið réttindi fyrir annars konar umboðsveitanda. Ef þú breytir umboðsveitanda úr einstaklingi í fyrirtæki (eða öfugt) þarf að hreinsa valin réttindi. Viltu halda áfram?',
  },
  requestChooseScopesTitle: {
    id: 'sp.access-control-delegations:request-choose-scopes-title',
    defaultMessage: 'Hvaða réttindi viltu biðja um?',
  },
  requestChooseGranterButtonLabel: {
    id: 'sp.access-control-delegations:request-choose-granter-button-label',
    defaultMessage: 'Velja réttindi',
  },
  requestChooseScopesButtonLabel: {
    id: 'sp.access-control-delegations:request-choose-scopes-button-label',
    defaultMessage: 'Velja gildistíma',
  },
  requestDetailsTitle: {
    id: 'sp.access-control-delegations:request-details-title',
    defaultMessage: 'Tengsl og tilgangur',
  },
  requestRelationshipLabel: {
    id: 'sp.access-control-delegations:request-relationship-label',
    defaultMessage: 'Tengsl þín við umboðsveitanda',
  },
  requestRelationshipPlaceholder: {
    id: 'sp.access-control-delegations:request-relationship-placeholder',
    defaultMessage: 'Veldu tengsl',
  },
  requestRelationshipRequired: {
    id: 'sp.access-control-delegations:request-relationship-required',
    defaultMessage: 'Nauðsynlegt er að skrá tengsl',
  },
  relationshipOptionParent: {
    id: 'sp.access-control-delegations:relationship-option-parent',
    defaultMessage: 'Foreldri',
  },
  relationshipOptionChild: {
    id: 'sp.access-control-delegations:relationship-option-child',
    defaultMessage: 'Barn',
  },
  relationshipOptionSpouse: {
    id: 'sp.access-control-delegations:relationship-option-spouse',
    defaultMessage: 'Maki eða sambúðaraðili',
  },
  relationshipOptionCaregiver: {
    id: 'sp.access-control-delegations:relationship-option-caregiver',
    defaultMessage: 'Umönnunaraðili',
  },
  relationshipOptionAccountant: {
    id: 'sp.access-control-delegations:relationship-option-accountant',
    defaultMessage: 'Endurskoðandi',
  },
  relationshipOptionBookkeeper: {
    id: 'sp.access-control-delegations:relationship-option-bookkeeper',
    defaultMessage: 'Bókari',
  },
  relationshipOptionLawyer: {
    id: 'sp.access-control-delegations:relationship-option-lawyer',
    defaultMessage: 'Lögmaður',
  },
  relationshipOptionEmployee: {
    id: 'sp.access-control-delegations:relationship-option-employee',
    defaultMessage: 'Starfsmaður',
  },
  relationshipOptionAdvisor: {
    id: 'sp.access-control-delegations:relationship-option-advisor',
    defaultMessage: 'Ráðgjafi',
  },
  relationshipOptionOther: {
    id: 'sp.access-control-delegations:relationship-option-other',
    defaultMessage: 'Annað',
  },
  requestReasonLabel: {
    id: 'sp.access-control-delegations:request-reason-label',
    defaultMessage: 'Tilgangur umboðsins',
  },
  requestReasonPlaceholder: {
    id: 'sp.access-control-delegations:request-reason-placeholder',
    defaultMessage: 'Lýstu því af hverju þú biður um umboðið',
  },
  requestReasonRequired: {
    id: 'sp.access-control-delegations:request-reason-required',
    defaultMessage: 'Nauðsynlegt er að skrá tilgang',
  },
  requestDetailsButtonLabel: {
    id: 'sp.access-control-delegations:request-details-button-label',
    defaultMessage: 'Yfirlit',
  },
  requestConfirmButtonLabel: {
    id: 'sp.access-control-delegations:request-confirm-button-label',
    defaultMessage: 'Senda beiðni',
  },
  requestConfirmTitle: {
    id: 'sp.access-control-delegations:request-confirm-title',
    defaultMessage: 'Yfirfarðu beiðnina',
  },
  requestSuccess: {
    id: 'sp.access-control-delegations:request-success',
    defaultMessage: 'Beiðni um umboð hefur verið send',
  },
  requestError: {
    id: 'sp.access-control-delegations:request-error',
    defaultMessage:
      'Ekki tókst að senda beiðni um umboð. Vinsamlegast reyndu aftur síðar.',
  },
  requestTooManyPendingError: {
    id: 'sp.access-control-delegations:request-too-many-pending-error',
    defaultMessage:
      'Þú ert með of margar opnar beiðnir. Afturkallaðu beiðni eða bíddu eftir svari áður en þú sendir nýja.',
  },
  requestBlockedError: {
    id: 'sp.access-control-delegations:request-blocked-error',
    defaultMessage:
      'Ekki er hægt að senda beiðni um umboð. Lokað hefur verið á nýjar beiðnir vegna ítrekaðra hafnana.',
  },
  requestRateLimitedError: {
    id: 'sp.access-control-delegations:request-rate-limited-error',
    defaultMessage:
      'Þú hefur sent of margar beiðnir um umboð í dag. Reyndu aftur á morgun.',
  },
  requestGrantorRateLimitedError: {
    id: 'sp.access-control-delegations:request-grantor-rate-limited-error',
    defaultMessage:
      'Þú hefur þegar sent þessum aðila beiðni í dag. Reyndu aftur á morgun.',
  },
  requestDuplicatePendingError: {
    id: 'sp.access-control-delegations:request-duplicate-pending-error',
    defaultMessage:
      'Þú ert þegar með opna beiðni til þessa aðila. Afturkallaðu hana eða bíddu eftir svari áður en þú sendir nýja.',
  },
  requestLimitTitle: {
    id: 'sp.access-control-delegations:request-limit-title',
    defaultMessage: 'Ekki er hægt að senda beiðni núna',
  },
  requestRelationshipHeader: {
    id: 'sp.access-control-delegations:request-relationship-header',
    defaultMessage: 'Tengsl',
  },
  requestReasonHeader: {
    id: 'sp.access-control-delegations:request-reason-header',
    defaultMessage: 'Tilgangur',
  },

  // Incoming requests (grantor side)
  incomingRequestsHeader: {
    id: 'sp.access-control-delegations:incoming-requests-header',
    defaultMessage: 'Beiðnir um umboð',
  },
  incomingRequestsTitle: {
    id: 'sp.access-control-delegations:incoming-requests-title',
    defaultMessage: 'Beiðnir sem bíða svara',
  },
  requestFrom: {
    id: 'sp.access-control-delegations:request-from',
    defaultMessage: 'Sendandi beiðni',
  },
  requestApprove: {
    id: 'sp.access-control-delegations:request-approve',
    defaultMessage: 'Samþykkja',
  },
  requestReviewButton: {
    id: 'sp.access-control-delegations:request-review-button',
    defaultMessage: 'Skoða',
  },
  requestApproveSuccess: {
    id: 'sp.access-control-delegations:request-approve-success',
    defaultMessage: 'Umboð veitt',
  },
  requestApproveError: {
    id: 'sp.access-control-delegations:request-approve-error',
    defaultMessage:
      'Ekki tókst að samþykkja beiðnina. Vinsamlegast reyndu aftur.',
  },
  requestReviewTitle: {
    id: 'sp.access-control-delegations:request-review-title',
    defaultMessage: 'Beiðni um umboð',
  },
  requestReviewIntro: {
    id: 'sp.access-control-delegations:request-review-intro',
    defaultMessage:
      'Vinsamlegast farðu vel yfir upplýsingar í beiðninni og taktu ákvörðun hvort þú viljir staðfesta eða hafna beiðninni.',
  },
  requestReceivedBadge: {
    id: 'sp.access-control-delegations:request-received-badge',
    defaultMessage: 'Barst {date}',
  },
  requestRequesterSectionTitle: {
    id: 'sp.access-control-delegations:request-requester-section-title',
    defaultMessage: 'Einstaklingur sem beðið hefur um umboð fyrir þína hönd:',
  },
  requestAskingSectionTitle: {
    id: 'sp.access-control-delegations:request-asking-section-title',
    defaultMessage: 'Einstaklingur sem er verið að biðja umboð',
  },
  requestSentTitle: {
    id: 'sp.access-control-delegations:request-sent-title',
    defaultMessage: 'Send beiðni um umboð',
  },
  requestSentBadge: {
    id: 'sp.access-control-delegations:request-sent-badge',
    defaultMessage: 'Send {date}',
  },
  requestCancelBeidniButton: {
    id: 'sp.access-control-delegations:request-cancel-beidni-button',
    defaultMessage: 'Afturkalla beiðni',
  },
  requestViewDelegation: {
    id: 'sp.access-control-delegations:request-view-delegation',
    defaultMessage: 'Skoða umboð',
  },
  requestScopesSectionTitle: {
    id: 'sp.access-control-delegations:request-scopes-section-title',
    defaultMessage: 'Umboð sem eru valin ásamt gildistíma og ástæðu:',
  },
  requestExplanationTitle: {
    id: 'sp.access-control-delegations:request-explanation-title',
    defaultMessage: 'Skýring fyrir beiðninni',
  },
  reviewScopeSelect: {
    id: 'sp.access-control-delegations:review-scope-select',
    defaultMessage: 'Velja',
  },
  reviewScopeName: {
    id: 'sp.access-control-delegations:review-scope-name',
    defaultMessage: 'Nafn',
  },
  reviewScopeRettindi: {
    id: 'sp.access-control-delegations:review-scope-rettindi',
    defaultMessage: 'Réttindi',
  },
  reviewScopeDescription: {
    id: 'sp.access-control-delegations:review-scope-description',
    defaultMessage: 'Lýsing á umboði',
  },
  reviewScopeType: {
    id: 'sp.access-control-delegations:review-scope-type',
    defaultMessage: 'Tegund',
  },
  accessTypeRead: {
    id: 'sp.access-control-delegations:access-type-read',
    defaultMessage: 'Skoða',
  },
  accessTypeReadWrite: {
    id: 'sp.access-control-delegations:access-type-read-write',
    defaultMessage: 'Skoða og breyta',
  },
  requestConfirmReviewButton: {
    id: 'sp.access-control-delegations:request-confirm-review-button',
    defaultMessage: 'Staðfesta beiðni',
  },
  requestRejectReviewButton: {
    id: 'sp.access-control-delegations:request-reject-review-button',
    defaultMessage: 'Hafna beiðni',
  },
  requestCannotGrantTitle: {
    id: 'sp.access-control-delegations:request-cannot-grant-title',
    defaultMessage: 'Þú getur ekki veitt öll umbeðin réttindi',
  },
  requestCannotGrantMessage: {
    id: 'sp.access-control-delegations:request-cannot-grant-message',
    defaultMessage:
      'Þú hefur ekki réttindi til að veita eftirfarandi umboð: {scopes}. Þú getur samþykkt hin réttindin, eða aðili með viðeigandi réttindi getur afgreitt beiðnina í heild.',
  },
  requestExpiresAt: {
    id: 'sp.access-control-delegations:request-expires-at',
    defaultMessage: 'Beiðnin fellur úr gildi',
  },
  requestReject: {
    id: 'sp.access-control-delegations:request-reject',
    defaultMessage: 'Hafna',
  },
  requestRejectSuccess: {
    id: 'sp.access-control-delegations:request-reject-success',
    defaultMessage: 'Beiðni hafnað',
  },
  requestRejectConfirmTitle: {
    id: 'sp.access-control-delegations:request-reject-confirm-title',
    defaultMessage: 'Hafna beiðni um umboð',
  },
  requestRejectConfirmText: {
    id: 'sp.access-control-delegations:request-reject-confirm-text',
    defaultMessage: 'Ertu viss um að þú viljir hafna beiðni frá {name}?',
  },
  requestRejectConfirmTracking: {
    id: 'sp.access-control-delegations:request-reject-confirm-tracking',
    defaultMessage:
      'Hafnanir eru skráðar. Aðili sem fær ítrekaðar hafnanir verður tilkynntur og lokað verður á frekari beiðnir frá viðkomandi.',
  },
  requestRejectConfirmButton: {
    id: 'sp.access-control-delegations:request-reject-confirm-button',
    defaultMessage: 'Hafna beiðni',
  },
  requestRejectError: {
    id: 'sp.access-control-delegations:request-reject-error',
    defaultMessage: 'Ekki tókst að hafna beiðni. Vinsamlegast reyndu aftur.',
  },
  requestScopesNotGrantable: {
    id: 'sp.access-control-delegations:request-scopes-not-grantable',
    defaultMessage:
      'Eftirfarandi umbeðin réttindi er ekki hægt að veita: {scopes}',
  },

  // Outgoing requests (requester side)
  outgoingRequestsHeader: {
    id: 'sp.access-control-delegations:outgoing-requests-header',
    defaultMessage: 'Beiðnir sem þú hefur sent',
  },
  outgoingRequestsTitle: {
    id: 'sp.access-control-delegations:outgoing-requests-title',
    defaultMessage: 'Sendar beiðnir um umboð',
  },
  requestTo: {
    id: 'sp.access-control-delegations:request-to',
    defaultMessage: 'Umboðsveitandi',
  },
  requestStatus: {
    id: 'sp.access-control-delegations:request-status',
    defaultMessage: 'Staða',
  },
  requestDateSent: {
    id: 'sp.access-control-delegations:request-date-sent',
    defaultMessage: 'Sent dags',
  },
  requestScopeCount: {
    id: 'sp.access-control-delegations:request-scope-count',
    defaultMessage: 'Fjöldi réttinda',
  },
  requestCancel: {
    id: 'sp.access-control-delegations:request-cancel',
    defaultMessage: 'Afturkalla',
  },
  requestCancelSuccess: {
    id: 'sp.access-control-delegations:request-cancel-success',
    defaultMessage: 'Beiðni afturkölluð',
  },
  requestCancelError: {
    id: 'sp.access-control-delegations:request-cancel-error',
    defaultMessage:
      'Ekki tókst að afturkalla beiðni. Vinsamlegast reyndu aftur.',
  },
  requestStatusPending: {
    id: 'sp.access-control-delegations:request-status-pending',
    defaultMessage: 'Bíður svars',
  },
  requestStatusApproved: {
    id: 'sp.access-control-delegations:request-status-approved',
    defaultMessage: 'Samþykkt',
  },
  requestStatusRejected: {
    id: 'sp.access-control-delegations:request-status-rejected',
    defaultMessage: 'Hafnað',
  },
  requestStatusCancelled: {
    id: 'sp.access-control-delegations:request-status-cancelled',
    defaultMessage: 'Afturkölluð',
  },
  requestStatusExpired: {
    id: 'sp.access-control-delegations:request-status-expired',
    defaultMessage: 'Útrunnin',
  },

  // Expiring delegations and extensions
  expiringAlertTitle: {
    id: 'sp.access-control-delegations:expiring-alert-title',
    defaultMessage:
      '{count, plural, one {# umboð rennur út} other {# umboð renna út}} á næstu 14 dögum',
  },
  expiringAlertMessage: {
    id: 'sp.access-control-delegations:expiring-alert-message',
    defaultMessage:
      'Opnaðu umboðin til að framlengja þau eða biðja um framlengingu.',
  },
  requestRenewal: {
    id: 'sp.access-control-delegations:request-renewal',
    defaultMessage: 'Biðja um endurnýjun',
  },
  renewDelegation: {
    id: 'sp.access-control-delegations:renew-delegation',
    defaultMessage: 'Endurnýja',
  },
  scopeExpiringTooltip: {
    id: 'sp.access-control-delegations:scope-expiring-tooltip',
    defaultMessage: 'Umboðið er að renna út',
  },
  delegationExpiringTag: {
    id: 'sp.access-control-delegations:delegation-expiring-tag',
    defaultMessage: 'Umboð að renna út',
  },
  delegationPartlyExpiringTag: {
    id: 'sp.access-control-delegations:delegation-partly-expiring-tag',
    defaultMessage: 'Hluti réttinda að renna út',
  },
  delegationPartlyExpiredTag: {
    id: 'sp.access-control-delegations:delegation-partly-expired-tag',
    defaultMessage: 'Hluti réttinda runninn út',
  },
  extendDelegation: {
    id: 'sp.access-control-delegations:extend-delegation',
    defaultMessage: 'Framlengja',
  },
  requestExtension: {
    id: 'sp.access-control-delegations:request-extension',
    defaultMessage: 'Biðja um framlengingu',
  },
  extendDelegationTitle: {
    id: 'sp.access-control-delegations:extend-delegation-title',
    defaultMessage: 'Framlengja umboð',
  },
  extendDelegationButton: {
    id: 'sp.access-control-delegations:extend-delegation-button',
    defaultMessage: 'Framlengja umboð',
  },
  extendDelegationSuccess: {
    id: 'sp.access-control-delegations:extend-delegation-success',
    defaultMessage: 'Umboð framlengt',
  },
  requestExtensionIntro: {
    id: 'sp.access-control-delegations:request-extension-intro',
    defaultMessage:
      '{name} fær tilkynningu og getur samþykkt beiðnina, breytt henni eða hafnað.',
  },
  requestExtensionSent: {
    id: 'sp.access-control-delegations:request-extension-sent',
    defaultMessage: 'Beiðni send. {name} fær tilkynningu á Mínum síðum.',
  },
  requestExtensionReviewTitle: {
    id: 'sp.access-control-delegations:request-extension-review-title',
    defaultMessage: 'Beiðni um framlengingu',
  },
  requestExtensionReviewIntro: {
    id: 'sp.access-control-delegations:request-extension-review-intro',
    defaultMessage: '{name} biður þig að framlengja umboð.',
  },
  requestExtensionApproveSuccess: {
    id: 'sp.access-control-delegations:request-extension-approve-success',
    defaultMessage: 'Umboð framlengt',
  },
  expiringScopesTitle: {
    id: 'sp.access-control-delegations:expiring-scopes-title',
    defaultMessage: 'Réttindi sem renna út',
  },
  delegationHolder: {
    id: 'sp.access-control-delegations:delegation-holder',
    defaultMessage: 'Umboðshafi',
  },
  delegationGrantor: {
    id: 'sp.access-control-delegations:delegation-grantor',
    defaultMessage: 'Umboðsveitandi',
  },
  headerValidUntil: {
    id: 'sp.access-control-delegations:header-valid-until',
    defaultMessage: 'Gildir til',
  },
  headerNewValidTo: {
    id: 'sp.access-control-delegations:header-new-valid-to',
    defaultMessage: 'Nýr gildistími',
  },
  extensionReasonLabel: {
    id: 'sp.access-control-delegations:extension-reason-label',
    defaultMessage: 'Tilgangur umboðsins',
  },
  extensionReasonPlaceholder: {
    id: 'sp.access-control-delegations:extension-reason-placeholder',
    defaultMessage: 'Lýstu því af hverju þú þarft umboðið áfram',
  },
  requestKindHeader: {
    id: 'sp.access-control-delegations:request-kind-header',
    defaultMessage: 'Tegund',
  },
  requestKindNew: {
    id: 'sp.access-control-delegations:request-kind-new',
    defaultMessage: 'Nýtt umboð',
  },
  requestKindExtension: {
    id: 'sp.access-control-delegations:request-kind-extension',
    defaultMessage: 'Framlenging',
  },
  buttonCancel: {
    id: 'sp.access-control-delegations:button-cancel',
    defaultMessage: 'Hætta við',
  },
  requestApprovedBadge: {
    id: 'sp.access-control-delegations:request-approved-badge',
    defaultMessage: 'Samþykkt {date}',
  },
  requestRejectedBadge: {
    id: 'sp.access-control-delegations:request-rejected-badge',
    defaultMessage: 'Hafnað {date}',
  },
  requestCancelledBadge: {
    id: 'sp.access-control-delegations:request-cancelled-badge',
    defaultMessage: 'Afturkölluð {date}',
  },
  requestExpiredBadge: {
    id: 'sp.access-control-delegations:request-expired-badge',
    defaultMessage: 'Rann út {date}',
  },
})
