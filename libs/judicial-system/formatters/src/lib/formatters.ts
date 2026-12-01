import { applyCase } from 'beygla/strict'
import { format, isValid, parseISO } from 'date-fns' // eslint-disable-line no-restricted-imports
// Importing 'is' directly from date-fns/locale/is has caused unexpected problems
import { is } from 'date-fns/locale' // eslint-disable-line no-restricted-imports
import { option } from 'fp-ts'
import { filterMap } from 'fp-ts/lib/Array'
import { pipe } from 'fp-ts/lib/function'
import _uniq from 'lodash/uniq'

import {
  AppealCaseRulingDecision,
  CaseAppealDecision,
  CaseCustodyRestrictions,
  CaseFileCategory,
  CaseIndictmentRulingDecision,
  CaseType,
  Gender,
  IndictmentSubtype,
  IndictmentSubtypeMap,
  InformationForDefendant,
  informationForDefendantMap,
  isRestrictionCase,
  ServiceRequirement,
  ServiceStatus,
  VerdictAppealDecision,
  VerdictServiceStatus,
} from '@island.is/judicial-system/types'

const getAsDate = (date: Date | string | undefined | null): Date => {
  if (typeof date === 'string' || date instanceof String) {
    return parseISO(date as string)
  } else {
    return date as Date
  }
}

// The name a ruling order is given when it is pronounced orally in a court
// session - "S-123/2026 Úrskurður 12.11.2026". Generated once, when the ruling
// is pronounced, and the document the district court writes up later keeps it.
//
// Shared so that the name the court record previews before pronouncing is the
// name that gets stored: the court would otherwise be shown one name and given
// another. Both sides fall back to the current date when the session has no
// start date yet.
export const formatRulingOrderPronouncedOrallyName = (
  courtCaseNumber: string | undefined | null,
  pronouncedDate: Date | string,
): string =>
  `${courtCaseNumber ?? ''} Úrskurður ${formatDate(pronouncedDate)}`.trim()

// Court record entries name the document, not the file type — clerks were
// always stripping ".pdf" by hand in the filing UI.
export const stripPdfExtension = (
  fileName: string | null | undefined,
): string => (fileName ?? '').replace(/\.pdf$/i, '')

/**
 * Download / zip entry name for a case file.
 * Prefer the edited display name, but keep the original file extension when
 * the display name has none (rename UI often strips ".pdf").
 */
export const caseFileDownloadName = (
  name: string,
  userGeneratedFilename?: string | null,
): string => {
  const display = userGeneratedFilename?.trim()

  if (!display) {
    return name
  }

  const extensionMatch = /\.[^.]+$/.exec(name)

  if (!extensionMatch) {
    return display
  }

  const extension = extensionMatch[0]

  if (display.toLowerCase().endsWith(extension.toLowerCase())) {
    return display
  }

  return `${display}${extension}`
}

// Built without a regex-literal \x00-\x1F range so eslint no-control-regex passes.
const WINDOWS_ILLEGAL_FILENAME_CHARS = new RegExp(
  `[<>:"|?*${String.fromCharCode(0)}-${String.fromCharCode(31)}]`,
  'g',
)

// Windows reserves these basenames in every directory (with or without extension).
const WINDOWS_RESERVED_DEVICE_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
])

/**
 * Keep a zip entry as a single path segment so unzip cannot write outside the
 * extraction directory via `/`, `\` or `..` in a renamed display name.
 * Also replace characters Windows does not allow in file names, and avoid
 * reserved device basenames that Windows cannot extract (CON, LPT1, …).
 */
