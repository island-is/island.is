type Language = 'en' | 'is'

type Translations = {
  [key in Language]: {
    accused: string
    active: string
    address: string
    appealDeadline: string
    appealDecision: string
    appealDecisionText: string
    arraignmentDate: string
    appealDecisionAccept: string
    appealDecisionPostpone: string
    appealSummons: string
    appealSummonsInfoText: string
    appealSummonsSpokespersonInfoText: string
    appealSummonsServed: string
    caseNumber: string
    civilClaimant: string
    completed: string
    court: string
    courtOfAppeals: string
    courtCaseNumber: string
    courtCeremony: string
    courtContactInfo: string
    courtContactInfoSpokesperson: string
    date: string
    defendant: string
    defender: string
    email: string
    information: string
    institution: string
    indictment: string
    judge: string
    districtCourtAssistant: string
    location: string
    name: string
    nationalId: string
    notAvailable: string
    parliamentaryConfirmation: string
    phoneNumber: string
    prosecutor: string
    publicProsecutor: string
    prosecutorsOffice: string
    ruling: string
    rulingDate: string
    rulingInstructions: string
    rulingTitle: string
    subpoena: string
    subpoenaSent: string
    subpoenaServed: string
    type: string
    waiveRightToCounsel: string
  }
}

const translations: Translations = {
  en: {
    accused: 'Accused',
    active: 'Active',
    address: 'Address',
    appealDeadline: 'Appeal deadline up to and including',
    appealDecision: 'Acknowledgement of judgement',
    appealDecisionText:
      'I confirm that I have received the instructions on the right to appeal and the appeal deadline which can be seen below.',
    appealDecisionAccept:
      'I accept the judgement and waive the right of appeal',
    appealDecisionPostpone:
      'I reserve the right to appeal within the appeal period',
    appealSummons: 'Appeal summons',
    appealSummonsInfoText:
      'You have been served an appeal summons. Please choose whether you want a defender appointed or waive the right to counsel.',
    appealSummonsSpokespersonInfoText:
      'You have been served an appeal summons. Please choose whether you want a legal representative appointed or waive the right to counsel.',
    appealSummonsServed:
      'Confirmation of appeal summons service has been sent to the police and court',
    arraignmentDate: 'Arraignment date',
    caseNumber: 'Case number',
    civilClaimant: 'Civil claimant',
    completed: 'Completed',
    court: 'Court',
    courtOfAppeals: 'Landsréttur Court',
    courtCaseNumber: 'Case number',
    courtCeremony: 'Court ceremony',
    courtContactInfo:
      'Please contact the court if you wish to change your choice of defender',
    courtContactInfoSpokesperson:
      'Please contact the court if you wish to change your choice of legal representative',
    date: 'Date',
    defendant: 'Defendant',
    defender: 'Defender',
    email: 'Email',
    information: 'Information',
    institution: 'Institution',
    indictment: 'Indictment',
    judge: 'Judge',
    districtCourtAssistant: 'Assistant judge',
    location: 'Location',
    name: 'Name',
    nationalId: 'National ID',
    notAvailable: 'N/A',
    parliamentaryConfirmation: 'Parliamentary confirmation',
    phoneNumber: 'Phone Nr.',
    prosecutor: 'Prosecutor',
    publicProsecutor: 'Public prosecutor',
    prosecutorsOffice: 'Institution',
    ruling: 'Sentence',
    rulingDate: 'Date of judgement',
    rulingTitle: 'The result of the judgement',
    rulingInstructions:
      'Information and instructions related to this judgement',
    subpoena: 'Subpoena',
    subpoenaSent: 'Subpoena sent',
    subpoenaServed:
      'Confirmation of subpoena service has been sent to the police and court',
    type: 'Type',
    waiveRightToCounsel: 'Right to counsel waived',
  },
  is: {
    accused: 'Ákærði',
    active: 'Í vinnslu',
    address: 'Lögheimili',
    appealDeadline: 'Áfrýjunarfrestur til og með',
    appealDecision: 'Afstaða til dóms',
    appealDecisionAccept: 'Ég uni dómi.',
    appealDecisionPostpone: 'Ég tek áfrýjunarfrest.',
    appealDecisionText:
      'Ég staðfesti að ég hef tekið við leiðbeiningunum um rétt til áfrýjunar og áfrýjunarfrests sem sjá má hér að neðan.',
    appealSummons: 'Áfrýjunarstefna',
    appealSummonsInfoText:
      'Þér hefur verið birt áfrýjunarstefna. Vinsamlegast veldu hvort þú óskir eftir að lögmaður verði skipaður verjandi þinn eða óskir ekki eftir verjanda.',
    appealSummonsSpokespersonInfoText:
      'Þér hefur verið birt áfrýjunarstefna. Vinsamlegast veldu hvort þú óskir eftir að lögmaður verði skipaður réttargæslumaður þinn eða óskir ekki eftir réttargæslumanni.',
    appealSummonsServed:
      'Staðfesting á móttöku áfrýjunarstefnu hefur verið send á lögreglu og dómstóla',
    arraignmentDate: 'Verður tekið fyrir á dómþingi',
    caseNumber: 'Málsnúmer',
    civilClaimant: 'Einkaréttarkröfuhafi',
    completed: 'Lokið',
    court: 'Dómstóll',
    courtOfAppeals: 'Landsréttur',
    courtCaseNumber: 'Málsnúmer héraðsdóms',
    courtCeremony: 'Dómsathöfn',
    courtContactInfo:
      'Vinsamlegast hafið samband við dómstól til að breyta verjanda vali',
    courtContactInfoSpokesperson:
      'Vinsamlegast hafið samband við dómstól til að breyta vali á réttargæslumanni',
    date: 'Dagsetning',
    defendant: 'Varnaraðili',
    defender: 'Verjandi',
    email: 'Netfang',
    information: 'Málsupplýsingar',
    institution: 'Embætti',
    indictment: 'Ákæra',
    judge: 'Dómari',
    districtCourtAssistant: 'Aðstoðarmaður dómara',
    location: 'Staður',
    name: 'Nafn',
    nationalId: 'Kennitala',
    notAvailable: 'Ekki skráð',
    parliamentaryConfirmation: 'Þingfesting',
    phoneNumber: 'Símanúmer',
    prosecutor: 'Ákærandi',
    publicProsecutor: 'Saksóknari',
    prosecutorsOffice: 'Embætti',
    ruling: 'Dómsorð',
    rulingDate: 'Dómur kveðinn upp',
    rulingInstructions: 'Upplýsingar og leiðbeiningar tengdar þessum dómi',
    rulingTitle: 'Niðurstaða dóms',
    subpoena: 'Fyrirkall',
    subpoenaSent: 'Fyrirkall sent',
    subpoenaServed:
      'Staðfesting á móttöku hefur verið send á lögreglu og dómstóla',
    type: 'Tegund',
    waiveRightToCounsel: 'Ekki er óskað eftir verjanda',
  },
}

export const getTranslations = (lang = 'is'): Translations[Language] => {
  const language =
    lang.toLowerCase() in translations ? (lang as Language) : 'is'
  return translations[language]
}
