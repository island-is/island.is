import { defineMessages } from 'react-intl'

export const spmm = defineMessages({
  spouseIntro: {
    id: 'sp.family:data-info-spouse',
    defaultMessage: 'Hér fyrir neðan eru gögn um maka.',
  },
  childIntro: {
    id: 'sp.family:data-info-child',
    defaultMessage:
      'Hér fyrir neðan eru gögn um fjölskyldumeðlim. Þú hefur kost á að gera breytingar á eftirfarandi upplýsingum ef þú kýst.',
  },
  genderFemale: {
    id: 'sp.family:gender-female',
    defaultMessage: 'Kona',
  },
  genderFemaleMinor: {
    id: 'sp.family:gender-female-minor',
    defaultMessage: 'Stúlka',
  },
  genderMale: {
    id: 'sp.family:gender-male',
    defaultMessage: 'Karl',
  },
  genderMaleMinor: {
    id: 'sp.family:gender-male-minor',
    defaultMessage: 'Drengur',
  },
  genderTransgender: {
    id: 'sp.family:gender-transgender',
    defaultMessage: 'Kynsegin',
  },
  genderUnknown: {
    id: 'sp.family:gender-unknown',
    defaultMessage: 'Ekki vitað',
  },
  child: {
    id: 'sp.family:child',
    defaultMessage: 'Barn',
  },
  parent: {
    id: 'sp.family:parent',
    defaultMessage: 'Foreldri',
  },
  custodians: {
    id: 'sp.family:custodians',
    defaultMessage: 'Forsjáraðilar',
  },
  custodyStatus: {
    id: 'sp.family:custody-status',
    defaultMessage: 'Staða forsjár',
  },
  spouse: {
    id: 'sp.family:spouse',
    defaultMessage: 'Maki',
  },
  spouseAccusative: {
    id: 'sp.family:spouse-accusative',
    defaultMessage: 'Maka',
  },
  maritalStatusDivorced: {
    id: 'sp.family:marital-status-divorced',
    defaultMessage: 'Skilin(n) að lögum',
  },
  maritalStatusForeignResidence: {
    id: 'sp.family:marital-status-foreign-residence',
    defaultMessage:
      'Íslendingur með lögheimili erlendis; í hjúskap með útlendingi sem ekki er á skrá',
  },
  maritalStatusIcelandicResidence: {
    id: 'sp.family:marital-status-icelandic-residence',
    defaultMessage:
      'Íslendingur með lögheimili á Íslandi (t.d. námsmaður eða sendiráðsmaður); í hjúskap með útlendingi sem ekki er á skrá',
  },
  maritalStatusMarried: {
    id: 'sp.family:marital-status-married',
    defaultMessage: 'Gift/ur eða staðfest samvist',
  },
  maritalStatusMarriedLivingSep: {
    id: 'sp.family:marital-status-living-sep',
    defaultMessage: 'Hjón ekki í samvistum',
  },
  cohabitationWithSpouse: {
    id: 'sp.family:cohabitation-with-spouse',
    defaultMessage: 'Í sambúð',
  },
  maritalStatusMarriedToForeign: {
    id: 'sp.family:marital-status-married-to-foreign',
    defaultMessage:
      'Íslendingur í hjúskap með útlendingi sem nýtur úrlendisréttar og verður því ekki skráður (t.d. varnarliðsmaður eða sendiráðsmaður)',
  },
  maritalStatusSeparated: {
    id: 'sp.family:marital-status-separated',
    defaultMessage: 'Skilin(n) að borði og sæng',
  },
  maritalStatusUnknown: {
    id: 'sp.family:marital-status-unknown',
    defaultMessage: 'Hjúskaparstaða óupplýst',
  },
  maritalStatusUnmarried: {
    id: 'sp.family:marital-status-unmarried',
    defaultMessage: 'Ógift/ur',
  },
  maritalStatusWidowed: {
    id: 'sp.family:marital-status-widowed',
    defaultMessage: 'Ekkill, ekkja',
  },
  userInfoDesc: {
    id: 'sp.family:user-info-description',
    defaultMessage:
      'Hér eru gögn um þig og fjölskyldu þína sem sótt eru til Þjóðskrár. Með því að smella á skoða upplýsingar er hægt að óska eftir breytingum á þeim upplýsingum.',
  },
  userFamilyMembersOnNumber: {
    id: 'sp.family:user-famly-on-nr',
    defaultMessage: 'Einstaklingar með sömu lögheimilistengsl',
  },
  childRegisterModalButton: {
    id: 'sp.family:child-registration-modal-button',
    defaultMessage: 'Gera athugasemd við skráningu',
  },
  givenName: {
    id: 'sp.family:person-given-name',
    defaultMessage: 'Eiginnafn',
  },
  middleName: {
    id: 'sp.family:person-middle-name',
    defaultMessage: 'Millinafn',
  },
  lastName: {
    id: 'sp.family:person-last-name',
    defaultMessage: 'Kenninafn',
  },
  changeInNationalReg: {
    id: 'sp.family:change-in-national-registry',
    defaultMessage: 'Breyta í Þjóðskrá',
  },
  seeInfo: {
    id: 'sp.family:see-info',
    defaultMessage: 'Skoða upplýsingar',
  },
  editLink: {
    id: 'sp.family:edit-link',
    defaultMessage: 'Breyta hjá Þjóðskrá',
  },
  legalResidenceTooltip: {
    id: 'sp.family:legal-residence-tooltip',
    defaultMessage: 'Götuheiti, Húsnúmer, Íbúðarnúmer, Póstnúmer, Sveitarfélag',
  },
  temporaryResidence: {
    id: 'sp.family:temporary-residence',
    defaultMessage: 'Tímabundið aðsetur',
  },
  temporaryResidenceTooltip: {
    id: 'sp.family:temporary-residence-tooltip',
    defaultMessage:
      'Athugið að tímabundið aðsetur er ekki það sama og lögheimili.',
  },
})

