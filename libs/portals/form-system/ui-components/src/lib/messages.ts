import { defineMessages } from 'react-intl'

export const m = defineMessages({
  atLeastOneChildRequired: {
    id: 'form.system:at-least-one-child-required',
    defaultMessage: 'Veldu að minnsta kosti eitt barn.',
    description:
      'Validation message when a required child field has no selection',
  },
  noChildrenSelected: {
    id: 'form.system:no-children-selected',
    defaultMessage: 'Engin börn valin.',
    description: 'Empty state when no children were selected',
  },
  custodyChildren: {
    id: 'form.system:custody-children',
    defaultMessage: 'Börn í forsjá',
    description: 'Custody children table label',
  },
  noCustodyChildren: {
    id: 'form.system:no-custody-children',
    defaultMessage: 'Engin börn í forsjá fundust.',
    description: 'Empty state for the custody children table',
  },
  previewWithRestrictions: {
    id: 'form.system:preview-with-restrictions',
    defaultMessage: 'Skoða með tengingum',
    description: 'Preview with dependencies enabled',
  },
  exactNumberLength: {
    id: 'form.system:exact-number-length',
    defaultMessage: 'Talan verður að innihalda {length} tölustafi',
    description: 'Exact number of digits validation message',
  },
  minNumberLength: {
    id: 'form.system:min-number-length',
    defaultMessage:
      'Talan verður að innihalda að minnsta kosti {minLength} tölustafi',
    description: 'Minimum number of digits validation message',
  },
  maxNumberLength: {
    id: 'form.system:max-number-length',
    defaultMessage: 'Talan má að hámarki innihalda {maxLength} tölustafi',
    description: 'Maximum number of digits validation message',
  },
  rootName: {
    id: 'form.system:application-builder',
    defaultMessage: 'Umsóknasmiður',
    description: 'Form builder',
  },
  showSidebar: {
    id: 'form.system:show-sidebar',
    defaultMessage: 'Sýna valmynd',
    description: 'Show sidebar',
  },
  hideSidebar: {
    id: 'form.system:hide-sidebar',
    defaultMessage: 'Fela valmynd',
    description: 'Hide sidebar',
  },
  form: {
    id: 'form.system:form',
    defaultMessage: 'Form',
    description: 'Form',
  },
  newForm: {
    id: 'form.system:new-form',
    defaultMessage: 'Nýtt',
    description: 'New',
  },
  exportForm: {
    id: 'form.system:export-form',
    defaultMessage: 'Flytja út',
    description: 'Export',
  },
  importForm: {
    id: 'form.system:import-form',
    defaultMessage: 'Flytja inn',
    description: 'Import',
  },
  exportFormError: {
    id: 'form.system:export-form-error',
    defaultMessage: 'Ekki tókst að flytja út eyðublað.',
    description: 'Form export failed',
  },
  importFormError: {
    id: 'form.system:import-form-error',
    defaultMessage:
      'Ekki tókst að flytja inn eyðublað. Athugaðu skrána og stillingar stofnunar.',
    description: 'Form import failed',
  },
  saveListItemError: {
    id: 'form.system:save-list-item-error',
    defaultMessage: 'Ekki tókst að vista valkostinn. Reyndu aftur.',
    description: 'Error when saving a list item fails',
  },
  saveApplicantNameError: {
    id: 'form.system:save-applicant-name-error',
    defaultMessage: 'Ekki tókst að vista heiti aðila. Reyndu aftur.',
    description: 'Error when saving an applicant heading fails',
  },
  newApplication: {
    id: 'form.system:new-application',
    defaultMessage: 'Ný umsókn',
    description: 'New application',
  },
  organization: {
    id: 'form.system:organization',
    defaultMessage: 'Stofnun',
    description: 'Organization',
  },
  applications: {
    id: 'form.system:applications',
    defaultMessage: 'Umsóknir',
    description: 'Applications',
  },
  yourApplications: {
    id: 'form.system:your-applications',
    defaultMessage: 'Þínar umsóknir',
    description: 'Your applications',
  },
  administration: {
    id: 'form.system:administration',
    defaultMessage: 'Kerfisstjórnun',
    description: 'Administration',
  },
  overview: {
    id: 'form.system:overview',
    defaultMessage: 'Yfirlitsíða',
    description: 'Overview page',
  },
  back: {
    id: 'form.system:back',
    defaultMessage: 'Til baka',
    description: 'Back',
  },
  state: {
    id: 'form.system:state',
    defaultMessage: 'Staða',
    description: 'State',
  },
  individualName: {
    id: 'form.system:individual-name',
    defaultMessage: 'Nafn',
    description: 'Name',
  },
  name: {
    id: 'form.system:name',
    defaultMessage: 'Heiti',
    description: 'Name',
  },
  nameEnglish: {
    id: 'form.system:name-english',
    defaultMessage: 'Heiti á ensku',
    description: 'Name in English',
  },
  checkboxNameLinkHelp: {
    id: 'form.system:checkbox-name-link-help',
    defaultMessage:
      'Þú getur sett hlekk í heiti hakboxsins. Skrifaðu texta hlekksins í hornklofa og vefslóðina í sviga strax á eftir.',
    description: 'Explains how to add a link to a checkbox name',
  },
  checkboxNameLinkExample: {
    id: 'form.system:checkbox-name-link-example',
    defaultMessage: 'Dæmi: [Lesa skilmála](https://island.is)',
    description: 'Example of link syntax in a checkbox name',
  },
  englishTranslation: {
    id: 'form.system:english-translation',
    defaultMessage: 'Ensk þýðing',
  },
  applicationName: {
    id: 'form.system:application-name',
    defaultMessage: 'Heiti umsóknar',
    description: 'Application name',
  },
  applicationNameEnglish: {
    id: 'form.system:application-name-english',
    defaultMessage: 'Heiti umsóknar á ensku',
    description: 'Application name in English',
  },
  description: {
    id: 'form.system:description',
    defaultMessage: 'Lýsing',
    description: 'Description',
  },
  descriptionEnglish: {
    id: 'form.system:description-english',
    defaultMessage: 'Lýsing á ensku',
    description: 'Description in English',
  },
  organizationName: {
    id: 'form.system:organization-name',
    defaultMessage: 'Raunheiti stofnunar',
    description: 'Organization name',
  },
  organizationNameEn: {
    id: 'form.system:organization-name-en',
    defaultMessage: 'Raunheiti stofnunar á ensku',
    description: 'Organization name in English',
  },
  organizationDisplayName: {
    id: 'form.system:organization-display-name',
    defaultMessage: 'Birt heiti stofnunar',
    description: 'Organization display name',
  },
  organizationDisplayNameEn: {
    id: 'form.system:organization-display-name-en',
    defaultMessage: 'Birt heiti stofnunar á ensku',
    description: 'Organization display name in English',
  },
  slug: {
    id: 'form.system:slug',
    defaultMessage: 'slug',
    description: 'slug',
  },
  lifetimeWhileInDraft: {
    id: 'form.system:lifetime-while-in-draft',
    defaultMessage: 'Líftími umsókna í drögum (allt að 60 dagar)',
    description: 'Application lifetime in drafts (max 60 days)',
  },
  lifetimeAfterSubmission: {
    id: 'form.system:lifetime-after-submission',
    defaultMessage: 'Líftími umsókna eftir skil (allt að 30 dagar)',
    description: 'Application lifetime after submission (max 30 days)',
  },
  deadline: {
    id: 'form.system:deadline',
    defaultMessage: 'Umsóknarfrestur',
    description: 'Application deadline',
  },
  settings: {
    id: 'form.system:settings',
    defaultMessage: 'Stillingar',
    description: 'Settings',
  },
  allowProgress: {
    id: 'form.system:allow-progress',
    defaultMessage:
      'Leyfa notanda að halda áfram í umsókninni með ógild/óútfyllt gildi',
    description:
      'Allow user to continue application with invalid/incomplete values',
  },
  summaryScreen: {
    id: 'form.system:summary-screen',
    defaultMessage: 'Birta yfirlit áður en umsókn er send inn',
    description: 'Display summary before submission',
  },
  enableApplicationPdfDownload: {
    id: 'form.system:enable-application-pdf-download',
    defaultMessage: 'Leyfa notanda að hlaða niður umsókn sem PDF',
    description: 'Allow the user to download the application as a PDF',
  },
  downloadApplicationPdf: {
    id: 'form.system:download-application-pdf',
    defaultMessage: 'Sækja PDF',
    description: 'Download PDF',
  },
  applicationPdfDownloadDescription: {
    id: 'form.system:application-pdf-download-description',
    defaultMessage:
      'Þú getur sótt umsóknina á PDF með því að smella á hnappinn',
    description: 'Application PDF download instructions',
  },
  applicationPdfDownloadError: {
    id: 'form.system:application-pdf-download-error',
    defaultMessage: 'Ekki tókst að sækja PDF. Vinsamlegast reyndu aftur.',
    description: 'Failed to download the application PDF. Please try again.',
  },
  payment: {
    id: 'form.system:payment',
    defaultMessage: 'Greiðsla',
    description: 'Payment',
  },
  certifications: {
    id: 'form.system:certifications',
    defaultMessage: 'Vottorð',
    description: 'Certifications',
  },
  lists: {
    id: 'form.system:lists',
    defaultMessage: 'Listar',
    description: 'Lists',
  },
  inputFields: {
    id: 'form.system:inputFields',
    defaultMessage: 'Innsláttarreitir',
    description: 'Input fields',
  },
  regulations: {
    id: 'form.system:regulations',
    defaultMessage: 'Reglugerðir',
    description: 'Regulations',
  },
  premisesTitle: {
    id: 'form.system:premises-title',
    defaultMessage:
      'Í þessu skrefi óskum við eftir samþykki fyrir því að upplýsingar um hlutaðeigandi aðila verði sóttar af Mínum síðum. Að auki er hægt að óska eftir heimild fyrir því að einhver af eftirfarandi vottorðum verði sótt í viðeigandi vefþjónustur',
    description:
      'In this step, we request consent to retrieve information about relevant parties from My Pages. Additionally, you can request permission to retrieve any of the following certificates from the relevant web services',
  },
  premises: {
    id: 'form.system:premises',
    defaultMessage: 'Forsendur',
    description: 'Premises',
  },
  estateGuardianshipCertificate: {
    id: 'form.system:estate-guardianship-certificate',
    defaultMessage: 'Búsforræðisvottorð',
    description: 'Estate guardianship certificate',
  },
  estateGuardianshipCertificateWithoutSeal: {
    id: 'form.system:estate-guardianship-certificate-without-seal',
    defaultMessage: 'Búsforræðisvottorð án stimpils',
    description: 'Estate guardianship certificate without seal',
  },
  certificateOfResidence: {
    id: 'form.system:certificate-of-residence',
    defaultMessage: 'Búsetuvottorð',
    description: 'Certificate of residence',
  },
  noDebtCertificate: {
    id: 'form.system:no-debt-certificate',
    defaultMessage: 'Skuldleysisvottorð',
    description: 'No debt certificate',
  },
  criminalRecord: {
    id: 'form.system:criminal-record',
    defaultMessage: 'Sakavottorð',
    description: 'Criminal record',
  },
  criminalRecordWithoutSeal: {
    id: 'form.system:criminal-record-without-seal',
    defaultMessage: 'Sakavottorð án stimpils',
    description: 'Criminal record without seal',
  },
  relevantParties: {
    id: 'form.system:relevant-parties',
    defaultMessage: 'Hlutaðeigandi aðilar',
    description: 'Relevant parties',
  },
  selectIndividuals: {
    id: 'form.system:select-individuals',
    defaultMessage: 'Veldu þá einstaklinga sem mega opna þessa umsókn',
    description: 'Select individuals who are allowed to open this application',
  },
  individual: {
    id: 'form.system:individual',
    defaultMessage: 'Einstaklingur (innskráður)',
    description: 'Individual (logged in)',
  },
  individualOnBehalfPerson: {
    id: 'form.system:individual-on-behalf-person',
    defaultMessage: 'Einstaklingur í umboði annars einstaklings',
    description: 'Individual on behalf of another individual',
  },
  individualOnBehalfLegalEntity: {
    id: 'form.system:individual-on-behalf-legal-entity',
    defaultMessage: 'Einstaklingur í umboði lögaðila',
    description: 'Individual on behalf of a legal entity',
  },
  legalGuardian: {
    id: 'form.system:legal-guardian',
    defaultMessage: 'Forsjáraðili',
    description: 'Legal guardian',
  },
  individualWithPowerOfAttorney: {
    id: 'form.system:individual-with-power-of-attorney',
    defaultMessage: 'Einstaklingur með prókúru',
    description: 'Individual with power of attorney',
  },
  defineRelevantParties: {
    id: 'form.system:define-relevant-parties',
    defaultMessage: 'Skilgreindu hlutaðeigandi aðila',
    description: 'Define relevant parties',
  },
  step: {
    id: 'form.system:step',
    defaultMessage: 'Skref',
    description: 'Step',
  },
  group: {
    id: 'form.system:group',
    defaultMessage: 'Hópur',
    description: 'Group',
  },
  input: {
    id: 'form.system:input',
    defaultMessage: 'Innsláttur',
    description: 'Input',
  },
  allowMultiple: {
    id: 'form.system:allow-multiple',
    defaultMessage: 'Er fjölval',
    description: 'Allow multiple selections',
  },
  saveAndContinue: {
    id: 'form.system:save-and-continue',
    defaultMessage: 'Halda áfram',
    description: 'Continue',
  },
  addSection: {
    id: 'form.system:add-section',
    defaultMessage: 'Bæta við kafla',
    description: 'Add section',
  },
  allowFileTypes: {
    id: 'form.system:allow-file-types',
    defaultMessage: 'Leyfa eftirfarandi skjalatýpur',
    description: 'Allow the following file types',
  },
  allowedFileTypes: {
    id: 'form.system:allowed-file-types',
    defaultMessage: 'Eftirfarandi skjalatýpur eru leyfðar',
    description: 'The following file types are allowed',
  },
  addProdUrl: {
    id: 'form.system:add-prod-url',
    defaultMessage: '+ Raunslóð',
    description: 'Add production URL',
  },
  addDevUrl: {
    id: 'form.system:add-dev-url',
    defaultMessage: '+ Prófunarslóð',
    description: 'Add development URL',
  },
  prodUrl: {
    id: 'form.system:prod-url',
    defaultMessage: 'Raunslóð',
    description: 'Production URL',
  },
  devUrl: {
    id: 'form.system:dev-url',
    defaultMessage: 'Prófunarslóð',
    description: 'Development URL',
  },
  // Input types
  bankAccount: {
    id: 'form.system:bank-account',
    defaultMessage: 'Bankareikningur',
    description: 'Bank account',
  },
  bank: {
    id: 'form.system:bank',
    defaultMessage: 'Banki',
    description: 'Bank',
  },
  ledger: {
    id: 'form.system:ledger',
    defaultMessage: 'Höfuðbók',
    description: 'Ledger',
  },
  accountNumber: {
    id: 'form.system:account-number',
    defaultMessage: 'Reikningsnúmer',
    description: 'Account number',
  },
  datePicker: {
    id: 'form.system:date-picker',
    defaultMessage: 'Dagsetningarval',
    description: 'Date picker',
  },
  propertyNumber: {
    id: 'form.system:property-number',
    defaultMessage: 'Fasteignanúmer',
    description: 'Property number',
  },
  dropdownList: {
    id: 'form.system:dropdown-list',
    defaultMessage: 'Fellilisti',
    description: 'Dropdown list',
  },
  listBuilder: {
    id: 'form.system:list-builder',
    defaultMessage: 'Listasmiður',
    description: 'List builder',
  },
  listBuilderSubtitle: {
    id: 'form.system:list-builder-subtitle',
    defaultMessage: 'Veldu lista til að skoða og breyta gildum.',
    description: 'List builder subtitle',
  },
  noListSelected: {
    id: 'form.system:no-list-selected',
    defaultMessage: 'Enginn listi',
    description: 'Empty-state heading when no list is selected',
  },
  noListSelectedDescription: {
    id: 'form.system:no-list-selected-description',
    defaultMessage: 'Veldu lista eða bættu við gildum',
    description: 'Empty-state helper text when no list is selected',
  },
  homestayNumber: {
    id: 'form.system:homestay-number',
    defaultMessage: 'Heimagistingarnúmer',
    description: 'Homestay number',
  },
  homestayOverview: {
    id: 'form.system:homestay-overview',
    defaultMessage: 'Heimagistingaryfirlit',
    description: 'Homestay overview',
  },
  timeInput: {
    id: 'form.system:time-input',
    defaultMessage: 'Klukkinnsláttur',
    description: 'Time input',
  },
  hourInput: {
    id: 'form.system:hour-input',
    defaultMessage: 'Klukkustund',
    description: 'Hour input',
  },
  minuteInput: {
    id: 'form.system:minute-input',
    defaultMessage: 'Mínúta',
    description: 'Minute input',
  },
  iskNumberBox: {
    id: 'form.system:currency-number',
    defaultMessage: 'Krónutölubox',
    description: 'Icelandic króna number box',
  },
  iskSumBox: {
    id: 'form.system:currency-sum',
    defaultMessage: 'Krónutölusamtala',
    description: 'Icelandic króna sum box',
  },
  textBox: {
    id: 'form.system:text-box',
    defaultMessage: 'Textainnsláttur',
    description: 'Text input',
  },
  message: {
    id: 'form.system:message',
    defaultMessage: 'Textalýsing',
    description: 'Text description',
  },
  submitUrls: {
    id: 'form.system:submitUrls',
    defaultMessage: 'Veldu slóð á vefþjónustu eða málakerfi',
    description: 'Choose a URL for a web service or case management system',
  },
  permissions: {
    id: 'form.system:permissions',
    defaultMessage: 'Heimildir',
    description: 'Permissions',
  },
  phoneNumber: {
    id: 'form.system:phone-number',
    defaultMessage: 'Símanúmer',
    description: 'Phone number',
  },
  // Labels and placeholders
  maxFileSize: {
    id: 'form.system:max-file-size',
    defaultMessage: 'Hámarksstærð skráa',
    description: 'Max file size',
  },
  selectMaxFileSize: {
    id: 'form.system:select-max-file-size',
    defaultMessage: 'Veldu hámarksstærð',
    description: 'Select max file size',
  },
  maxFileAmount: {
    id: 'form.system:max-file-amount',
    defaultMessage: 'Hámarksfjöldi skráa',
    description: 'Max file amount',
  },
  selectMaxFileAmount: {
    id: 'form.system:select-max-file-amount',
    defaultMessage: 'Veldu hámarksfjölda',
    description: 'Select max file amount',
  },
  previewAllowedFileTypes: {
    id: 'form.system:preview-allowed-file-types',
    defaultMessage: 'Eftirfarandi skjalatýpur eru leyfðar',
    description: 'Preview allowed file types',
  },
  fileUploadButton: {
    id: 'form.system:file-upload-button',
    defaultMessage: 'Veldu skjöl til að hlaða upp',
    description: 'File upload button',
  },
  customList: {
    id: 'form.system:custom-list',
    defaultMessage: 'Nýr fellilisti',
    description: 'Custom list',
  },
  predeterminedLists: {
    id: 'form.system:predetermined-lists',
    defaultMessage: 'Tilbúnir fellilistar',
    description: 'Predetermined lists',
  },
  clearDropdownPopulationConfirm: {
    id: 'form.system:clear-dropdown-population-confirm',
    defaultMessage:
      'Ef þú velur tilbúinn fellilista verða allar Populate-stillingar reitsins hreinsaðar. Ertu viss um að þú viljir halda áfram?',
    description:
      'Selecting a predefined dropdown list clears all Populate settings for this field. Are you sure you want to continue?',
  },
  max30Days: {
    id: 'form.system:max-30-days',
    defaultMessage: 'Hámark 30 dagar',
    description: 'Max 30 days',
  },
  max60Days: {
    id: 'form.system:max-60-days',
    defaultMessage: 'Hámark 60 dagar',
    description: 'Max 60 days',
  },
  chooseDate: {
    id: 'form.system:choose-date',
    defaultMessage: 'Veldu dagsetningu',
    description: 'Choose date',
  },
  chooseListType: {
    id: 'form.system:choose-list-type',
    defaultMessage: 'Veldu lista',
    description: 'Choose list',
  },
  listFromUrlDeprecationWarning: {
    id: 'form.system:list-from-url-deprecation-warning',
    defaultMessage:
      'Valkosturinn „Listi frá slóð“ verður tekinn úr notkun. Notaðu „Sækja gögn þegar skjár opnast (POPULATE)“ í staðinn.',
    description:
      'The “List from URL” option will be deprecated. Use the Populate feature instead.',
  },
  overwriteListConfirm: {
    id: 'form.system:overwrite-list-confirm',
    defaultMessage:
      'Núverandi listi verður yfirskrifaður. Ertu viss um að þú viljir halda áfram?',
    description:
      'The existing list will be overwritten. Are you sure you want to continue?',
  },
  addLink: {
    id: 'form.system:add-link',
    defaultMessage: 'Bæta við hlekk',
    description: 'Add link',
  },
  buttonText: {
    id: 'form.system:button-text',
    defaultMessage: 'Hnappatexti',
    description: 'Button text',
  },
  buttonTextEnglish: {
    id: 'form.system:button-text-english',
    defaultMessage: 'Hnappatexti á ensku',
    description: 'Button text in English',
  },
  url: {
    id: 'form.system:url',
    defaultMessage: 'Vefslóð',
    description: 'URL',
  },
  largeTextArea: {
    id: 'form.system:large-text-area',
    defaultMessage: 'Stórt textasvæði',
    description: 'Large text area',
  },
  connect: {
    id: 'form.system:connect',
    defaultMessage: 'Tengja',
    description: 'Connect',
  },
  connectRequestInputs: {
    id: 'form.system:connect-request-inputs',
    defaultMessage: 'Velja reiti af fyrri skjám til að senda svör með beiðni',
    description:
      'Select fields from earlier screens whose answers are included in population or validation requests',
  },
  hasConnections: {
    id: 'form.system:has-connections',
    defaultMessage: 'Hefur tengingar',
    description: 'Has connections',
  },
  selected: {
    id: 'form.system:selected',
    defaultMessage: 'Sjálfvalið',
    description: 'Selected',
  },
  info: {
    id: 'form.system:info',
    defaultMessage: 'Upplýsingabóla',
    description: 'Information bubble',
  },
  infoEnglish: {
    id: 'form.system:info-english',
    defaultMessage: 'Upplýsingabóla á ensku',
    description: 'Information bubble in English',
  },
  addListItem: {
    id: 'form.system:add-list-item',
    defaultMessage: '+ Bæta við gildi',
    description: 'Add list item',
  },
  add: {
    id: 'form.system:add',
    defaultMessage: 'Bæta við',
    description: 'Add',
  },
  finish: {
    id: 'form.system:finish',
    defaultMessage: 'Ljúka',
    description: 'Finish',
  },
  type: {
    id: 'form.system:type',
    defaultMessage: 'Tegund',
    description: 'Type',
  },
  chooseType: {
    id: 'form.system:choose-type',
    defaultMessage: 'Veldu tegund',
    description: 'Choose type',
  },
  required: {
    id: 'form.system:required',
    defaultMessage: 'Krafist',
    description: 'Required',
  },
  listFetchFailed: {
    id: 'form.system:list-fetch-failed',
    defaultMessage: 'Ekki tókst að hlaða lista',
    description: 'Failed to load list',
  },
  select: {
    id: 'form.system:select',
    defaultMessage: 'Veldu',
    description: 'Select an option',
  },
  email: {
    id: 'form.system:email',
    defaultMessage: 'Netfang',
    description: 'Email',
  },
  namePerson: {
    id: 'form.system:name-person',
    defaultMessage: 'Nafn',
    description: 'Name',
  },
  suggestions: {
    id: 'form.system:suggestions',
    defaultMessage: 'Tillögur',
    description: 'Suggestions',
  },
  preview: {
    id: 'form.system:preview',
    defaultMessage: 'Skoða skjá',
    description: 'Preview',
  },
  mobilePreview: {
    id: 'form.system:mobile-preview',
    defaultMessage: 'Farsímasýn',
    description: 'Toggle the form preview between desktop and mobile viewports',
  },
  lastModified: {
    id: 'form.system:last-modified',
    defaultMessage: 'Síðast breytt',
    description: 'Last modified',
  },
  translations: {
    id: 'form.system:translations',
    defaultMessage: 'Þýðingar',
    description: 'Translations',
  },
  translated: {
    id: 'form.system:translated',
    defaultMessage: 'Þýdd',
    description: 'Translated',
  },
  notTranslated: {
    id: 'form.system:not-translated',
    defaultMessage: 'Óþýdd',
    description: 'Not translated',
  },
  number: {
    id: 'form.system:number',
    defaultMessage: 'Númer',
    description: 'Number',
  },
  actions: {
    id: 'form.system:actions',
    defaultMessage: 'Aðgerðir',
    description: 'Actions',
  },
  edit: {
    id: 'form.system:edit',
    defaultMessage: 'Breyta',
    description: 'Edit',
  },
  copy: {
    id: 'form.system:copy',
    defaultMessage: 'Afrita',
    description: 'Copy',
  },
  copyToDifferentOrganization: {
    id: 'form.system:copy-to-different-organization',
    defaultMessage: 'Afrita á aðra stofnun',
    description: 'Copy to different organization',
  },
  copyToDifferentOrganizationSuccess: {
    id: 'form.system:copy-to-different-organization-success',
    defaultMessage: 'Formið hefur verið afritað á {organization}',
    description: 'Form copied to organization success message',
  },
  publish: {
    id: 'form.system:publish',
    defaultMessage: 'Gefa út',
    description: 'Publish',
  },
  unpublish: {
    id: 'form.system:unpublish',
    defaultMessage: 'Taka úr útgáfu',
    description: 'Unpublish',
  },
  tryOut: {
    id: 'form.system:try-out',
    defaultMessage: 'Prófa',
    description: 'Try out',
  },
  getUrl: {
    id: 'form.system:get-url',
    defaultMessage: 'Sækja slóð',
    description: 'Get URL',
  },
  getJson: {
    id: 'form.system:get-json',
    defaultMessage: 'Niðurhala JSON',
    description: 'Download JSON',
  },
  address: {
    id: 'form.system:address',
    defaultMessage: 'Heimilisfang',
    description: 'Address',
  },
  city: {
    id: 'form.system:city',
    defaultMessage: 'Staður',
    description: 'City',
  },
  properties: {
    id: 'form.system:properties',
    defaultMessage: 'Eignir',
    description: 'Properties',
  },
  chooseProperty: {
    id: 'form.system:choose-property',
    defaultMessage: 'Veldu eign',
    description: 'Choose property',
  },
  enterPropertyNumber: {
    id: 'form.system:enter-property-number',
    defaultMessage: 'Sláðu inn fasteignanúmer',
    description: 'Enter property number',
  },
  propertyChoice: {
    id: 'form.system:property-choice',
    defaultMessage: 'Velja fasteign',
    description: 'Choose property',
  },
  propertyNumberInput: {
    id: 'form.system:property-number-input',
    defaultMessage: 'Skrá fasteignanúmer',
    description: 'Enter property number',
  },
  addScreenHover: {
    id: 'form.system:add-screen-hover',
    defaultMessage: 'Bæta við skjá',
    description: 'Add screen',
  },
  addFieldHover: {
    id: 'form.system:add-field-hover',
    defaultMessage: 'Bæta við innslætti',
    description: 'Add field',
  },
  areYouSure: {
    id: 'form.system:are-you-sure',
    defaultMessage: 'Ertu viss?',
    description: 'Are you sure?',
  },
  completelySure: {
    id: 'form.system:completely-sure',
    defaultMessage: 'Alveg viss?',
    description: 'Completely sure?',
  },
  confirm: {
    id: 'form.system:confirm',
    defaultMessage: 'Staðfesta',
    description: 'Confirm',
  },
  cancel: {
    id: 'form.system:cancel',
    defaultMessage: 'Hætta við',
    description: 'Cancel',
  },
  delete: {
    id: 'form.system:delete',
    defaultMessage: 'Eyða',
    description: 'Delete',
  },
  homestayOverviewRadio: {
    id: 'form.system:homestay-overview-radio',
    defaultMessage:
      'Var eignin eitthvað í útleigu á almanaksárinu sem er valið?',
    description:
      'Was the property rented out during the selected calendar year?',
  },
  yes: {
    id: 'form.system:yes',
    defaultMessage: 'Já',
    description: 'Yes',
  },
  no: {
    id: 'form.system:no',
    defaultMessage: 'Nei',
    description: 'No',
  },
  amountIn: {
    id: 'form.system:amount-in',
    defaultMessage: 'Upphæð í',
    description: 'Amount in',
  },
  totalDays: {
    id: 'form.system:total-days',
    defaultMessage: 'Heildarfjöldi daga',
    description: 'Total days',
  },
  totalAmount: {
    id: 'form.system:total-amount',
    defaultMessage: 'Heildarupphæð',
    description: 'Total amount',
  },
  submitted: {
    id: 'form.system:submitted',
    defaultMessage: 'Innsend',
    description: 'Submitted',
  },
  // Error messages
  invalidEmail: {
    id: 'form.system:invalid-email',
    defaultMessage: 'Ógilt netfang',
    description: 'Invalid email',
  },
  maxFileError: {
    id: 'form.system:max-file-error',
    defaultMessage: 'Hámarksfjöldi skráa er',
    description: 'Maximum file limit is',
  },
  nationalId: {
    id: 'form.system:national-id',
    defaultMessage: 'Kennitala',
    description: 'National ID',
  },
  maritalStatus: {
    id: 'form.system:marital-status',
    defaultMessage: 'Hjúskaparstaða',
    description: 'Marital status',
  },
  basicErrorMessage: {
    id: 'form.system:basic-error-message',
    defaultMessage: 'Villa kom upp',
    description: 'Basic error message',
  },
  maxBankNumbers: {
    id: 'form.system:max-bank-numbers',
    defaultMessage: 'Hámark 4 tölustafir leyfðir',
    description: 'Maximum 4 digits allowed',
    value: 4,
  },
  maxLedgerNumbers: {
    id: 'form.system:max-ledger-numbers',
    defaultMessage: 'Hámark 2 tölustafir leyfðir',
    description: 'Maximum 2 digits allowed',
    value: 2,
  },
  maxAccountNumbers: {
    id: 'form.system:max-account-numbers',
    defaultMessage: 'Hámark 6 tölustafir leyfðir',
    description: 'Maximum 6 digits allowed',
    value: 6,
  },
  onlyNumbers: {
    id: 'form.system:only-numbers',
    defaultMessage: 'Reitur má aðeins innihalda tölustafi',
    description: 'Field must only contain numbers',
  },
  InvalidNationalId: {
    id: 'form.system:invalid-national-id',
    defaultMessage: 'Ógild kennitala',
    description: 'Invalid national ID',
  },
  nationalIdLookupFailed: {
    id: 'form.system:national-id-lookup-failed',
    defaultMessage:
      'Leitin skilaði ekki niðurstöðu. Kennitala fannst ekki eða þjónusta ekki tiltæk.',
    description:
      'The search yielded no results. The ID number was not found, or the service is unavailable.',
  },
  invalidPhoneNumber: {
    id: 'form.system:invalid-phone-number',
    defaultMessage: 'Ógilt símanúmer',
    description: 'Invalid phone number',
  },
  invalidPropertyNumber: {
    id: 'form.system:invalid-property-number',
    defaultMessage: 'Ógilt fasteignanúmer',
    description: 'Invalid property number',
  },
  propertySearchFailed: {
    id: 'form.system:property-search-failed',
    defaultMessage: 'Leit að fasteign skilaði ekki niðurstöðu',
    description: 'Property search did not return a successful response',
  },
  pickHour: {
    id: 'form.system:pick-hour',
    defaultMessage: 'Veldu klukkustund',
    description: 'Pick hour',
  },
  pickMinute: {
    id: 'form.system:pick-minute',
    defaultMessage: 'Veldu mínútu',
    description: 'Pick minute',
  },
  reviewApplication: {
    id: 'form.system:review-application',
    defaultMessage: 'Vinsamlega farðu vel yfir áður en þú sendir inn umsókn.',
    description: 'Please review before submitting the application.',
  },
  reviewApplication2: {
    id: 'form.system:review-application-2',
    defaultMessage: 'Vinsamlega farðu vel yfir áður en þú sendir inn.',
    description: 'Please review before submitting.',
  },
  externalDataTitle: {
    id: 'form.system:external-data-title',
    defaultMessage: 'Eftirfarandi upplýsingar verða sóttar rafrænt',
    description: 'The following information will be retrieved electronically',
  },
  externalDataHeader: {
    id: 'form.system:external-data-header',
    defaultMessage: 'Gagnaöflun',
    description: 'Data collection',
  },
  externalDataConfirmation: {
    id: 'form.system:externalData.confirm',
    defaultMessage: 'Staðfesta',
    description: 'Confirm',
  },
  externalDataAgreement: {
    id: 'form.system:externalData.agreement',
    defaultMessage: 'Ég skil að ofangreindra upplýsinga verði aflað',
    description:
      'I understand that the above-mentioned information will be collected',
  },
  icelandicRegistryTitle: {
    id: 'form.system:icelandic-registry-title',
    defaultMessage: 'Upplýsingar frá Þjóðskrá',
    description: 'Information from Registers Iceland',
  },
  icelandicRegistryDescription: {
    id: 'form.system:icelandic-registry-description',
    defaultMessage: 'Upplýsingar um nafn, kennitölu og lögheimili',
    description: 'Information regarding name, National ID, and legal domicile',
  },
  myPagesTitle: {
    id: 'form.system:my-pages-title',
    defaultMessage: 'Upplýsingar frá Ísland.is',
    description: 'Information from Ísland.is',
  },
  myPagesDescription: {
    id: 'form.system:my-pages-description',
    defaultMessage: 'Upplýsingar um símanúmer og netfang',
    description: 'Information on phone number and email address',
  },
  continue: {
    id: 'form.system:continue',
    defaultMessage: 'Halda áfram',
    description: 'Continue',
  },
  postalCode: {
    id: 'form.system:postal-code',
    defaultMessage: 'Póstnúmer',
    description: 'Postal code',
  },
  fullName: {
    id: 'form.system:full-name',
    defaultMessage: 'Fullt nafn',
    description: 'Full name',
  },
  openApplication: {
    id: 'form.system:open-application',
    defaultMessage: 'Opna umsókn',
    description: 'Open application',
  },
  yourProperties: {
    id: 'form.system:your-properties',
    defaultMessage: 'Þínar eignir',
    description: 'Your properties',
  },
  uploadBoxTitle: {
    id: 'form.system:upload-box-title',
    defaultMessage: 'Dragðu skjöl hingað til að hlaða upp',
    description: 'Drag files here to upload',
  },
  uploadBoxButtonLabel: {
    id: 'form.system:upload-box-button-label',
    defaultMessage: 'Velja skjöl til að hlaða upp',
    description: 'Choose files to upload',
  },
  uploadBoxDescription: {
    id: 'form.system:upload-box-description',
    defaultMessage: 'Tekið er við skjölum með endingu: {fileEndings}',
    description: 'The following file types are accepted: {fileEndings}',
  },
  tagsDraft: {
    id: 'form.system:tags.draft',
    defaultMessage: 'Umsókn í vinnslu hjá þér',
    description: 'Draft status for an application',
  },
  submitApplication: {
    id: 'form.system:submit-application',
    defaultMessage: 'Senda inn umsókn',
    description: 'Submit application',
  },
  submitApplication2: {
    id: 'form.system:submit-application-2',
    defaultMessage: 'Senda inn',
    description: 'Submit',
  },
  openMyPages: {
    id: 'form.system:open-my-pages',
    defaultMessage: 'Opna mínar síður',
    description: 'Open my pages',
  },
  completedErrorTitle: {
    id: 'form.system:submit-application-error-title',
    defaultMessage: 'Ekki tókst að senda umsókn.',
    description: 'The application could not be submitted.',
  },
  completedErrorDescription: {
    id: 'form.system:submit-application-error-description',
    defaultMessage: 'Villa hefur komið upp í samskiptum við Zendesk.',
    description: 'An error has occurred in communication with Zendesk.',
  },
  completedSuccessTitle: {
    id: 'form.system:submit-application-success-title',
    defaultMessage: 'Umsókn þín er móttekin',
    description: 'Your application has been received.',
  },
  completedSuccessDescription: {
    id: 'form.system:submit-application-success-description',
    defaultMessage: 'Umsókn þín hefur verið móttekin og er í vinnslu.',
    description: 'Your application has been received and is being processed.',
  },
  LoremIpsum: {
    id: 'form.system:lorem-ipsum',
    defaultMessage:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
    description:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  },
  completedListHeader: {
    id: 'form.system:completed-list-header',
    defaultMessage: 'Hvað gerist næst?',
    description: 'What happens next?',
  },
  completedHeader: {
    id: 'form.system:completed-header',
    defaultMessage: 'Umsókn móttekin',
    description: 'Application received',
  },
  completedText: {
    id: 'form.system:completed-text-1',
    defaultMessage: 'Umsókn þín hefur verið móttekin og verður skoðuð.',
    description: 'Your application has been received and will be reviewed.',
  },
  completedBullet1: {
    id: 'form.system:completed-bullet-1',
    defaultMessage:
      'Við munum nú fara yfir verkefnið og við sendum á þig svör innan tíðar',
    description:
      'We will now review the project and will send you a response shortly.',
  },
  completedBullet2: {
    id: 'form.system:completed-bullet-2',
    defaultMessage: 'Við verðum í sambandi ef okkur vantar frekari upplýsingar',
    description: 'We will get in touch if we need further information.',
  },
  completedBullet3: {
    id: 'form.system:completed-bullet-3',
    defaultMessage:
      'Ef þú þarft frekari upplýsingar þá getur þú sent okkur tölvupóst á netfangið ',
    description: 'If you need further information, you can email us at ',
  },
  completedTitleLabel: {
    id: 'form.system:completed-title-label',
    defaultMessage: 'Yfirskrift staðfestingarsíðu',
    description: 'Completed page title',
  },
  completedTitleLabelEnglish: {
    id: 'form.system:completed-title-label-english',
    defaultMessage: 'Yfirskrift staðfestingarsíðu á ensku',
    description: 'Completed page title in English',
  },
  confirmationHeaderLabel: {
    id: 'form.system:confirmation-header-label',
    defaultMessage: 'Yfirskrift fyrir græna kassann',
    description: 'Confirmation header',
  },
  confirmationHeaderLabelEnglish: {
    id: 'form.system:confirmation-header-label-english',
    defaultMessage: 'Yfirskrift fyrir græna kassann á ensku',
    description: 'Confirmation header in English',
  },
  confirmationTextLabel: {
    id: 'form.system:confirmation-text-label',
    defaultMessage: 'Texti fyrir græna kassann',
    description: 'Confirmation text',
  },
  confirmationTextLabelEnglish: {
    id: 'form.system:confirmation-text-label-english',
    defaultMessage: 'Texti fyrir græna kassann á ensku',
    description: 'Confirmation text in English',
  },
  icelandic: {
    id: 'form.system:icelandic',
    defaultMessage: 'Íslenska',
    description: 'Icelandic',
  },
  english: {
    id: 'form.system:english',
    defaultMessage: 'Enska',
    description: 'English',
  },
  deleteFormWarning: {
    id: 'form.system:delete-form-warning',
    defaultMessage: 'Ertu viss að þú vilt eyða forminu: {formName}',
    description: 'Are you sure you want to delete the form: {formName}',
  },
  unpublishFormWarning: {
    id: 'form.system:unpublish-form-warning',
    defaultMessage:
      'Ertu viss um að þú viljir taka úr útgáfu formið: {formName}',
    description: 'Are you sure you want to unpublish the form: {formName}',
  },
  unpublishFormWithRevisionWarning: {
    id: 'form.system:unpublish-form-with-revision-warning',
    defaultMessage:
      'Ertu viss um að þú viljir taka úr útgáfu formið: {formName}? Öllum tengdum eyðublöðum í stöðunni „Útgefið í breytingu“, ef einhver eru, verður einnig eytt.',
    description:
      'Are you sure you want to unpublish the form: {formName}? Any derived forms in the Published being changed state will also be deleted.',
  },
  publishedFormRevisionCreatedWarning: {
    id: 'form.system:published-form-revision-created-warning',
    defaultMessage:
      'Eyðublað í stöðunni „Útgefið í breytingu“ hefur verið búið til. Ef upprunalega eyðublaðið er tekið úr útgáfu verður nýja eyðublaðinu eytt.',
    description:
      'A form in the Published being changed state has been created. If the original form is unpublished, the new form will be deleted.',
  },
  previewField: {
    id: 'form.system:preview-field',
    defaultMessage: 'Sýnishorn',
    description: 'Preview',
  },
  largeCheckbox: {
    id: 'form.system:large-checkbox',
    defaultMessage: 'Stórt hakbox',
    description: 'Large checkbox',
  },
  singleCheckbox: {
    id: 'form.system:single-checkbox',
    defaultMessage: 'Eitt hakbox',
    description: 'Single checkbox',
  },
  checkboxGroup: {
    id: 'form.system:checkbox-group',
    defaultMessage: 'Listi af hakboxum',
    description: 'Checkbox group',
  },
  checkboxListRequired: {
    id: 'form.system:checkbox-list-required',
    defaultMessage:
      'Krafist (Velja þarf að minnsta kosti eitt hakbox ef ekki er krafist tiltekinna valkosta)',
    description:
      'Field-level requirement when no individual checkbox is required',
  },
  checkboxRequiredOptions: {
    id: 'form.system:checkbox-required-options',
    defaultMessage: 'Velja þarf öll hakbox sem eru merkt með stjörnu',
    description: 'All checkboxes marked with an asterisk must be selected',
  },
  checkboxRequireAtLeastOne: {
    id: 'form.system:checkbox-require-at-least-one',
    defaultMessage: 'Að minnsta kosti eitt hakbox þarf að vera valið',
    description: 'At least one checkbox must be checked',
  },
  clearCheckboxGroupConfirm: {
    id: 'form.system:clear-checkbox-group-confirm',
    defaultMessage:
      'Ef þú velur eitt hakbox verða allir listaliðir fjarlægðir og allar tengingar þar sem þeir eru foreldrar hreinsaðar. Ertu viss um að þú viljir halda áfram?',
    description:
      'Switching to a single checkbox removes all list items and all dependencies where those items are parents. Are you sure you want to continue?',
  },
  clearCheckboxDependenciesConfirm: {
    id: 'form.system:clear-checkbox-dependencies-confirm',
    defaultMessage:
      'Ef þú velur lista af hakboxum verða allar tengingar þar sem reiturinn er foreldri hreinsaðar. Ertu viss um að þú viljir halda áfram?',
    description:
      'Switching to a checkbox group removes all dependencies where this field is the parent. Are you sure you want to continue?',
  },
  checkboxGroupPopulation: {
    id: 'form.system:checkbox-group-population',
    defaultMessage: 'Slökktu á Populate til að nota lista af hakboxum.',
    description: 'Turn off Populate to use a checkbox group.',
  },
  clearPopulationDependenciesConfirm: {
    id: 'form.system:clear-population-dependencies-confirm',
    defaultMessage:
      'Ef þú virkjar Populate verða allar tengingar þar sem reiturinn er foreldri hreinsaðar. Ertu viss um að þú viljir halda áfram?',
    description:
      'Enabling Populate removes all dependencies where this field is the parent. Are you sure you want to continue?',
  },
  clearCheckboxListPopulationConfirm: {
    id: 'form.system:clear-checkbox-list-population-confirm',
    defaultMessage:
      'Ef þú virkjar Populate verða allir listaliðir fjarlægðir og allar tengingar þar sem reiturinn eða listaliðirnir eru foreldrar hreinsaðar. Ertu viss um að þú viljir halda áfram?',
    description:
      'Enabling Populate removes all checkbox list items and dependencies where the field or its items are parents. Are you sure you want to continue?',
  },
  hasSublabel: {
    id: 'form.system:has-sublabel',
    defaultMessage: 'Hefur undirtexta',
    description: 'Has sublabel',
  },
  uploadFailed: {
    id: 'form.system:upload-failed',
    defaultMessage: 'Ekki tókst að hlaða skránni upp, reyndu aftur',
    description: 'The file upload failed, please try again',
  },
  switchLoginToCreateApplication: {
    id: 'form.system:switch-login-to-create-application',
    defaultMessage: 'Skipta þarf um notanda.',
    description: 'You must change your login.',
  },
  applicationDoesNotPermitLogin: {
    id: 'form.system:application-does-not-permit-login',
    defaultMessage: 'Þessi umsókn styður ekki þessa tegund innskráningar.',
    description: 'This application does not support this type of login.',
  },
  delegationRequired: {
    id: 'form.system:delegation-required',
    defaultMessage: 'Rangt umboð',
    description: 'Wrong delegation',
  },
  applicationRequiresDelegation: {
    id: 'form.system:application-requires-delegation',
    defaultMessage: 'Þú hefur ekki rétt umboð til að opna þessa umsóknartegund',
    description:
      'You do not have the correct delegation to open this application type',
  },
  applicationInaccessibleHeader: {
    id: 'form.system:application-inaccessible-header',
    defaultMessage: 'Umsóknartegundin er ekki aðgengileg',
    description: 'The application type is not accessible',
  },
  applicationInaccessibleDescription: {
    id: 'form.system:application-inaccessible-description',
    defaultMessage: 'Þessi umsóknartegund hefur verið tekin úr notkun.',
    description: 'This application type has been deprecated.',
  },
  errorFetchingApplication: {
    id: 'form.system:error-fetching-application',
    defaultMessage: 'Villa kom upp við að sækja umsóknina.',
    description: 'An error occurred while fetching the application.',
  },
  createApplication: {
    id: 'form.system:create-application',
    defaultMessage: 'Stofna nýja umsókn',
    description: 'Create new application',
  },
  maxTextLength: {
    id: 'form.system:max-text-length',
    defaultMessage: 'Hámarksfjöldi stafa',
    description: 'Maximum text length',
  },
  informationText: {
    id: 'form.system:information-text',
    defaultMessage: 'Upplýsingatexti',
    description: 'Information displayed above a field, or the message body',
  },
  informationTextEnglish: {
    id: 'form.system:information-text-english',
    defaultMessage: 'Upplýsingatexti á ensku',
    description: 'Information text in English',
  },
  tooltip: {
    id: 'form.system:tooltip',
    defaultMessage: 'Hjálpartexti',
    description: 'Field tooltip text',
  },
  tooltipEnglish: {
    id: 'form.system:tooltip-english',
    defaultMessage: 'Hjálpartexti á ensku',
    description: 'Field tooltip text in English',
  },
  subLabel: {
    id: 'form.system:sub-label',
    defaultMessage: 'Undirtexti',
    description: 'Checkbox or radio option sublabel',
  },
  subLabelEnglish: {
    id: 'form.system:sub-label-english',
    defaultMessage: 'Undirtexti á ensku',
    description: 'Checkbox or radio option sublabel in English',
  },
  inProgress: {
    id: 'form.system:in-progress',
    defaultMessage: 'Í vinnslu',
    description: 'In progress',
  },
  publishedInProgress: {
    id: 'form.system:published-in-progress',
    defaultMessage: 'Útgefið í vinnslu',
    description: 'Published in progress',
  },
  published: {
    id: 'form.system:published',
    defaultMessage: 'Útgefið',
    description: 'Published',
  },
  slugNotFound: {
    id: 'form.system:slug-not-found',
    defaultMessage: 'Tegund umsóknar fannst ekki',
    description: 'Application type not found',
  },
  checkUrlPlease: {
    id: 'form.system:check-url-please',
    defaultMessage: 'Vinsamlegast athugaðu hvort slóðin sé rétt.',
    description: 'Please check the URL.',
  },
  urlFormatInstruction: {
    id: 'form.system:url-format-instruction',
    defaultMessage: 'Slóðin þarf að vera X‑Road slóð sem byrjar á',
    description: 'The URL must be an X-Road URL starting with',
  },
  urlReuseEncouragement: {
    id: 'form.system:url-reuse-encouragement',
    defaultMessage:
      'Vinsamlega reynið að halda fjölda slóða í lágmarki og nýta þær sem fyrir eru eftir því sem unnt er.',
    description:
      'Please try to keep the number of URLs to a minimum and reuse existing ones as much as possible.',
  },
  addFormUrl: {
    id: 'form.system:add-form-url',
    defaultMessage: '+ Bæta við nýrri slóð fyrir þetta form',
    description: '+ Add new URL for this form',
  },
  newFormUrlButton: {
    id: 'form.system:new-form-url-button',
    defaultMessage: 'Ný slóð fyrir innsendingar',
    description: 'New submission URL',
  },
  notifications: {
    id: 'form.system:notifications',
    defaultMessage: 'Tilkynningar',
    description: 'Notifications',
  },
  draftProgressMeter: {
    id: 'form.system:draft-progress-meter',
    defaultMessage:
      'Þú hefur klárað {draftFinishedSteps} af {draftTotalSteps} skrefum',
    description:
      'You have completed {draftFinishedSteps} of {draftTotalSteps} steps',
  },
  zendeskPrivate: {
    id: 'form.system:zendesk-private',
    defaultMessage:
      'Merkja umsóknirnar sem internal/private í Zendesk. Þá fer innihald umsókna ekki með í samskiptum við umsækjanda frá Zendesk.',
    description:
      'Mark applications as internal/private in Zendesk. This way, the content of the applications will not be included in communication with the applicant from Zendesk.',
  },
  switchToExternalServiceTitle: {
    id: 'form.system:switch-to-external-service-title',
    defaultMessage: 'Velja vefþjónustu?',
    description: 'External submission service confirmation title',
  },
  switchToExternalServiceMessage: {
    id: 'form.system:switch-to-external-service-message',
    defaultMessage:
      'Ef þú velur vefþjónustu eyðast allar tengingar við sérsniðna Zendesk reiti í forminu. Ekki er hægt að endurheimta þær með því að skipta til baka. Viltu halda áfram?',
    description: 'Warning before removing Zendesk custom field mappings',
  },
  switchToExternalServiceError: {
    id: 'form.system:switch-to-external-service-error',
    defaultMessage: 'Ekki tókst að velja vefþjónustu. Reyndu aftur.',
    description: 'Error when selecting an external submission service',
  },
  switchToZendeskTitle: {
    id: 'form.system:switch-to-zendesk-title',
    defaultMessage: 'Skipta yfir í Zendesk?',
    description: 'Switch to Zendesk confirmation title',
  },
  switchToZendeskMessage: {
    id: 'form.system:switch-to-zendesk-message',
    defaultMessage:
      'Ef skipt er yfir í Zendesk tapast allar tengingar fyrir Populate og Validate í forminu. Ekki er hægt að endurheimta þær með því að skipta til baka. Viltu halda áfram?',
    description:
      'Warn that switching to Zendesk permanently removes all Populate and Validate connections',
  },
  switchToZendeskError: {
    id: 'form.system:switch-to-zendesk-error',
    defaultMessage: 'Ekki tókst að skipta yfir í Zendesk. Reyndu aftur.',
    description: 'Error when switching the submission service to Zendesk fails',
  },
  screenValidate: {
    id: 'form.system:screen-validate',
    defaultMessage: 'Senda skjá/umsókn til yfirferðar (e. validation)',
    description: 'Send the screen for validation',
  },
  completedMessage: {
    id: 'form.system:completed-message',
    defaultMessage: 'Lokasíða',
    description: 'Completed page',
  },
  isPartOfMulti: {
    id: 'form.system:is-part-of-multi',
    defaultMessage: 'Hluti af fjölmengi',
    description: 'Part of multiset',
  },
  multiMax: {
    id: 'form.system:multi-max',
    defaultMessage: 'Hámarksfjöldi lína í fjölmengi',
    description: 'Maximum number of lines in multiset',
  },
  addMulti: {
    id: 'form.system:add-multi',
    defaultMessage: 'Bæta við línu',
    description: 'Add line',
  },
  removeMulti: {
    id: 'form.system:remove-multi',
    defaultMessage: 'Fjarlægja',
    description: 'Remove',
  },
  testApplicationBanner: {
    id: 'form.system:test-application-banner',
    defaultMessage:
      'Þetta form er í þróun og hefur ekki verið útgefið. Innsending mun ekki skila sér til afgreiðslu.',
    description:
      'This form is in development and has not been published. Submissions will not be processed.',
  },
  previewApplicationBanner: {
    id: 'form.system:preview-application-banner',
    defaultMessage: 'Þetta er forskoðun. Engin tenging er við vefþjónustur.',
    description: 'This is a preview. We do not connect to any web services.',
  },
  applicationLifetime: {
    id: 'form.system:application-lifetime',
    defaultMessage: 'Líftími umsókna',
    description: 'Application lifetime',
  },
  maxSizeInMb: {
    id: 'form.system:max-size-in-mb',
    defaultMessage:
      'Ein eða fleiri skrár eru of stórar. Hámarksstærð er {maxSizeInMb} MB.',
    description:
      'One or more files are too large. Max size is {maxSizeInMb} MB.',
  },
  minAmount: {
    id: 'form.system:min-amount',
    defaultMessage: 'Magn má ekki vera lægra en {minAmount}',
    description: 'Minimum amount must not be lower than {minAmount}',
  },
  maxAmount: {
    id: 'form.system:max-amount',
    defaultMessage: 'Magn má ekki vera hærra en {maxAmount}',
    description: 'Maximum amount must not be higher than {maxAmount}',
  },
  minValue: {
    id: 'form.system:min-value',
    defaultMessage: 'Gildi má ekki vera lægra en {minValue}',
    description: 'Minimum value must not be lower than {minValue}',
  },
  maxValue: {
    id: 'form.system:max-value',
    defaultMessage: 'Gildi má ekki vera hærra en {maxValue}',
    description: 'Maximum value must not be higher than {maxValue}',
  },
  total: {
    id: 'form.system:total',
    defaultMessage: 'Samtals',
    description: 'Total',
  },
  toPay: {
    id: 'form.system:to-pay',
    defaultMessage: 'Til greiðslu',
    description: 'To pay',
  },
  price: {
    id: 'form.system:price',
    defaultMessage: 'Verð',
    description: 'Price',
  },
  quantity: {
    id: 'form.system:quantity',
    defaultMessage: 'Fjöldi',
    description: 'Quantity',
  },
  pay: {
    id: 'form.system:pay',
    defaultMessage: 'Greiða',
    description: 'Pay',
  },
  translationNeededError: {
    id: 'form.system:translation-needed-error',
    defaultMessage:
      'Ekki er hægt að gefa út formið. Allir reitir með íslensku þurfa enska þýðingu.',
    description:
      'The form cannot be published. All name fields with Icelandic text require an English translation.',
  },
  zendeskSettingsNeededError: {
    id: 'form.system:zendesk-settings-needed-error',
    defaultMessage:
      'Ekki er hægt að gefa út formið. Zendesk brand ID og Zendesk instance þurfa að vera skilgreind.',
    description:
      'The form cannot be published. Zendesk brand ID and Zendesk instance must be configured.',
  },
  unsupportedZendeskInstanceError: {
    id: 'form.system:unsupported-zendesk-instance-error',
    defaultMessage:
      'Ekki er hægt að gefa út formið. Zendesk instance er ekki stutt.',
    description:
      'The form cannot be published. The Zendesk instance is not supported.',
  },
  copyFieldHover: {
    id: 'form.system:copy-field-hover',
    defaultMessage: 'Afrita innslátt',
    description: 'Copy field',
  },
  missingValue: {
    id: 'form.system:missing-value',
    defaultMessage: 'Vantar gildi',
    description: 'Missing value',
  },
  registrationNumber: {
    id: 'form.system:registration-number',
    defaultMessage: 'Skráningarnúmer',
    description: 'Registration number',
  },
  model: {
    id: 'form.system:model',
    defaultMessage: 'Tegund',
    description: 'Model',
  },
  color: {
    id: 'form.system:color',
    defaultMessage: 'Litur',
    description: 'Color',
  },
  vehicleNotFoundError: {
    id: 'form.system:vehicle-not-found-error',
    defaultMessage: 'Ekkert ökutæki fannst með þessu skráningarnúmeri',
    description: 'No vehicle found with this registration number',
  },
  vehiclePlaceholder: {
    id: 'form.system:vehicle-placeholder',
    defaultMessage: 'Sláðu inn skráningarnúmer',
    description: 'Enter registration number',
  },
  registrationChooseSlot: {
    id: 'form.system:registration-choose-slot',
    defaultMessage: 'Veldu tímasetningu',
    description: 'Label for the registration slot dropdown',
  },
  registrationParticipantCount: {
    id: 'form.system:registration-participant-count',
    defaultMessage: 'Fjöldi þátttakenda',
    description: 'Label for the number of participants dropdown',
  },
  registrationParticipant: {
    id: 'form.system:registration-participant',
    defaultMessage: 'Þátttakandi {number}',
    description: 'Heading for a single participant',
  },
  registrationSeatsAvailable: {
    id: 'form.system:registration-seats-available',
    defaultMessage: '{count, plural, one {# sæti laust} other {# sæti laus}}',
    description: 'Number of available seats in a registration slot',
  },
  registrationWaitingList: {
    id: 'form.system:registration-waiting-list',
    defaultMessage: 'Fullt, skráning á biðlista',
    description: 'Registration slot is full but has a waiting list',
  },
  registrationFull: {
    id: 'form.system:registration-full',
    defaultMessage: 'Fullt',
    description: 'Registration slot is full',
  },
  registrationNoSlots: {
    id: 'form.system:registration-no-slots',
    defaultMessage: 'Engar tímasetningar eru í boði',
    description: 'No registration slots are available',
  },
  registrationWaitingListNotice: {
    id: 'form.system:registration-waiting-list-notice',
    defaultMessage:
      '{count, plural, one {Ekki er laust sæti fyrir einn þátttakanda. Þátttakandinn verður skráður á biðlista} other {Ekki eru laus sæti fyrir # þátttakendur. Þeir verða skráðir á biðlista}} þegar umsókn er send inn.',
    description:
      'Shown when the chosen participants exceed the available seats',
  },
  registrationReservationExpired: {
    id: 'form.system:registration-reservation-expired',
    defaultMessage:
      'Tími til að staðfesta bókun er liðinn. Taktu sætin frá aftur til að geta haldið áfram.',
    description: 'Shown when the reservation of the application has expired',
  },
  registrationReservationInfo: {
    id: 'form.system:registration-reservation-info',
    defaultMessage:
      'Sætin eru tekin frá í {minutes} mínútur. Skráning er staðfest þegar umsókn er send inn.',
    description: 'Explains how long seats are reserved',
  },
  registrationUpdateFailed: {
    id: 'form.system:registration-update-failed',
    defaultMessage:
      'Ekki tókst að taka frá sæti. Fjöldi lausra sæta gæti hafa breyst, reyndu aftur.',
    description: 'Shown when reserving seats fails',
  },
  registrationFetchFailed: {
    id: 'form.system:registration-fetch-failed',
    defaultMessage:
      'Ekki tókst að sækja lausar tímasetningar. Endurhladdu síðuna og reyndu aftur.',
    description: 'Shown when the registration status could not be fetched',
  },
  registrationStatus: {
    id: 'form.system:registration-status',
    defaultMessage: 'Staða',
    description: 'Label for the status of a registration participant',
  },
  registrationStatusReserved: {
    id: 'form.system:registration-status-reserved',
    defaultMessage: 'Frátekið',
    description: 'Participant has a reserved seat',
  },
  registrationStatusRegistered: {
    id: 'form.system:registration-status-registered',
    defaultMessage: 'Skráð',
    description: 'Participant is registered',
  },
  registrationStatusWaitingList: {
    id: 'form.system:registration-status-waiting-list',
    defaultMessage: 'Á biðlista',
    description: 'Participant is on the waiting list',
  },
  registrationStatusCancelled: {
    id: 'form.system:registration-status-cancelled',
    defaultMessage: 'Tími til að staðfesta bókun er liðinn',
    description: 'Participant registration is cancelled',
  },
  registrationRenewReservation: {
    id: 'form.system:registration-renew-reservation',
    defaultMessage: 'Taka sætin frá aftur',
    description: 'Button that reserves expired seats again',
  },
  registrationReservationExpiredSummary: {
    id: 'form.system:registration-reservation-expired-summary',
    defaultMessage:
      'Tími til að staðfesta bókun er liðinn. Farðu í skráninguna og taktu sætin frá aftur til að geta sent inn umsóknina.',
    description:
      'Shown on the summary when a registration reservation has expired',
  },
  registrationNoParticipants: {
    id: 'form.system:registration-no-participants',
    defaultMessage: 'Engir þátttakendur skráðir.',
    description: 'Summary text when no participants are registered',
  },
  registrationParticipantSaveFailed: {
    id: 'form.system:registration-participant-save-failed',
    defaultMessage: 'Ekki tókst að vista þátttakanda, reyndu aftur.',
    description: 'Shown when saving a participant fails',
  },
  registrationNationalIdTaken: {
    id: 'form.system:registration-national-id-taken',
    defaultMessage: 'Þessi kennitala er nú þegar skráð á þessa tímasetningu',
    description: 'Shown when a participant is already registered in the slot',
  },
  registrationParticipantsIncomplete: {
    id: 'form.system:registration-participants-incomplete',
    defaultMessage: 'Fylla þarf út kennitölu allra þátttakenda',
    description: 'Validation message when participants are missing details',
  },
})