export const sanitizeZipEntryName = (name: string): string => {
  const flattened = name
    .replace(/\\/g, '/')
    .split('/')
    .filter((segment) => segment !== '' && segment !== '.' && segment !== '..')
    .join('_')

  const cleaned = flattened
    .replace(WINDOWS_ILLEGAL_FILENAME_CHARS, '_')
    .replace(/[. ]+$/, '')

  if (!cleaned) {
    return 'file'
  }

  const extensionMatch = /\.[^.]+$/.exec(cleaned)
  const extension = extensionMatch?.[0] ?? ''
  const stem = extension ? cleaned.slice(0, -extension.length) : cleaned

  if (WINDOWS_RESERVED_DEVICE_NAMES.has(stem.toUpperCase())) {
    return `_${cleaned}`
  }

  return cleaned
}

const NON_PRINTABLE_ASCII = /[^\x20-\x7E]/g
const BACKSLASH = /\\/g
const DOUBLE_QUOTE = /"/g
const RFC_8187_UNSAFE = /['()*]/g

/** S3 ResponseContentDisposition value so Save-as uses the display filename. */
export const buildInlineContentDisposition = (filename: string): string => {
  // Quoted-string fallback: escape \ then " so \" cannot end the token early.
  const fallback = filename
    .replace(NON_PRINTABLE_ASCII, '_')
    .replace(BACKSLASH, '\\\\')
    .replace(DOUBLE_QUOTE, '\\"')
  // RFC 8187 attr-char excludes ' ( ) *; encodeURIComponent leaves them.
  const encoded = encodeURIComponent(filename).replace(
    RFC_8187_UNSAFE,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )

  return `inline; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

export const formatDate = (
  date: Date | string | undefined | null,
  formatPattern = 'dd.MM.yyyy',
  shortenDayName?: boolean,
): string | undefined => {
  const theDate: Date = getAsDate(date)

  if (isValid(theDate)) {
    const formattedDate = format(theDate, formatPattern, {
      locale: is,
    })

    if (shortenDayName) {
      return formattedDate.replace('dagur,', 'd.')
    } else {
      return formattedDate
    }
  } else {
    return undefined
  }
}

// Credit: https://dzone.com/articles/capitalize-first-letter-string-javascript
export const capitalize = (text?: string | null): string => {
  if (!text) {
    return ''
  }

  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const lowercase = (text?: string | null): string => {
  if (!text) {
    return ''
  }

  return text.charAt(0).toLowerCase() + text.slice(1)
}

export const formatNationalId = (nationalId?: string | null): string => {
  if (!nationalId) {
    return ''
  }

  const regex = /^\d{10}$/

  if (regex.test(nationalId)) {
    return `${nationalId.slice(0, 6)}-${nationalId.slice(6)}`
  }

  return nationalId
}

export const normalizeAndFormatNationalId = (
  nationalId?: string | null,
): [string, string] => {
  return [nationalId?.replace(/-/g, '') ?? '', formatNationalId(nationalId)]
}

/** Replaces Þjóðskrá/LÖKE placeholder "Ótilgreindu" with clearer wording. */
export const normalizePersonAddress = <T extends string | null | undefined>(
  address: T,
): T | 'ótilgreindu lögheimili' => {
  if (address === null || address === undefined) {
    return address
  }

  if (address.trim().toLowerCase() === 'ótilgreindu') {
    return 'ótilgreindu lögheimili'
  }

  return address
}

export const getInitials = (name?: string | null): string | undefined => {
  if (!name?.trim()) return undefined

  const names = name.trim().split(' ')
  const initials =
    names.length > 1
      ? `${names[0][0]}${names[names.length - 1][0]}`
      : names[0][0]

  return initials.toUpperCase()
}

export const formatFileSubmittedBy = (
  role: string,
  name?: string | null,
): string => {
  const initials = getInitials(name)

  return initials ? `${role} (${initials}) lagði fram` : `${role} lagði fram`
}

export const formatPhoneNumber = (phoneNumber?: string | null) => {
  if (!phoneNumber) {
    return
  }

  const regex = /^\d{7}$/

  if (regex.test(phoneNumber)) {
    return `${phoneNumber.slice(0, 3)}-${phoneNumber.slice(3)}`
  }

  return phoneNumber
}

export const laws = {
  _95_1_A: 'a-lið 1. mgr. 95. gr. sml.',
  _95_1_B: 'b-lið 1. mgr. 95. gr. sml.',
  _95_1_C: 'c-lið 1. mgr. 95. gr. sml.',
  _95_1_D: 'd-lið 1. mgr. 95. gr. sml.',
  _95_2: '2. mgr. 95. gr. sml.',
  _97_1: '1. mgr. 97. gr. sml.',
  _99_1_B: 'b-lið 1. mgr. 99. gr. sml.',
  _100_1: '1. mgr. 100. gr. sml.',
  _115_1: '115. gr. útl.',
  _115_1_A: 'a-lið 115. gr. útl.',
  _115_1_B: 'b-lið 115. gr. útl.',
  _115_1_C: 'c-lið 115. gr. útl.',
  _115_1_D: 'd-lið 115. gr. útl.',
  _115_1_E: 'e-lið 115. gr. útl.',
  _115_1_F: 'f-lið 115. gr. útl.',
  _115_1_G: 'g-lið 115. gr. útl.',
  _115_1_H: 'h-lið 115. gr. útl.',
}

export const getHumanReadableCaseIndictmentRulingDecision = (
  rulingDecision?: CaseIndictmentRulingDecision | null,
) => {
  switch (rulingDecision) {
    case CaseIndictmentRulingDecision.RULING:
      return 'Dómur'
    case CaseIndictmentRulingDecision.FINE:
      return 'Viðurlagaákvörðun'
    case CaseIndictmentRulingDecision.DISMISSAL:
      return 'Frávísun'
    case CaseIndictmentRulingDecision.CANCELLATION:
      return 'Niðurfelling máls'
    case CaseIndictmentRulingDecision.MERGE:
      return 'Sameinað'
    case CaseIndictmentRulingDecision.WITHDRAWAL:
      return 'Afturkallað'
    default:
      return 'Ekki skráð'
  }
}

export const getRoleTitleFromCaseFileCategory = (
  category?: string | null,
  overrides?: {
    prosecutor?: string
    defendant?: string
    independentDefendant?: string
    civilClaimantSpokesperson?: string
    civilClaimantLegalSpokesperson?: string
    court?: string
    notRegistered?: string
  },
) => {
  switch (category) {
    case CaseFileCategory.PROSECUTOR_CASE_FILE:
      return overrides?.prosecutor ?? 'Ákæruvald'
    case CaseFileCategory.DEFENDANT_CASE_FILE:
      return overrides?.defendant ?? 'Verjandi'
    case CaseFileCategory.INDEPENDENT_DEFENDANT_CASE_FILE:
      return overrides?.independentDefendant ?? 'Ákærði'
    case CaseFileCategory.CIVIL_CLAIMANT_SPOKESPERSON_CASE_FILE:
      return overrides?.civilClaimantSpokesperson ?? 'Réttargæslumaður'
    case CaseFileCategory.CIVIL_CLAIMANT_LEGAL_SPOKESPERSON_CASE_FILE:
      return overrides?.civilClaimantLegalSpokesperson ?? 'Lögmaður'
    case CaseFileCategory.COURT_CASE_FILE:
      return overrides?.court ?? 'Dómari'
    default:
      return overrides?.notRegistered ?? 'Ekki skráð'
  }
}

type CaseTypes = { [c in CaseType]: string }
const caseTypes: CaseTypes = {
  // Indictment cases
  INDICTMENT: 'ákæra',
  // Restriction cases
  CUSTODY: 'gæsluvarðhald',
  TRAVEL_BAN: 'farbann',
  ADMISSION_TO_FACILITY: 'vistun á viðeigandi stofnun',
  // Investigation Cases
  SEARCH_WARRANT: 'húsleit',
  BANKING_SECRECY_WAIVER: 'rof bankaleyndar',
  PHONE_TAPPING: 'símhlustun',
  PAROLE_REVOCATION: 'rof á reynslulausn',
  TELECOMMUNICATIONS: 'upplýsingar um fjarskiptasamskipti',
  TRACKING_EQUIPMENT: 'eftirfararbúnaður',
  PSYCHIATRIC_EXAMINATION: 'geðrannsókn',
  SOUND_RECORDING_EQUIPMENT: 'hljóðupptökubúnaði komið fyrir',
  AUTOPSY: 'krufning',
  BODY_SEARCH: 'leit og líkamsrannsókn',
  INTERNET_USAGE: 'upplýsingar um vefnotkun',
  RESTRAINING_ORDER: 'nálgunarbann',
  RESTRAINING_ORDER_AND_EXPULSION_FROM_HOME:
    'nálgunarbann og brottvísun af heimili',
  STATEMENT_FROM_MINOR: 'Skýrslutaka brotaþola yngri en 18 ára',
  STATEMENT_IN_COURT: 'Skýrslutaka fyrir dómi',
  EXPULSION_FROM_HOME: 'brottvísun af heimili',
  ELECTRONIC_DATA_DISCOVERY_INVESTIGATION: 'rannsókn á rafrænum gögnum',
  VIDEO_RECORDING_EQUIPMENT: 'myndupptökubúnaði komið fyrir',
  OTHER: 'annað',
}

export const formatCaseType = (type?: CaseType | null): string => {
  if (!type) {
    return 'óþekkt'
  }

  return caseTypes[type]
}

type IndictmentSubtypes = { [c in IndictmentSubtype]: string }
export const indictmentSubtypes: IndictmentSubtypes = {
  ALCOHOL_LAWS: 'áfengislagabrot',
  CHILD_PROTECTION_LAWS: 'barnaverndarlög',
  INDECENT_EXPOSURE: 'blygðunarsemisbrot',
  LEGAL_ENFORCEMENT_LAWS: 'brot gegn lögreglulögum',
  POLICE_REGULATIONS: 'brot gegn lögreglusamþykkt',
  INTIMATE_RELATIONS: 'brot í nánu sambandi',
  ANIMAL_PROTECTION: 'brot á lögum um dýravernd',
  FOREIGN_NATIONALS: 'brot á lögum um útlendinga',
  PUBLIC_SERVICE_VIOLATION: 'brot í opinberu starfi',
  PROPERTY_DAMAGE: 'eignaspjöll',
  NARCOTICS_OFFENSE: 'fíkniefnalagabrot',
  EMBEZZLEMENT: 'fjárdráttur',
  FRAUD: 'fjársvik',
  LOOTING: 'gripdeild',
  OTHER_CRIMINAL_OFFENSES: 'hegningarlagabrot önnur',
  DOMESTIC_VIOLENCE: 'heimilisofbeldi',
  THREAT: 'hótun',
  BREAKING_AND_ENTERING: 'húsbrot',
  COVER_UP: 'hylming',
  SEXUAL_OFFENSES_OTHER_THAN_RAPE: 'kynferðisbrot önnur en nauðgun',
  MAJOR_ASSAULT: 'líkamsárás - meiriháttar',
  MINOR_ASSAULT: 'líkamsárás - minniháttar',
  AGGRAVATED_ASSAULT: 'líkamsárás - sérlega hættuleg',
  ASSAULT_LEADING_TO_DEATH: 'líkamsárás sem leiðir til dauða',
  MEDICINES_OFFENSE: 'lyfjalög',
  MURDER: 'manndráp',
  RAPE: 'nauðgun',
  UTILITY_THEFT: 'nytjastuldur',
  MONEY_LAUNDERING: 'peningaþvætti',
  OTHER_OFFENSES: 'sérrefsilagabrot önnur',
  NAVAL_LAW_VIOLATION: 'siglingalagabrot',
  TAX_VIOLATION: 'skattalagabrot',
  ATTEMPTED_MURDER: 'tilraun til manndráps',
  CUSTOMS_VIOLATION: 'tollalagabrot',
  TRAFFIC_VIOLATION: 'umferðarlagabrot',
  WEPONS_VIOLATION: 'vopnalagabrot',
  THEFT: 'þjófnaður',
  // The following are no longer used but left here for historical data integrity
  BODILY_INJURY: 'líkamsmeiðingar',
}

export const districtCourtAbbreviation = (courtName?: string | null) => {
  switch (courtName) {
    case 'Héraðsdómur Reykjavíkur':
      return 'HDR'
    case 'Héraðsdómur Reykjaness':
      return 'HDRN'
    case 'Héraðsdómur Vesturlands':
      return 'HDV'
    case 'Héraðsdómur Suðurlands':
      return 'HDS'
    case 'Héraðsdómur Norðurlands eystra':
      return 'HDNE'
    case 'Héraðsdómur Norðurlands vestra':
      return 'HDNV'
    case 'Héraðsdómur Austurlands':
      return 'HDA'
    case 'Héraðsdómur Vestfjarða':
      return 'HDVF'
    default:
      return ''
  }
}

export const getAppealResultTextByValue = (
  value?: AppealCaseRulingDecision | null,
) => {
  switch (value) {
    case AppealCaseRulingDecision.ACCEPTING:
      return 'Staðfest'
    case AppealCaseRulingDecision.REPEAL:
      return 'Fellt úr gildi'
    case AppealCaseRulingDecision.CHANGED:
    case AppealCaseRulingDecision.CHANGED_SIGNIFICANTLY:
      return 'Breytt'
    case AppealCaseRulingDecision.DISMISSED_FROM_COURT_OF_APPEAL:
    case AppealCaseRulingDecision.DISMISSED_FROM_COURT:
      return 'Frávísun'
    case AppealCaseRulingDecision.REMAND:
      return 'Heimvísun'
    case AppealCaseRulingDecision.DISCONTINUED:
      return 'Niðurfellt'
    default:
      return 'Niðurstaða'
  }
}

export const getShortRestrictionByValue = (value: CaseCustodyRestrictions) => {
  switch (value) {
    case CaseCustodyRestrictions.COMMUNICATION:
      return 'Bréfskoðun, símabann'
    case CaseCustodyRestrictions.ISOLATION:
      return 'Einangrun'
    case CaseCustodyRestrictions.MEDIA:
      return 'Fjölmiðlabann'
    case CaseCustodyRestrictions.VISITAION:
      return 'Heimsóknarbann'
    case CaseCustodyRestrictions.ALTERNATIVE_TRAVEL_BAN_REQUIRE_NOTIFICATION:
      return 'Tilkynningarskylda'
    case CaseCustodyRestrictions.NECESSITIES:
      return 'Eigin nauðsynjar'
    case CaseCustodyRestrictions.WORKBAN:
      return 'Vinnubann'
  }
}

/**
 * Enumerates a list of string, f.x
 * enumerate(['alice', 'bob', 'paul'], 'and'), returns "alice, bob and paul"
 * @param values list of strings to enumerate
 * @param endWord the word before last value is enumerated
 */
export const enumerate = (values: string[], endWord: string): string => {
  return values.join(', ').replace(/, ([^,]*)$/, ` ${endWord} $1`)
}

type SupportedCaseCustodyRestriction = {
  id: string
  type:
    | CaseCustodyRestrictions.NECESSITIES
    | CaseCustodyRestrictions.VISITAION
    | CaseCustodyRestrictions.COMMUNICATION
    | CaseCustodyRestrictions.MEDIA
    | CaseCustodyRestrictions.WORKBAN
}

const supportedCaseCustodyRestrictions: SupportedCaseCustodyRestriction[] = [
  { id: 'a', type: CaseCustodyRestrictions.NECESSITIES },
  { id: 'c', type: CaseCustodyRestrictions.VISITAION },
  { id: 'd', type: CaseCustodyRestrictions.COMMUNICATION },
  { id: 'e', type: CaseCustodyRestrictions.MEDIA },
  { id: 'f', type: CaseCustodyRestrictions.WORKBAN },
]

export const getSupportedCaseCustodyRestrictions = (
  requestedRestrictions?: CaseCustodyRestrictions[] | null,
): SupportedCaseCustodyRestriction[] => {
  const restrictions = supportedCaseCustodyRestrictions.filter((restriction) =>
    requestedRestrictions?.includes(restriction.type),
  )

  if (!restrictions || restrictions.length === 0) {
    return [] as SupportedCaseCustodyRestriction[]
  }

  return restrictions.sort((a, b) => (a.id > b.id ? 1 : -1))
}

export const formatGender = (gender?: Gender): string => {
  switch (gender) {
    case Gender.MALE:
      return 'Karl'
    case Gender.FEMALE:
      return 'Kona'
    case Gender.OTHER:
    default:
      return 'Kynsegin/Annað'
  }
}

export const formatAppeal = (
  appealDecision: CaseAppealDecision | undefined | null,
  stakeholder: string,
): string => {
  const isMultipleDefendants = stakeholder.slice(-2) === 'ar'

  switch (appealDecision) {
    case CaseAppealDecision.APPEAL:
      return `${stakeholder} ${
        isMultipleDefendants ? 'lýsa' : 'lýsir'
      } því yfir að ${
        isMultipleDefendants ? 'þeir' : 'hann'
      } kæri úrskurðinn til Landsréttar.`
    case CaseAppealDecision.ACCEPT:
      return `${stakeholder} ${
        isMultipleDefendants ? 'una' : 'unir'
      } úrskurðinum.`
    case CaseAppealDecision.POSTPONE:
      return `${stakeholder} ${
        isMultipleDefendants ? 'lýsa' : 'lýsir'
      } því yfir að ${
        isMultipleDefendants ? 'þeir' : 'hann'
      } taki sér lögbundinn kærufrest.`
    default:
      return ''
  }
}

export const formatRequestCaseType = (type?: string | null): string => {
  if (!type) {
    return 'óþekkt'
  }

  const caseType = type as CaseType

  return isRestrictionCase(caseType) ||
    caseType === CaseType.RESTRAINING_ORDER ||
    caseType === CaseType.RESTRAINING_ORDER_AND_EXPULSION_FROM_HOME ||
    caseType === CaseType.EXPULSION_FROM_HOME ||
    caseType === CaseType.PSYCHIATRIC_EXAMINATION
    ? formatCaseType(caseType)
    : 'rannsóknarheimild'
}

export const formatDOB = (
  nationalId?: string | null,
  noNationalId?: boolean | null,
  fallback = '-',
) => {
  if (!nationalId) {
    return fallback
  }

  return noNationalId
    ? `fd. ${nationalId}`
    : `kt. ${formatNationalId(nationalId)}`
}

/** Displays the first element in a list followed by a number indicating
 *  how many elements are left
 *  fx. displayFirstPlusRemaining(['apple', 'pear', 'orange']) => 'apple +2'
 */
export const displayFirstPlusRemaining = (
  list: string[] | undefined | null,
) => {
  if (!list || list.length === 0) {
    return ''
  }

  if (list.length === 1) {
    return list[0]
  }

  return `${list[0]} +${list.length - 1}`
}

export const splitStringByComma = (str?: string): string[] => {
  return str?.trim().split(/[, ]+/) || []
}

export const readableIndictmentSubtypes = (
  policeCaseNumbers?: string[] | null,
  rawIndictmentSubtypes?: IndictmentSubtypeMap,
): string[] => {
  if (!policeCaseNumbers || !rawIndictmentSubtypes) {
    return []
  }

  const returnValue: string[] = []

  for (let i = 0; i < policeCaseNumbers.length; i++) {
    const subtypesOfPoliceCaseNumber =
      rawIndictmentSubtypes[policeCaseNumbers[i]]

    if (!subtypesOfPoliceCaseNumber) {
      break
    }

    returnValue.push(
      ...subtypesOfPoliceCaseNumber.map(
        (subtype) => indictmentSubtypes[subtype],
      ),
    )
  }

  return _uniq(returnValue)
}

export const getAllReadableIndictmentSubtypes = (
  subtypeMap: IndictmentSubtypeMap,
): string[] => {
  if (!subtypeMap) {
    return []
  }

  const allSubtypes = Object.values(subtypeMap).flat()

  return _uniq(allSubtypes.map((subtype) => indictmentSubtypes[subtype]))
}

export const sanitize = (str: string) => {
  return str.replace(/"/g, '')
}

export enum Word {
  AKAERDI = 'AKAERDI',
}
export const getWordByGender = (
  word: Word,
  gender?: Gender | null,
  isPlural?: boolean,
): string | null => {
  switch (word) {
    case Word.AKAERDI: {
      if (isPlural) {
        return gender === Gender.MALE
          ? 'ákærðir'
          : gender === Gender.FEMALE
          ? 'ákærðar'
          : 'ákærð'
      }

      return gender === Gender.MALE
        ? 'ákærði'
        : gender === Gender.FEMALE
        ? 'ákærða'
        : 'ákært'
    }
    default:
      return null
  }
}

/**
 * Joins defendant names the way appeal documents list them: one name alone,
 * two or more as "A, B og C".
 */
export const formatAppealDefendantNames = (
  names: (string | undefined | null)[],
): string =>
  enumerate(
    names.filter(
      (name): name is string =>
        name !== undefined && name !== null && name !== '',
    ),
    'og',
  )

type AppealCaseNameOptions = {
  /**
   * Decline each nominative person name into þágufall via Beygla before
   * joining. Use for fallbacks that should match the summons form prefill.
   * Leave off when the names are already declined or are abbreviated strings
   * such as "Jón Jónsson o.fl.".
   */
  decline?: boolean
}

/**
 * Style-of-cause for an indictment appeal: "Ákæruvaldið gegn …". Used as the
 * stored case name prefill and as the fallback when an older appeal has none.
 */
export const formatAppealCaseName = (
  names: (string | undefined | null)[],
  options?: AppealCaseNameOptions,
): string => {
  // Decline nominative names into þágufall so "gegn …" reads correctly.
  const prepared = options?.decline
    ? names.map((name) => (name ? applyCase('þgf', name) : name))
    : names
  const against = formatAppealDefendantNames(prepared)

  return against ? `Ákæruvaldið gegn ${against}` : ''
}

/**
 * Prefer a stored appeal case name; otherwise build the style-of-cause from
 * the defendant names (optionally declined into þágufall). Returns an empty
 * string when neither a stored name nor any defendant name is available.
 */
export const resolveAppealCaseName = (
  caseName: string | undefined | null,
  defendantNames: (string | undefined | null)[],
  options?: AppealCaseNameOptions,
): string => {
  const trimmed = caseName?.trim()

  if (trimmed) {
    return trimmed
  }

  return formatAppealCaseName(defendantNames, options)
}

// þgf to dómur
export const applyDativeCaseToCourtName = (courtName: string) => {
  const target = 'dómur'
  if (courtName.includes(target)) {
    return courtName?.replace(target, 'dómi')
  }
  return courtName
}

// ef to dómur ("dómi Héraðsdóms Reykjavíkur")
export const applyGenitiveCaseToCourtName = (courtName: string) => {
  const target = 'dómur'
  if (courtName.includes(target)) {
    return courtName.replace(target, 'dóms')
  }
  return courtName
}

export const getServiceStatusText = (serviceStatus: ServiceStatus) => {
  return serviceStatus === ServiceStatus.DEFENDER
    ? 'Birt fyrir verjanda'
    : serviceStatus === ServiceStatus.ELECTRONICALLY
    ? 'Birt rafrænt'
    : serviceStatus === ServiceStatus.IN_PERSON
    ? 'Birt persónulega'
    : serviceStatus === ServiceStatus.FAILED
    ? 'Árangurslaus birting'
    : serviceStatus === ServiceStatus.EXPIRED
    ? 'Rann út á tíma'
    : 'Í birtingarferli' // This should never happen
}

export const getVerdictServiceStatusText = (
  serviceStatus: VerdictServiceStatus,
) => {
  return serviceStatus === VerdictServiceStatus.DEFENDER
    ? 'Birt fyrir verjanda'
    : serviceStatus === VerdictServiceStatus.ELECTRONICALLY
    ? 'Birt rafrænt'
    : serviceStatus === VerdictServiceStatus.IN_PERSON
    ? 'Birt persónulega'
    : serviceStatus === VerdictServiceStatus.FAILED
    ? 'Árangurslaus birting'
    : serviceStatus === VerdictServiceStatus.LEGAL_PAPER
    ? 'Birt í Lögbirtingarblaðinu'
    : 'Í birtingarferli' // This should never happen
}

export const getRulingInstructionItems = (
  serviceInformationForDefendant: InformationForDefendant[],
  lang?: string,
) =>
  pipe(
    serviceInformationForDefendant ?? [],
    filterMap((information) => {
      const value = informationForDefendantMap.get(information)
      if (!value) {
        return option.none
      }
      const language = lang === 'en' ? 'en' : 'is'
      const label = value.label[language]
      const description = value.description[language]

      return option.some({
        label,
        value: description.replace(/\n/g, ''),
        type: 'accordion',
      })
    }),
  )

export const getServiceRequirementText = (
  serviceRequirement?: ServiceRequirement,
) => {
  switch (serviceRequirement) {
    case ServiceRequirement.REQUIRED:
      return 'Birta skal dómfellda dóminn'
    case ServiceRequirement.NOT_REQUIRED:
      return 'Birting dóms ekki þörf'
    case ServiceRequirement.NOT_APPLICABLE:
      return 'Dómfelldi var viðstaddur dómsuppkvaðningu'
    default:
      return null
  }
}

export const getDefendantVerdictAppealDecisionLabel = (
  appealDecision: VerdictAppealDecision,
) => {
  if (appealDecision === VerdictAppealDecision.POSTPONE) {
    return 'Dómfelldi tekur áfrýjunarfrest'
  }
  if (appealDecision === VerdictAppealDecision.ACCEPT) {
    return 'Dómfelldi unir'
  }
  return ''
}

export const getVerdictAppealDecision = (
  verdictAppealDecision?: VerdictAppealDecision,
): string => {
  switch (verdictAppealDecision) {
    case VerdictAppealDecision.ACCEPT:
      return 'Unir dómi'
    case VerdictAppealDecision.POSTPONE:
      return 'Tekur áfrýjunarfrest'
    default:
      return 'Ekki skráð'
  }
}

// Recognizes only the tags the rich text editor produces, so plain text
// containing angle-bracket placeholders (e.g. "<nafn ökumanns>") is not
// mistaken for HTML.
export const containsHtml = (str: string): boolean =>
  /<\/?(?:p|strong|em|b|i|span|br|ul|ol|li)(?:[\s/>])/i.test(str)

export const isNonBlank = (value?: string | null): value is string =>
  Boolean(value?.trim())

// Trim for optional update payloads: omit nullish fields, keep '' after trim
// so callers can clear a stored string.
export const trimOrUndefined = (value?: string | null): string | undefined => {
  if (value === undefined || value === null) {
    return undefined
  }

  return value.trim()
}