export const mInformationNotifications = defineMessages({
  description: {
    id: 'sp.information-notifications:description',
    defaultMessage: 'Hér getur þú nálgast tilkynningar þínar.',
  },
  markAllRead: {
    id: 'sp.information-notifications:mark-all-read',
    defaultMessage: 'Merkja allt lesið',
  },
  allMarkedAsRead: {
    id: 'sp.information-notifications:all-marked-as-read',
    defaultMessage: 'Allar tilkynningar merktar lesnar',
  },
  fetchErrorTitle: {
    id: 'sp.information-notifications:fetch-error-title',
    defaultMessage: 'Ekki tókst að sækja tilkynningar',
  },
})

export const msg = defineMessages({
  email: {
    id: 'sp.settings:email',
    defaultMessage: 'Netfang',
  },
  saveEmail: {
    id: 'sp.settings:save-email',
    defaultMessage: 'Vista netfang',
  },
  add: {
    id: 'sp.settings:add',
    defaultMessage: 'Bæta við',
  },
  change: {
    id: 'sp.settings:change',
    defaultMessage: 'Breyta',
  },
  changeEmail: {
    id: 'sp.settings:change-email',
    defaultMessage: 'Breyta netfangi',
  },
  editEmailText: {
    id: 'sp.settings:edit-email-text',
    defaultMessage:
      'Með því að skrá netfangið þitt tryggir þú að tilkynningar berist til þín. Það netfang bætist sömuleiðis sjálfkrafa við allar umsóknir þínar á Ísland.is.',
  },
  saveTel: {
    id: 'sp.settings:save-tel',
    defaultMessage: 'Vista símanúmer',
  },
  tel: {
    id: 'sp.settings:tel',
    defaultMessage: 'Símanúmer',
  },
  changeTel: {
    id: 'sp.settings:change-tel',
    defaultMessage: 'Breyta símanúmeri',
  },
  editTelText: {
    id: 'sp.settings:edit-tel-text',
    defaultMessage:
      'Með því að skrá símanúmerið þitt bætist það sjálfkrafa við allar umsóknir þínar á Ísland.is.',
  },
  editBankInfoText: {
    id: 'sp.settings:edit-bankInfo-text',
    defaultMessage:
      'Hér getur þú gert breytingar á þeim bankareikningi sem þú vilt að Fjársýsla ríkisins noti til endurgreiðslu.',
  },
  editNudgeText: {
    id: 'sp.settings:edit-nudge-text',
    defaultMessage: `Stofnanir munu senda þér tilkynningu þegar þín bíða mikilvæg skilaboð í pósthólfinu.`,
  },
  editPaperMailText: {
    id: 'sp.settings:edit-paper-mail-text',
    defaultMessage: `Hér getur þú óskað eftir því að erindi frá hinu opinbera sem birtast í stafræna pósthólfinu þínu verði jafnframt send til þín í bréfpósti.`,
  },
  overlayIntro: {
    id: 'sp.settings:overlay-intro-text',
    defaultMessage: `Við komum til með að senda á þig mikilvægar tilkynningar og því er gott að vera með netfang og síma rétt skráð.`,
  },
  userProfileIntro: {
    id: 'sp.settings:user-profile-intro-text',
    defaultMessage: `Við komum til með að senda þér mikilvægar tilkynningar og því er gott að hafa netfang og símanúmer rétt skráð. Við meðhöndlum persónuupplýsingar í samræmi við [persónuverndarstefnu Ísland.is](https://island.is/s/stafraent-island/personuverndarstefna-island-is).`,
  },
  companysSettingsIntro: {
    id: 'sp.settings:company-settings-intro-text',
    defaultMessage: `Hér getur þú breytt upplýsingum um fyrirtækið`,
  },
  dropModalAllTitle: {
    id: 'sp.settings:dropmodal-all-title',
    defaultMessage: 'Engar upplýsingar skráðar',
  },
  dropModalAllText: {
    id: 'sp.settings:dropmodal-all-text',
    defaultMessage:
      'Við komum til með að senda á þig staðfestingar og tilkynningar og því er gott að vera með netfang og símanúmer skráð.',
  },
  dropModalEmailTitle: {
    id: 'sp.settings:dropmodal-email-title',
    defaultMessage: 'Engar netfangs upplýsingar skráðar',
  },
  dropModalEmailText: {
    id: 'sp.settings:dropmodal-email-text',
    defaultMessage: `Við komum til með að senda á þig staðfestingar og tilkynningar og því er gott að vera með netfang skráð.`,
  },
  dropModalTelTitle: {
    id: 'sp.settings:dropmodal-tel-title',
    defaultMessage: 'Engar símanúmers upplýsingar skráðar',
  },
  dropModalTelText: {
    id: 'sp.settings:dropmodal-tel-text',
    defaultMessage: `Við komum til með að senda á þig staðfestingar og tilkynningar og því er gott að vera með símanúmer skráð.`,
  },
  dropModalContinue: {
    id: 'sp.settings:dropmodal-continue-button',
    defaultMessage: 'Skrá',
  },
  dropModalDrop: {
    id: 'sp.settings:dropmodal-drop-button',
    defaultMessage: 'Vil ekki skrá',
  },
  errorOnlyNumbers: {
    id: 'sp.settings:only-numbers-allowed',
    defaultMessage: 'Eingöngu tölustafir eru leyfðir',
  },
  errorBankInputMaxLength: {
    id: 'sp.settings:bankInfo-required-length-msg',
    defaultMessage: `Númer banka er í mesta lagi 4 stafir`,
  },
  errorLedgerInputMaxLength: {
    id: 'sp.settings:bankInfo-hb-required-length-msg',
    defaultMessage: `Höfuðbók er í mesta lagi 2 stafir`,
  },
  errorAccountInputMaxLength: {
    id: 'sp.settings:bankInfo-account-required-length-msg',
    defaultMessage: `Reikningsnúmer er í mesta lagi 6 stafir.`,
  },
  errorBankInfoService: {
    id: 'sp.settings:bankInfo-service',
    defaultMessage: `Villa við að vista þennan reikning á þína kennitölu`,
  },
  inputBankLabel: {
    id: 'sp.settings:bankInfo-input-bank',
    defaultMessage: `Banki`,
  },
  inputLedgerLabel: {
    id: 'sp.settings:bankInfo-input-hb',
    defaultMessage: `Hb.`,
  },
  inputAccountNrLabel: {
    id: 'sp.settings:bankInfo-input-accountNr',
    defaultMessage: `Reikningsnúmer`,
  },
  buttonAccountSave: {
    id: 'sp.settings:bankInfo-button-save',
    defaultMessage: `Vista reikningsnúmer`,
  },
  buttonChange: {
    id: 'sp.settings:button-change',
    defaultMessage: `Breyta`,
  },
  saveSettings: {
    id: 'sp.settings:save-settings',
    defaultMessage: `Vista stillingar`,
  },
  errorTelReqLength: {
    id: 'sp.settings:tel-required-length-msg',
    defaultMessage: 'Símanúmer þarf að vera 7 tölustafir á lengd',
  },
  saveEmptyChange: {
    id: 'sp.settings:save-empty',
    defaultMessage: 'Vista tómt',
  },
  contactNotVerified: {
    id: 'sp.settings:contact-not-verified',
    defaultMessage: '{contactType} ekki staðfest',
  },
  contactNotVerifiedDescription: {
    id: 'sp.settings:contact-not-verified-description',
    defaultMessage:
      'Staðfestu {contactType} svo að tilkynningar skili sér örugglega til þín.',
  },
  confirmContact: {
    id: 'sp.settings:confirm-contact',
    defaultMessage: 'Staðfesta {contactType}',
  },
})

