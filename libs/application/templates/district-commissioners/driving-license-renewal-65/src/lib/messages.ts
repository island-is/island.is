import { defineMessages } from 'react-intl'

export const m = defineMessages({
  // General
  applicationName: {
    id: 'dlr65.application:applicationName',
    defaultMessage: 'Endurnýjun ökuskírteinis fyrir 65 ára og eldri',
    description: 'Name of the application',
  },
  institutionName: {
    id: 'dlr65.application:institutionName',
    defaultMessage: 'Sýslumenn',
    description: 'Institution responsible for the application',
  },
  continue: {
    id: 'dlr65.application:continue',
    defaultMessage: 'Halda áfram',
    description: 'Continue',
  },

  // Sections
  prerequisitesSection: {
    id: 'dlr65.application:prerequisitesSection',
    defaultMessage: 'Upplýsingasöfnun',
    description: 'Prerequisites section title',
  },
  informationSection: {
    id: 'dlr65.application:informationSection',
    defaultMessage: 'Upplýsingar',
    description: 'Information section title',
  },
  paymentSection: {
    id: 'dlr65.application:paymentSection',
    defaultMessage: 'Greiðsla',
    description: 'Payment section title',
  },
  confirmationSection: {
    id: 'dlr65.application:confirmationSection',
    defaultMessage: 'Umsókn móttekin',
    description: 'Confirmation section title',
  },

  // External data
  externalDataTitle: {
    id: 'dlr65.application:externalData.title',
    defaultMessage: 'Gagnaöflun',
    description: 'External data title',
  },
  externalDataSubTitle: {
    id: 'dlr65.application:externalData.subTitle',
    defaultMessage: 'Eftirfarandi gögn verða sótt rafrænt',
    description: 'The following data will be retrieved electronically',
  },
  externalDataAgreement: {
    id: 'dlr65.application:externalData.agreement',
    defaultMessage: 'Ég hef kynnt mér ofangreint',
    description: 'I understand',
  },
  nationalRegistryTitle: {
    id: 'dlr65.application:nationalRegistry.title',
    defaultMessage: 'Persónuupplýsingar úr Þjóðskrá',
    description: 'Personal information from the National Registry',
  },
  nationalRegistrySubTitle: {
    id: 'dlr65.application:nationalRegistry.subTitle',
    defaultMessage: 'Upplýsingar um nafn, kennitölu, aldur og lögheimili.',
    description: 'National registry subtitle',
  },
  userProfileTitle: {
    id: 'dlr65.application:userProfile.title',
    defaultMessage: 'Netfang og símanúmer úr þínum stillingum',
    description: 'Your user profile information',
  },
  userProfileSubTitle: {
    id: 'dlr65.application:userProfile.subTitle',
    defaultMessage:
      'Til þess að auðvelda umsóknarferlið er gott að hafa fyllt út netfang og símanúmer á mínum síðum.',
    description: 'User profile subtitle',
  },
  identityDocumentRegistryTitle: {
    id: 'dlr65.application:identityDocumentRegistryTitle',
    defaultMessage: 'Upplýsingar úr skilríkjaskrá',
    description: 'Data collection: identity document registry (Þjóðskrá)',
  },
  identityDocumentRegistrySubTitle: {
    id: 'dlr65.application:identityDocumentRegistrySubTitle',
    defaultMessage:
      'Mynd og undirskrift úr vegabréfa- og skilríkjaskrá Þjóðskrár, til að nota í ökuskírteinið.',
    description: 'Data collection: identity document registry subtitle',
  },
  licenseRegistryTitle: {
    id: 'dlr65.application:licenseRegistry.title',
    defaultMessage: 'Upplýsingar úr ökuskírteinaskrá',
    description: 'Information from the driving license registry',
  },
  licenseRegistrySubTitle: {
    id: 'dlr65.application:licenseRegistry.subTitle',
    defaultMessage:
      'Núverandi ökuréttindi, athugasemdir og gæðamynd úr ökuskírteinaskrá.',
    description: 'Driving license registry subtitle',
  },

  // Eligibility
  // Digital licence notice (copied from the driving-license template)
  digitalLicenseSubSectionTitle: {
    id: 'dlr65.application:digitalLicense.subSectionTitle',
    defaultMessage: 'Stafrænt skírteini',
    description: 'Title of the digital-licence information sub-section',
  },
  digitalLicenseAlertTitle: {
    id: 'dlr65.application:digitalLicense.alertTitle',
    defaultMessage: 'Athugið',
    description: 'Title of the digital-licence information alert box',
  },
  digitalLicenseAlertMessage: {
    id: 'dlr65.application:digitalLicense.alertMessage#markdown',
    defaultMessage:
      'Ökuskírteinið verður fyrst gefið út á stafrænu formi og verður aðgengilegt í Ísland.is appinu þegar afgreiðslu er lokið.\n\nPlastökuskírteinið verður framleitt um miðjan nóvember og sent í pósti á skráð lögheimili um leið og það er tilbúið.',
    description:
      'Body of the digital-licence information alert: licence is issued digitally first (available in the Ísland.is app), plastic card produced mid-November and mailed afterwards to the registered legal domicile',
  },
  eligibilityTitle: {
    id: 'dlr65.application:eligibility.title',
    defaultMessage: 'Skilyrði umsóknar',
    description: 'Eligibility title',
  },
  eligibilityDescription: {
    id: 'dlr65.application:eligibility.description',
    defaultMessage: 'Skilyrði sem umsækjandi þarf að uppfylla:',
    description: 'Eligibility description',
  },
  requirementAgeTitle: {
    id: 'dlr65.application:requirement.ageTitle',
    defaultMessage: 'Aldur',
    description: 'Requirement card title: age',
  },
  requirementFullLicenseTitle: {
    id: 'dlr65.application:requirement.fullLicenseTitle',
    defaultMessage: 'Fullnaðarskírteini',
    description: 'Requirement card title: full B license',
  },
  requirementNoRemarksTitle: {
    id: 'dlr65.application:requirement.noRemarksTitle',
    defaultMessage: 'Ökuskírteinaskrá',
    description: 'Requirement card title: no blocking remarks',
  },
  requirementRegistryTitle: {
    id: 'dlr65.application:requirement.registryTitle',
    defaultMessage: 'Heimild í ökuskírteinaskrá',
    description:
      'Requirement card title: the license registry allows the renewal',
  },
  requirementRegistry: {
    id: 'dlr65.application:requirement.registry',
    defaultMessage:
      'Ökuskírteinaskrá heimilar endurnýjun ökuskírteinis 65 ára og eldri',
    description: 'Requirement: the license registry allows the renewal',
  },
  requirementRegistryDenied: {
    id: 'dlr65.application:requirement.registryDenied',
    defaultMessage:
      'Ökuskírteinaskrá heimilar ekki endurnýjun að svo stöddu (villukóði: {code}). Hafðu samband við sýslumann.',
    description:
      'Requirement not met: the license registry refused, and has no description for its error code',
  },
  requirementRegistryRefused: {
    id: 'dlr65.application:requirement.registryRefused',
    defaultMessage:
      'Ökuskírteinaskrá heimilar ekki endurnýjun að svo stöddu. Hafðu samband við sýslumann.',
    description:
      'Requirement not met: the license registry refused without an error code',
  },
  requirementRegistryMissing: {
    id: 'dlr65.application:requirement.registryMissing',
    defaultMessage:
      'Ekki fékkst svar úr ökuskírteinaskrá um hvort endurnýja megi. Reyndu aftur síðar.',
    description:
      'Requirement not met: no answer from the license registry check',
  },
  requirementLookupComplete: {
    id: 'dlr65.application:requirement.lookupComplete',
    defaultMessage: 'Uppfletting í lagi',
    description: 'Tag on a requirement card that is met',
  },
  requirementAge: {
    id: 'dlr65.application:requirement.age',
    defaultMessage: 'Umsækjandi er 65 ára eða eldri',
    description: 'Requirement: age',
  },
  requirementFullLicense: {
    id: 'dlr65.application:requirement.fullLicense',
    defaultMessage: 'Umsækjandi er með fullnaðarskírteini í B-flokki',
    description: 'Requirement: full B license',
  },
  requirementNoRemarks: {
    id: 'dlr65.application:requirement.noRemarks',
    defaultMessage:
      'Engar athugasemdir í ökuskírteinaskrá sem hindra endurnýjun',
    description: 'Requirement: no blocking remarks',
  },
  startApplication: {
    id: 'dlr65.application:startApplication',
    defaultMessage: 'Hefja umsókn',
    description: 'Start application',
  },

  // Applicant
  applicantTitle: {
    id: 'dlr65.application:applicant.title',
    defaultMessage: 'Umsækjandi',
    description: 'Applicant title',
  },
  applicantDescription: {
    id: 'dlr65.application:applicant.description',
    defaultMessage:
      'Vinsamlegast farðu yfir upplýsingarnar og staðfestu netfang og símanúmer.',
    description: 'Applicant description',
  },
  applicantAge75Notice: {
    id: 'dlr65.application:applicant.age75Notice',
    defaultMessage:
      'Umsækjendur 75 ára og eldri þurfa að skila læknisvottorði með umsókninni. Gott er að hafa það tilbúið áður en þú heldur áfram.',
    description: 'Applicant screen notice, 75 and over',
  },
  name: {
    id: 'dlr65.application:applicant.name',
    defaultMessage: 'Nafn',
    description: 'Name',
  },
  address: {
    id: 'dlr65.application:applicant.address',
    defaultMessage: 'Heimilisfang',
    description: 'Address',
  },
  email: {
    id: 'dlr65.application:applicant.email',
    defaultMessage: 'Netfang',
    description: 'Email',
  },
  phone: {
    id: 'dlr65.application:applicant.phone',
    defaultMessage: 'Símanúmer',
    description: 'Phone',
  },

  // Photo (same texts as the driving-license template's photo selector)
  photoTitle: {
    id: 'dlr65.application:photoSelection.title',
    defaultMessage: 'Mynd í ökuskírteini',
    description: 'Photo selection section title',
  },
  photoQuestion: {
    id: 'dlr65.application:photo.question',
    defaultMessage: 'Hvaða mynd viltu nota?',
    description: 'Photo screen: heading above the choice of photo',
  },
  photoDescription: {
    id: 'dlr65.application:photoSelection.description',
    defaultMessage:
      'Hér fyrir neðan eru þær myndir sem hægt er að nota í ökuskírteinið.',
    description: 'Photo selection section description',
  },
  usePassportImage: {
    id: 'dlr65.application:photoSelection.usePassportImage#markdown',
    defaultMessage:
      'Ég staðfesti að nota núverandi mynd úr vegabréfa- og skilríkjaskrá í ökuskírteinið',
    description: 'Use photo from national registry',
  },
  useDriversLicenseImage: {
    id: 'dlr65.application:photoSelection.useDriversLicenseImage#markdown',
    defaultMessage:
      'Ég staðfesti að nota núverandi mynd úr ökuskírteinaskrá í ökuskírteinið',
    description: 'Use photo from driving license registry',
  },
  noUsablePhotoTitle: {
    id: 'dlr65.application:photoSelection.noUsablePhotoTitle',
    defaultMessage: 'Gæðavottuð mynd',
    description: 'Title of the no usable photo warning',
  },
  noUsablePhotoDescription: {
    id: 'dlr65.application:photoSelection.noUsablePhotoDescription',
    defaultMessage:
      'Ef hvorki er hægt að nota mynd sem uppfyllir skilyrði úr skilríkjaskrá né ökutækjaskrá, verður þú að koma með passamynd á ljósmyndapappír (4,5 cm x 3,5 cm) til næsta sýslumannsembættis og skila inn umsókn á staðnum. Ef fyrra ökuskírteini var gefið út fyrir júlí 2013 þarf að uppfæra myndina.',
    description: 'Warning shown when there is no usable photo',
  },

  // Renewal type
  renewalTypeTitle: {
    id: 'dlr65.application:renewalType.title',
    defaultMessage: 'Endurnýjun ökuskírteinis',
    description: 'Renewal type screen title',
  },
  renewalTypeIntro: {
    id: 'dlr65.application:renewalType.intro',
    defaultMessage:
      'Hér sérðu núverandi ökuréttindi þín og velur hvaða ökuréttindi þú vilt endurnýja.',
    description:
      'Renewal type screen: short general description under the title',
  },
  renewalTypeChooseRights: {
    id: 'dlr65.application:renewalType.chooseRights',
    defaultMessage:
      'Til að endurnýja aukin ökuréttindi þarftu að skila læknisvottorði með umsókninni. Ef þú endurnýjar aðeins almenn ökuréttindi falla aukin ökuréttindi á fyrra skírteini niður.',
    description: 'Renewal type screen: explains the choice, under the question',
  },
  renewalTypeCurrentRights: {
    id: 'dlr65.application:renewalType.currentRights',
    defaultMessage: 'Núverandi ökuréttindi þín',
    description:
      'Renewal type screen: heading above the current license categories',
  },
  renewalTypeGeneralRightsTag: {
    id: 'dlr65.application:renewalType.generalRightsTag',
    defaultMessage: 'Almenn ökuréttindi',
    description: 'Renewal type screen: tag on a general license category card',
  },
  renewalTypeExtendedRightsTag: {
    id: 'dlr65.application:renewalType.extendedRightsTag',
    defaultMessage: 'Aukin ökuréttindi',
    description:
      'Renewal type screen: tag on an extended license category card',
  },
  renewalTypeQuestion: {
    id: 'dlr65.application:renewalType.question',
    defaultMessage: 'Hvaða ökuréttindi viltu endurnýja?',
    description: 'Renewal type screen: heading above the choice of rights',
  },
  renewalTypeGeneralRights: {
    id: 'dlr65.application:renewalType.generalRights',
    defaultMessage: 'Aðeins almenn ökuréttindi',
    description: 'Renewal type option: general rights only (no certificate)',
  },
  renewalTypeGeneralAndExtendedRights: {
    id: 'dlr65.application:renewalType.generalAndExtendedRights',
    defaultMessage: 'Almenn og aukin ökuréttindi',
    description:
      'Renewal type option: general and extended rights (with a certificate)',
  },
  renewalTypeRequired: {
    id: 'dlr65.application:renewalType.requiredRights',
    defaultMessage: 'Veldu hvaða ökuréttindi þú vilt endurnýja.',
    description: 'Renewal type required',
  },

  // Health declaration (same texts as the driving-license template)
  healthDeclarationStepTitle: {
    id: 'dlr65.application:healthDeclaration.stepTitle',
    defaultMessage: 'Heilbrigðisyfirlýsing',
    description: 'Health declaration screen title',
  },
  healthDeclarationIntro: {
    id: 'dlr65.application:healthDeclaration.intro',
    defaultMessage:
      'Svaraðu spurningunum um líkamlegt og andlegt heilbrigði þitt eftir bestu vitund. Ef þú svarar einhverri játandi þarftu að skila læknisvottorði frá heimilislækni eða viðeigandi sérfræðilækni.',
    description: 'Health declaration intro, above the questions',
  },
  healthDeclaration1: {
    id: 'dlr65.application:healthDeclaration.1',
    defaultMessage: '1. Notar þú gleraugu, snertilinsur eða hefur skerta sjón?',
    description:
      '1. Do you wear glasses, contact lenses or have impaired vision?',
  },
  healthDeclaration2: {
    id: 'dlr65.application:healthDeclaration.2',
    defaultMessage:
      '2. Hefur þú skert sjónsvið til annarrar hliðar eða beggja?',
    description:
      '2. Do you have limited peripheral vision to one side or both?',
  },
  healthDeclaration3: {
    id: 'dlr65.application:healthDeclaration.3',
    defaultMessage:
      '3. Hefur þú verið flogaveik(ur) eða orðið fyrir alvarlegri truflun á meðvitund og stjórn hreyfinga?',
    description:
      '3. Have you had epilepsy or a severe disturbance of consciousness and control of movement?',
  },
  healthDeclaration4: {
    id: 'dlr65.application:healthDeclaration.4',
    defaultMessage:
      '4. Hefur þú nú eða hefur þú haft alvarlegan hjartasjúkdóm?',
    description:
      '4. Do you now have or have you had a serious heart condition?',
  },
  healthDeclaration5: {
    id: 'dlr65.application:healthDeclaration.5',
    defaultMessage: '5. Hefur þú nú eða hefur þú haft alvarlegan geðsjúkdóm?',
    description: '5. Do you now have or have you had a serious mental illness?',
  },
  healthDeclaration6: {
    id: 'dlr65.application:healthDeclaration.6',
    defaultMessage:
      '6. Notar þú að staðaldri læknislyf eða lyfjablöndur sem geta haft áhrif á meðvitund?',
    description:
      '6. Do you regularly use medicines that may affect your consciousness?',
  },
  healthDeclaration7: {
    id: 'dlr65.application:healthDeclaration.7',
    defaultMessage:
      '7. Ert þú háð(ur) áfengi, ávana- og/eða fíkniefnum eða misnotar þú geðræn lyf sem verkað gætu á meðvitund?',
    description:
      '7. Are you dependent on alcohol or drugs, or do you misuse psychotropic drugs that could affect your consciousness?',
  },
  healthDeclaration8: {
    id: 'dlr65.application:healthDeclaration.8',
    defaultMessage: '8. Notar þú insúlín og/eða töflur við sykursýki?',
    description: '8. Do you use insulin and/or tablets for diabetes?',
  },
  healthDeclaration9: {
    id: 'dlr65.application:healthDeclaration.9',
    defaultMessage:
      '9. Hefur þú nú eða hefur þú haft hömlur í hreyfikerfi líkamans?',
    description:
      "9. Do you now have or have you had restrictions on your body's motor system?",
  },
  healthDeclaration10: {
    id: 'dlr65.application:healthDeclaration.10',
    defaultMessage:
      '10. Átt þú við einhvern annan sjúkdóm að stríða sem þú telur að geti haft áhrif á öryggi þitt í akstri í framtíðinni?',
    description:
      '10. Do you have any other illness that you think may affect your driving safety in the future?',
  },
  healthDeclarationCertificateDescription: {
    id: 'dlr65.application:healthDeclaration.certificateDescription',
    defaultMessage:
      'Þú þarft að hlaða upp læknisvottorði vegna heilbrigðisyfirlýsingarinnar.',
    description:
      'Shown above the upload when the declaration needs a certificate',
  },
  healthDeclarationYesNeedsCertificate: {
    id: 'dlr65.application:healthDeclaration.yesNeedsCertificate',
    defaultMessage:
      'Þar sem þú svaraðir einni eða fleiri spurningum játandi þarftu að skila læknisvottorði frá heimilislækni eða viðeigandi sérfræðilækni.',
    description:
      'Shown below the health questions when one is answered yes: why a certificate is needed',
  },
  healthDeclarationGlassesMismatch: {
    id: 'dlr65.application:healthDeclaration.glassesMismatch',
    defaultMessage:
      'Athugaðu að þar sem breyting hefur orðið á sjón síðan síðast var sótt um ökuskírteini þarftu að skila vottorði frá heimilislækni þess efnis.',
    description: 'Shown when the vision answers contradict the license',
  },
  yes: {
    id: 'dlr65.application:yes',
    defaultMessage: 'Já',
    description: 'Yes',
  },
  no: {
    id: 'dlr65.application:no',
    defaultMessage: 'Nei',
    description: 'No',
  },

  // Health certificate
  healthTitle: {
    id: 'dlr65.application:health.title',
    defaultMessage: 'Læknisvottorð',
    description: 'Health certificate title',
  },
  healthDescriptionAge75: {
    id: 'dlr65.application:health.descriptionAge75#markdown',
    defaultMessage:
      'Þar sem þú ert 75 ára eða eldri þarftu að skila læknisvottorði frá **heimilislækni** með umsókninni. Vottorðið má ekki vera eldra en 3 mánaða.',
    description: 'Health certificate description, 75 and over',
  },
  healthDescriptionFromDeclaration: {
    id: 'dlr65.application:health.descriptionFromDeclaration',
    defaultMessage:
      'Til að endurnýja aukin ökuréttindi nýtist læknisvottorðið sem þú hlóðst upp með heilbrigðisyfirlýsingunni, svo þú þarft ekki að skila öðru vottorði.',
    description:
      'Renewal type screen, renewing extended rights: the certificate uploaded with the health declaration is used',
  },
  healthDescriptionExtendedRights: {
    id: 'dlr65.application:health.descriptionExtendedRights#markdown',
    defaultMessage:
      'Vottorðið þarf að vera frá **heimilislækni** og má ekki vera eldra en 3 mánaða.',
    description:
      'Renewal type screen, renewing extended rights: asks for a certificate',
  },
  healthUploadHeader: {
    id: 'dlr65.application:health.uploadHeader',
    defaultMessage: 'Dragðu læknisvottorð hingað til að hlaða upp',
    description: 'Upload header',
  },
  healthUploadDescription: {
    id: 'dlr65.application:health.uploadDescription',
    defaultMessage: 'Tekið er við skjölum með endingu: .pdf, .jpg, .jpeg, .png',
    description: 'Upload description',
  },
  healthUploadButton: {
    id: 'dlr65.application:health.uploadButton',
    defaultMessage: 'Velja skjöl til að hlaða upp',
    description: 'Upload button',
  },
  healthCertificateRequired: {
    id: 'dlr65.application:health.required',
    defaultMessage: 'Þú þarft að hlaða upp læknisvottorði til að halda áfram.',
    description: 'Health certificate required',
  },

  // Delivery
  deliveryTitle: {
    id: 'dlr65.application:delivery.title',
    defaultMessage: 'Afhending',
    description: 'Delivery title',
  },
  deliveryIntro: {
    id: 'dlr65.application:delivery.intro',
    defaultMessage:
      'Þú getur fengið ökuskírteinið sent heim í pósti eða sótt það hjá sýslumanni.',
    description: 'Delivery screen: short general description under the title',
  },
  deliveryDescription: {
    id: 'dlr65.application:delivery.description',
    defaultMessage: 'Hvernig viltu fá nýja ökuskírteinið afhent?',
    description: 'Delivery screen: heading above the delivery choice',
  },
  deliveryPost: {
    id: 'dlr65.application:delivery.post',
    defaultMessage: 'Sent heim í pósti',
    description: 'By post',
  },
  deliveryDistrict: {
    id: 'dlr65.application:delivery.district',
    defaultMessage: 'Sækja á afhendingarstað',
    description: 'Pick up',
  },
  deliveryJurisdiction: {
    id: 'dlr65.application:delivery.jurisdiction',
    defaultMessage: 'Veldu afhendingarstað',
    description: 'Choose pickup location',
  },
  deliveryJurisdictionPlaceholder: {
    id: 'dlr65.application:delivery.jurisdictionPlaceholder',
    defaultMessage: 'Veldu sýslumannsembætti',
    description: 'Choose district commissioner',
  },
  jurisdictionRequired: {
    id: 'dlr65.application:delivery.jurisdictionRequired',
    defaultMessage: 'Veldu afhendingarstað.',
    description: 'Jurisdiction required',
  },

  // Overview
  overviewTitle: {
    id: 'dlr65.application:overview.title',
    defaultMessage: 'Yfirlit',
    description: 'Overview title',
  },
  overviewDescription: {
    id: 'dlr65.application:overview.description',
    defaultMessage: 'Vinsamlegast farðu yfir umsóknina áður en hún er send.',
    description: 'Overview description',
  },
  overviewPhotoThjodskra: {
    id: 'dlr65.application:overview.photoThjodskra',
    defaultMessage: 'Mynd úr vegabréfa- og skilríkjaskrá',
    description: 'Overview: photo from the national registry',
  },
  overviewPhotoDriversLicense: {
    id: 'dlr65.application:overview.photoDriversLicense',
    defaultMessage: 'Mynd úr ökuskírteinaskrá',
    description: 'Overview: photo from the driving license registry',
  },
  overviewHealthDeclarationAnswered: {
    id: 'dlr65.application:overview.healthDeclarationAnswered',
    defaultMessage: 'Svarað',
    description: 'Overview: the health declaration is answered',
  },
  overviewHealthDeclarationNeedsCertificate: {
    id: 'dlr65.application:overview.healthDeclarationNeedsCertificate',
    defaultMessage: 'Svarað. Svörin kalla á læknisvottorð.',
    description:
      'Overview: the health declaration is answered and asks for a certificate',
  },
  overviewHealthDeclarationIncomplete: {
    id: 'dlr65.application:overview.healthDeclarationIncomplete',
    defaultMessage: 'Ekki svarað að fullu',
    description: 'Overview: some health declaration questions are unanswered',
  },
  overviewRightsRenewed: {
    id: 'dlr65.application:overview.rightsRenewed',
    defaultMessage: 'Ökuréttindi sem verða endurnýjuð',
    description: 'Overview: which driving rights are renewed (label)',
  },
  overviewRightsGeneralAndExtended: {
    id: 'dlr65.application:overview.rightsGeneralAndExtended',
    defaultMessage: 'Almenn og aukin ökuréttindi',
    description: 'Overview: general and extended rights are renewed',
  },
  overviewRightsGeneralOnly: {
    id: 'dlr65.application:overview.rightsGeneralOnly',
    defaultMessage:
      'Aðeins almenn ökuréttindi. Aukin ökuréttindi á fyrra skírteini verða ekki endurnýjuð.',
    description:
      'Overview: only general rights are renewed, extended rights are dropped',
  },
  overviewHealthFiles: {
    id: 'dlr65.application:overview.healthFiles',
    defaultMessage: 'Fylgiskjöl',
    description: 'Attached files',
  },
  overviewPayment: {
    id: 'dlr65.application:overview.payment',
    defaultMessage: 'Greiðsla',
    description: 'Overview: price',
  },
  overviewPaymentWithDelivery: {
    id: 'dlr65.application:overview.paymentWithDelivery',
    defaultMessage: 'Greiðsla (sendingarkostnaður innifalinn)',
    description: 'Overview: price including the delivery fee',
  },
  orderLicense: {
    id: 'dlr65.application:orderLicense',
    defaultMessage: 'Panta ökuskírteini',
    description: 'Order the license (goes to payment)',
  },
  overviewNotReady: {
    id: 'dlr65.application:overview.notReady',
    defaultMessage:
      'Það vantar upplýsingar í umsóknina. Farðu til baka og fylltu út öll skref áður en þú greiðir.',
    description:
      'Overview: the application is incomplete, so payment is hidden',
  },

  // Done
  doneTitle: {
    id: 'dlr65.application:done.title',
    defaultMessage: 'Umsókn móttekin',
    description: 'Done title',
  },
  doneAlertMessage: {
    id: 'dlr65.application:done.alertMessage',
    defaultMessage:
      'Umsókn þín um endurnýjun ökuskírteinis hefur verið móttekin.',
    description: 'Done: the success alert under the title',
  },
  doneNextStepsTitle: {
    id: 'dlr65.application:done.nextStepsTitle',
    defaultMessage: 'Næstu skref',
    description: 'Done: next steps heading',
  },
  doneNextStepsHealthCertificate: {
    id: 'dlr65.application:done.nextStepsHealthCertificate',
    defaultMessage:
      'Læknisvottorðið verður nú yfirfarið. Ef það uppfyllir ekki skilyrði getur umsókninni verið hafnað. Ef umsókn er hafnað þarf að senda beiðni um endurgreiðslu á endurgreidsla@island.is og sækja aftur um.',
    description:
      'Done: next steps intro, when the applicant sent a health certificate',
  },
  doneNextStepsDescription: {
    id: 'dlr65.application:done.nextStepsDescription',
    defaultMessage:
      'Þegar umsóknin hefur verið samþykkt verður ökuskírteinið pantað og afhent samkvæmt því sem valið var í umsókninni, annað hvort sent heim í pósti eða sótt á valinn afhendingarstað.',
    description: 'Done: next steps description',
  },
})