export const urls = defineMessages({
  editChild: {
    id: 'sp.family:url-edit-registration-child',
    defaultMessage:
      'https://www.skra.is/umsoknir/eydublod-umsoknir-og-vottord/stok-vara/?productid=703760ac-686f-11e6-943e-005056851dd2',
  },
  editResidenceChild: {
    id: 'sp.family:url-edit-residence-child',
    defaultMessage: 'https://skra.is/folk/flutningur/flutningur-barna/',
  },
  editChildReligion: {
    id: 'sp.family:url-edit-religion-child',
    defaultMessage:
      'https://www.skra.is/umsoknir/rafraen-skil/tru-eda-lifsskodunarfelag-barna-15-ara-og-yngri/',
  },
  editAdult: {
    id: 'sp.family:url-edit-registration-adult',
    defaultMessage:
      'https://www.skra.is/umsoknir/eydublod-umsoknir-og-vottord/stok-vara/?productid=5c55d7a6-089b-11e6-943d-005056851dd2',
  },
  editResidence: {
    id: 'sp.family:url-edit-residence-adult',
    defaultMessage:
      'https://www.skra.is/umsoknir/rafraen-skil/flutningstilkynning/',
  },
  editTemporaryResidence: {
    id: 'sp.family:url-edit-temporary-residence',
    defaultMessage: 'https://www.skra.is/folk/flutningur/timabundid-adsetur/',
  },
  editReligion: {
    id: 'sp.family:url-edit-religion-adult',
    defaultMessage:
      'https://www.skra.is/umsoknir/rafraen-skil/tru-og-lifsskodunarfelag',
  },
  editBanmarking: {
    id: 'sp.family:url-edit-banmarking-adult',
    defaultMessage: 'https://www.skra.is/umsoknir/rafraen-skil/bannmerking/',
  },
  contactThjodskra: {
    id: 'sp.family:contact-thjodskra',
    defaultMessage: 'https://www.skra.is/um-okkur/hafa-samband/',
  },
})

export const mCompany = defineMessages({
  subtitle: {
    id: 'sp.company:company-subtitle',
    defaultMessage:
      'Hér má nálgast upplýsingar úr fyrirtækjaskrá hjá Skattinum.',
  },
  name: {
    id: 'sp.company:name',
    defaultMessage: 'Nafn fyrirtækis',
  },
  registration: {
    id: 'sp.company:registration',
    defaultMessage: 'Stofnað/Skráð',
  },
  taxNr: {
    id: 'sp.company:tax-number',
    defaultMessage: 'Virðisaukaskattsnúmer',
  },
  operationForm: {
    id: 'sp.company:operation-form',
    defaultMessage: 'Rekstrarform',
  },
  industryClass: {
    id: 'sp.company:idustry-class',
    defaultMessage: 'ÍSAT Atvinnugreinaflokkun',
  },
})

export const mNotifications = defineMessages({
  intro: {
    id: 'sp.notifications:intro-text',
    defaultMessage:
      'Veldu hvernig þú vilt að stofnanir geti sent þér tilkynningar.',
  },
  introV2: {
    id: 'sp.notifications:intro-text-v2',
    defaultMessage:
      'Veldu hvernig þú vilt að stofnanir geti sent þér tilkynningar. Þú getur afþakkað almennar tilkynningar frá stofnunum eða flokki hér að neðan. Mikilvæg erindi sem krefjast viðbragða frá þér berast þér þó alltaf.',
  },
  notificationsLink: {
    id: 'sp.notifications:notifications-link',
    defaultMessage: 'Skoða mínar tilkynningar',
  },
  notificationsTabHow: {
    id: 'sp.notifications:notifications-tab-how',
    defaultMessage: 'Hvernig viltu fá tilkynningar?',
  },
  notificationsTabWhat: {
    id: 'sp.notifications:notifications-tab-what',
    defaultMessage: 'Hvaða tilkynningar viltu fá?',
  },
  emailNotifications: {
    id: 'sp.notifications:email-notifications',
    defaultMessage: 'Tilkynningar í tölvupósti',
  },
  emailNotificationsDescription: {
    id: 'sp.notifications:email-notifications-description',
    defaultMessage: 'Stofnanir geta sent þér tilkynningu með tölvupósti.',
  },
  emailNotificationsAriaLabel: {
    id: 'sp.notifications:email-notifications-aria-label',
    defaultMessage: 'Fá tilkynningar í tölvupósti?',
  },
  appNotifications: {
    id: 'sp.notifications:app-notifications',
    defaultMessage: 'Tilkynningar í Ísland.is appinu',
  },
  appNotificationsDescription: {
    id: 'sp.notifications:app-notifications-description',
    defaultMessage: 'Stofnanir geta sent þér tilkynniningar í Ísland.is appið.',
  },
  appNotificationsAriaLabel: {
    id: 'sp.notifications:app-notifications-aria-label',
    defaultMessage: 'Fá tilkynningar í Ísland.is appinu?',
  },
  smsNotifications: {
    id: 'sp.notifications:sms-notifications',
    defaultMessage: 'Tilkynningar í smáskilaboðum (SMS)',
  },
  smsNotificationsDescription: {
    id: 'sp.notifications:sms-notifications-description',
    defaultMessage:
      'Ef þú ert ekki með Ísland.is appið getur þú fengið ákveðnar tilkynningar frá stofnunum sendar sem smáskilaboð.',
  },
  smsNotificationsAriaLabel: {
    id: 'sp.notifications:sms-notifications-aria-label',
    defaultMessage: 'Fá tilkynningar í smáskilaboðum?',
  },
  delegations: {
    id: 'sp.notifications:delegations',
    defaultMessage: 'Umboð',
  },
  updateError: {
    id: 'sp.notifications:update-error',
    defaultMessage: 'Ekki tókst að vista stillingar',
  },
  noDelegationsTitle: {
    id: 'sp.notifications:no-delegations-title',
    defaultMessage: 'Engin umboð skráð',
  },
  noDelegationsDescriptions: {
    id: 'sp.notifications:no-delegations-description',
    defaultMessage: 'Stillingar fyrir umboð munu birtast hér.',
  },
  paperMailTitle: {
    id: 'sp.notifications:paper-mail-title',
    defaultMessage: 'Bréfpóstur',
  },
  paperMailDescription: {
    id: 'sp.notifications:paper-mail-description',
    defaultMessage:
      'Hér getur þú óskað eftir því að erindi frá hinu opinbera sem birtast í stafræna pósthólfinu þínu verði jafnframt send til þín í bréfpósti.',
  },
  paperMailAriaLabel: {
    id: 'sp.notifications:paper-mail-aria-label',
    defaultMessage: 'Fá tilkynningar í bréfpósti?',
  },
  actionablePriorityOnlyTitle: {
    id: 'sp.notifications:actionable-priority-only-title',
    defaultMessage: 'Aðeins viðbragðstilkynningar',
  },
  actionablePriorityOnlyDescription: {
    id: 'sp.notifications:actionable-priority-only-description',
    defaultMessage:
      'Fáðu eingöngu tilkynningar sem krefjast viðbragðs frá þér, svo þú missir ekki af mikilvægum atriðum þótt þú viljir ekki fá allar tilkynningar.',
  },
  actionablePriorityOnlyAriaLabel: {
    id: 'sp.notifications:actionable-priority-only-aria-label',
    defaultMessage: 'Fá aðeins viðbragðstilkynningar?',
  },
  actionablePriorityOnlyAlertTitle: {
    id: 'sp.notifications:actionable-priority-only-alert-title',
    defaultMessage: 'Kveikt er á viðbragðstilkynningum',
  },
  actionablePriorityOnlyAlertMessage: {
    id: 'sp.notifications:actionable-priority-only-alert-message',
    defaultMessage:
      'Á meðan kveikt er á að fá aðeins viðbragðstilkynningar er ekki hægt að breyta stillingum fyrir einstakar stofnanir.',
  },
  howIntro: {
    id: 'sp.notifications:notifications-how-intro',
    defaultMessage: 'Veldu hvernig þú vilt fá tilkynningar frá stofnunum',
  },
  howIntroTitle: {
    id: 'sp.notifications:notifications-how-intro-title',
    defaultMessage: 'Samskiptaleiðir',
  },
  whatIntro: {
    id: 'sp.notifications:notifications-what-intro',
    defaultMessage:
      'Veldu frá hvaða stofnun eða flokki þú vilt frá tilkynningar. Hér birtast aðeins stofnanir og flokkar sem þú hefur fengið skilaboð frá.',
  },
  whatIntroTitle: {
    id: 'sp.notifications:notifications-what-intro-title',
    defaultMessage: 'Stofnanir',
  },
  searchPlaceholder: {
    id: 'sp.notifications:search-placeholder',
    defaultMessage: 'Leitaðu að stofnun eða flokk',
  },
  categoriesBlockedCount: {
    id: 'sp.notifications:categories-blocked-count',
    defaultMessage:
      '{count, plural, one {# flokkur afþakkaður} other {# flokkar afþakkaðir}}',
  },
  actorNotificationSettingsIntroTitle: {
    id: 'sp.notifications:actor-notification-settings-intro-title',
    defaultMessage: 'Tilkynningastillingar umboðsaðila',
  },
  actorNotificationSettingsIntro: {
    id: 'sp.notifications:actor-notification-settings-intro',
    defaultMessage:
      'Hér stillir þú tilkynningar sem þú færð í umboði fyrir aðra, ekki þínar eigin. Þú velur hvernig og hvaða tilkynningar þú færð fyrir hvern aðila sem hefur veitt þér umboð. Tilkynningar sem krefjast viðbragða berast þér alltaf á meðan umboðið er í gildi.',
  },
})

export const mNotificationLine = defineMessages({
  markAsRead: {
    id: 'sp.notification-line:mark-as-read',
    defaultMessage: 'Merkja tilkynningu sem lesna',
  },
  markAsReadError: {
    id: 'sp.notification-line:mark-as-read-error',
    defaultMessage: 'Ekki tókst að merkja tilkynninguna sem lesna',
  },
  priorityInformative: {
    id: 'sp.notification-line:priority-informative',
    defaultMessage: 'Upplýsingar',
  },
  priorityImportant: {
    id: 'sp.notification-line:priority-important',
    defaultMessage: 'Mikilvægt',
  },
  priorityActionable: {
    id: 'sp.notification-line:priority-actionable',
    defaultMessage: 'Krefst aðgerðar',
  },
  today: {
    id: 'sp.notification-line:today',
    defaultMessage: 'Í dag',
  },
  yesterday: {
    id: 'sp.notification-line:yesterday',
    defaultMessage: 'Í gær',
  },
  deadlineRemaining: {
    id: 'sp.notification-line:deadline-remaining',
    defaultMessage:
      'Frestur: {days, plural, one {# dagur} other {# dagar}} · til {date}',
  },
  deadlineExpired: {
    id: 'sp.notification-line:deadline-expired',
    defaultMessage: 'Frestur rann út {date}',
  },
  deadlineToday: {
    id: 'sp.notification-line:deadline-today',
    defaultMessage: 'Frestur rennur út í dag',
  },
})

export const emailsMsg = defineMessages({
  registerEmail: {
    id: 'sp.settings:register-email',
    defaultMessage: 'Skrá netfang',
  },
  addEmail: {
    id: 'sp.settings:add-email',
    defaultMessage: 'Bæta við netfangi',
  },
  verificationCodeButtonAria: {
    id: 'sp.settings:verification-code-button-aria',
    defaultMessage: 'Valmynd fyrir staðfestingarkóða',
  },
  emails: {
    id: 'sp.settings:emails',
    defaultMessage: 'Netföng',
  },
  emailListText: {
    id: 'sp.settings:email-list-text',
    defaultMessage:
      'Hér er listi yfir netföng sem eru skráð hjá þér og umboðum tengt þér. Þú getur stillt {link}',
  },
  emailListTextLink: {
    id: 'sp.settings:email-list-text-link',
    defaultMessage: 'tilkynningar hér.',
  },
  close: {
    id: 'sp.settings:close',
    defaultMessage: 'Loka',
  },
  emailCardPopover: {
    id: 'sp.settings:email-card-popover',
    defaultMessage: 'Aðgerðalisti fyrir netfang',
  },
  emailMakePrimary: {
    id: 'sp.settings:email-make-primary',
    defaultMessage: 'Gera að aðalnetfangi',
  },
  emailDelete: {
    id: 'sp.settings:email-delete',
    defaultMessage: 'Eyða netfangi',
  },
  emailMakePrimarySuccess: {
    id: 'sp.settings:email-make-primary-success',
    defaultMessage: 'Aðalnetfangi breytt',
  },
  emailSetActorProfileSuccess: {
    id: 'sp.settings:email-set-actor-profile-success',
    defaultMessage: 'Netfang tengt umboði',
  },
  emailDeleteSuccess: {
    id: 'sp.settings:email-delete-success',
    defaultMessage: 'Netfangi eytt',
  },
  unverified: {
    id: 'sp.settings:unverified',
    defaultMessage: 'Óstaðfest',
  },
  connectedToDelegation: {
    id: 'sp.settings:connected_to_delegation',
    defaultMessage: 'Tengt umboði',
  },
  primary: {
    id: 'sp.settings:primary',
    defaultMessage: 'Aðalnetfang',
  },
  emailDeleteError: {
    id: 'sp.settings:email-delete-error',
    defaultMessage: 'Ekki tókst að eyða netfangi',
  },
  emailMakePrimaryError: {
    id: 'sp.settings:email-make-primary-error',
    defaultMessage: 'Ekki tókst að setja aðalnetfang',
  },
  emailSetActorProfileError: {
    id: 'sp.settings:email-set-actor-profile-error',
    defaultMessage: 'Ekki tókst að tengja netfang við umboð',
  },
  connectEmailToDelegation: {
    id: 'sp.settings:connect-email-to-delegation',
    defaultMessage: 'Tengja netfang við umboð',
  },
  confirmEmail: {
    id: 'sp.settings:confirm-email',
    defaultMessage: 'Staðfesta netfang',
  },
  cancel: {
    id: 'sp.settings:cancel',
    defaultMessage: 'Hætta við',
  },
  noCodeReceived: {
    id: 'sp.settings:no-code-received',
    defaultMessage: 'Fékk ekki sendan kóða?',
  },
  codeSentSuccess: {
    id: 'sp.settings:code-sent-success',
    defaultMessage: 'Kóði hefur verið sendur',
  },
  addEmailSuccess: {
    id: 'sp.settings:add-email-success',
    defaultMessage: 'Netfang skráð',
  },
  securityCode: {
    id: 'ids:security-code',
    defaultMessage: 'Öryggiskóði',
  },
  securityCodeSpecialIS: {
    id: 'sp.settings:security-code-special-is',
    defaultMessage: 'Öryggiskóði',
  },
  wrongCodeTitle: {
    id: 'sp.settings:wrong-code-title',
    defaultMessage: 'Rangur kóði sleginn inn',
  },
  confirm: {
    id: 'sp.settings:confirm',
    defaultMessage: 'Staðfesta',
  },
  ariaLabelVerifyingCode: {
    id: 'sp.settings:aria-label-verifying-code',
    defaultMessage: 'Staðfesta kóða',
  },
  ariaSubmitButtonDisabled: {
    id: 'sp.settings:aria-submit-button-disabled',
    defaultMessage: 'Staðfesta hnappur óvirkur, {label} vantar',
  },
  ariaLabelTwoFactorDigit: {
    id: 'ids:aria-label-two-factor-digit',
    defaultMessage:
      'Vinsamlega sláðu inn staðfestingarkóðann fyrir tölu {num}.',
  },
  ariaLabelTwoFactorDigitSimple: {
    id: 'ids:aria-label-two-factor-digit-simple',
    defaultMessage: 'Tala {num}',
  },
  securityCodeEmailIntro: {
    id: 'ids:security-code-email-intro',
    defaultMessage: 'Sláðu inn kóðann sem við sendum þér á {br}{email}',
  },
  errorOccured: {
    id: 'ids:error-occured',
    defaultMessage: 'Villa kom upp',
  },
  errorOccuredDescription: {
    id: 'ids:error-occured-description',
    defaultMessage: 'Ekki tókst að senda kóðann',
  },
  validateTwoFactorError: {
    id: 'ids:validate-two-factor-error',
    defaultMessage: 'Kóði er ekki á réttu formi',
  },
  noAttemptsLeftError: {
    id: 'ids:no-attempts-left-error',
    defaultMessage: 'Engar tilraunir eftir.',
  },
  emailAlreadyExists: {
    id: 'ids:email-already-exists',
    defaultMessage: 'Netfang er nú þegar til',
  },
  verificationExpired: {
    id: 'ids:verification-expired',
    defaultMessage: 'Kóðinn er útrunninn. Vinsamlegast biddu um nýjan kóða.',
  },
  tooManyAttempts: {
    id: 'ids:too-many-attempts',
    defaultMessage:
      'Of margar misheppnaðar tilraunir. Vinsamlegast biddu um nýjan kóða.',
  },
  verificationNotFound: {
    id: 'ids:verification-not-found',
    defaultMessage:
      'Staðfesting fannst ekki. Vinsamlegast biddu um nýjan kóða.',
  },
})

export const contractsMessages = defineMessages({
  contractsOverviewTitle: {
    id: 'sp.contracts:contracts-overview-title',
    defaultMessage: 'Samningar',
  },
  contractsOverviewSubtitle: {
    id: 'sp.contracts:contracts-overview-subtitle',
    defaultMessage:
      'Hér finnur þú upplýsingar um þína samninga úr leiguskrá Húsnæðis og Mannvirkjastofnunar.',
  },
  contractsOverviewLink1Url: {
    id: 'sp.contracts:contracts-overview-link-1-url',
    defaultMessage: 'https://island.is/gerd-og-skraning-husaleigusamninga',
  },
  contractsOverviewLink1Text: {
    id: 'sp.contracts:contracts-overview-link-1-text',
    defaultMessage: 'Gerð og skráning húsaleigusamninga',
  },
  contractsOverviewLink2Url: {
    id: 'sp.contracts:contracts-overview-link-2-url',
    defaultMessage: 'https://island.is/umsokn-um-husnaedisbaetur',
  },
  contractsOverviewLink2Text: {
    id: 'sp.contracts:contracts-overview-link-2-text',
    defaultMessage: 'Umsókn um húsnæðisbætur',
  },
  agreementNumber: {
    id: 'sp.contracts:agreement-number',
    defaultMessage: 'Samningsnúmer',
  },
  landlords: {
    id: 'sp.contracts:landlords',
    defaultMessage: 'Leigusalar',
  },
  tenants: {
    id: 'sp.contracts:tenants',
    defaultMessage: 'Leigjendur',
  },
  location: {
    id: 'sp.contracts:location',
    defaultMessage: 'Staðsetning',
  },

  lengthOfRentalAgreement: {
    id: 'sp.contracts:length-of-rental-agreement',
    defaultMessage: 'Leigutími',
  },
  rentalAgreementDate: {
    id: 'sp.contracts:rental-agreement-date',
    defaultMessage: '{from, date, long} - {to, date, long}',
  },
  rentalAgreementDateFrom: {
    id: 'sp.contracts:rental-agreement-date-from',
    defaultMessage: '{from, date, long} -',
  },
  status: {
    id: 'sp.contracts:status',
    defaultMessage: 'Staða',
  },
  active: {
    id: 'sp.contracts:active',
    defaultMessage: 'Í gildi',
  },
  cancelled: {
    id: 'sp.contracts:cancelled',
    defaultMessage: 'Rift',
  },
  invalid: {
    id: 'sp.contracts:invalid',
    defaultMessage: 'Ógildur',
  },
  expired: {
    id: 'sp.contracts:expired',
    defaultMessage: 'Útrunninn',
  },

  terminated: {
    id: 'sp.contracts:terminated',
    defaultMessage: 'Sagt upp',
  },
  pendingCancellation: {
    id: 'sp.contracts:pending-cancellation',
    defaultMessage: 'Bíður riftunar',
  },
  pendingTermination: {
    id: 'sp.contracts:pending-termination',
    defaultMessage: 'Bíður uppsagnar',
  },
  seeInfo: {
    id: 'sp.contracts:see-info',
    defaultMessage: 'Skoða upplýsingar',
  },
  recordsFound: {
    id: 'sp.contracts:records-found',
    defaultMessage:
      '{count, plural, one {# samningur fannst} other {# samningar fundust}}',
  },
  hideInactiveContracts: {
    id: 'sp.contracts:hide-inactive-contracts',
    defaultMessage: 'Fela óvirka samninga',
  },
  terminationDate: {
    id: 'sp.contracts:termination-date',
    defaultMessage: 'Uppsagnardagur',
  },
  terminateRentalAgreement: {
    id: 'sp.contracts:terminate-rental-agreement',
    defaultMessage: 'Afskrá leigusamning',
  },

  typeIndividualRoom: {
    id: 'sp.contracts:type-individual-room',
    defaultMessage: 'Leigusamningur vegna herbergis',
    description: 'The type of property being rented out',
  },
  typeResidential: {
    id: 'sp.contracts:type-residential',
    defaultMessage: 'Leigusamningur vegna íbúðarhúsnæðis',
    description: 'The type of property being rented out',
  },
  typeNonResidential: {
    id: 'sp.contracts:type-non-residential',
    defaultMessage:
      'Leigusamningur vegna atvinnuhúsnæðis sem er nýtt til íbúðar',
    description: 'The type of property being rented out',
  },
})

export const mRegisteredDevice = defineMessages({
  title: {
    id: 'sp.settings:registered-device-title',
    defaultMessage: 'Skráð tæki',
  },
  intro: {
    id: 'sp.settings:registered-device-intro',
    defaultMessage:
      'Þetta er tækið þar sem þú ert skráð(ur) inn í Ísland.is appið. Aðeins eitt tæki getur verið skráð í einu.',
  },
  unknownDevice: {
    id: 'sp.settings:registered-device-unknown',
    defaultMessage: 'Óþekkt tæki',
  },
  registered: {
    id: 'sp.settings:registered-device-registered',
    defaultMessage: 'Skráð {date}',
  },
  emptyTitle: {
    id: 'sp.settings:registered-device-empty-title',
    defaultMessage: 'Ekkert skráð tæki',
  },
  emptyText: {
    id: 'sp.settings:registered-device-empty-text',
    defaultMessage: 'Tæki skráist þegar þú skráir þig inn í Ísland.is appið.',
  },
  remove: {
    id: 'sp.settings:registered-device-remove',
    defaultMessage: 'Fjarlægja tæki',
  },
  removeText: {
    id: 'sp.settings:registered-device-remove-text',
    defaultMessage:
      'Þú ert að skrá þig út úr Ísland.is appinu á tækinu {device}. Til að nota appið þar aftur skráir þú þig inn með rafrænum skilríkjum.',
  },
  cancel: {
    id: 'sp.settings:registered-device-cancel',
    defaultMessage: 'Hætta við',
  },
  removed: {
    id: 'sp.settings:registered-device-removed',
    defaultMessage: 'Tækið var fjarlægt',
  },
  removeError: {
    id: 'sp.settings:registered-device-remove-error',
    defaultMessage: 'Ekki tókst að fjarlægja tækið',
  },
})
