import {
  capitalize,
  districtCourtAbbreviation,
  formatCaseType,
  formatDate,
  formatNationalId,
  getAllReadableIndictmentSubtypes,
  getAppealResultTextByValue,
  getInitials,
} from '@island.is/judicial-system/formatters'
import {
  AppealCaseRulingDecision,
  AppealCaseState,
  appealCourtSessionTypeNames,
  AppealEventType,
  AppealRulingType,
  CaseDecision,
  CaseIndictmentRulingDecision,
  CaseState,
  CaseTableColumnKey,
  CaseType,
  completedIndictmentCaseStates,
  courtSessionTypeNames,
  DefendantEventType,
  EventType,
  getDefendantServiceDate,
  getIndictmentAppealDeadline,
  getIndictmentVerdictAppealDeadlineStatus,
  getMillisecondsFromDays,
  getPresidingAppealJudge,
  IndictmentCaseReviewDecision,
  IndictmentDecision,
  IndictmentSubtypeMap,
  isAcquittedOnVerdictInEffect,
  isCourtOfAppealsUser,
  isDefenceUser,
  isDistrictCourtUser,
  isPrisonSystemUser,
  isProsecutionUser,
  isPublicProsecutionOfficeUser,
  isRequestCase,
  isRestrictionCase,
  isSuccessfulServiceStatus,
  isVerdictAppealConfirmed,
  PunishmentType,
  type User as TUser,
  VerdictInfo,
} from '@island.is/judicial-system/types'

import {
  currentAppealCourtSession,
  standingVerdictAppealEvents,
  standingVerdictAppellants,
  type VerdictAppealProgress,
  verdictAppealProgress as getVerdictAppealProgress,
  verdictAppellantSide,
} from '../appeal-case'
import { Case, DateLog, DefendantEventLog, EventLog } from '../repository'
import {
  CaseTableCellValue,
  StringGroupValue,
  StringValue,
  TagGroupValue,
  TagValue,
} from './dto/caseTable.response'
import { CaseIncludes, CaseTableRowCase } from './caseTable.types'

interface CaseTableCell<T> {
  value?: T
  sortValue?: string
}
interface CaseTableCellGenerator<T> {
  // `attributes` and `includes` are the query's vocabulary - the columns and
  // associations the list has to fetch. `generate` reads the row's, where the
  // appeal a row is about is simply `appeal`, whichever association the list
  // fetched it from.
  attributes?: (keyof Case)[]
  includes?: CaseIncludes
  generate: (caseModel: CaseTableRowCase, user: TUser) => CaseTableCell<T>
}

const getIndictmentCourtDate = (c: CaseTableRowCase): Date | undefined => {
  if (c.indictmentDecision) {
    return c.indictmentDecision === IndictmentDecision.SCHEDULING
      ? DateLog.courtDate(c.dateLogs)?.date
      : undefined
  }

  return DateLog.arraignmentDate(c.dateLogs)?.date
}

const getRequestCaseArraignmentDate = (
  c: CaseTableRowCase,
): Date | undefined => {
  return DateLog.arraignmentDate(c.dateLogs)?.date
}

const generateCell = <T>(value?: T, sortValue?: string): CaseTableCell<T> => {
  return { value, sortValue }
}

const generateDate = (date: Date | undefined): CaseTableCell<StringValue> => {
  const dateValue = formatDate(date, 'd.M.yyyy')
  const sortValue = formatDate(date, 'yyyyMMddHHmm')

  if (!dateValue || !sortValue) {
    return generateCell()
  }

  return generateCell({ str: dateValue }, sortValue)
}

const generateDefaultJudgementTag = (
  c: CaseTableRowCase,
): TagValue | undefined => {
  // TODO: this will be fixed when we have considered ruling decision per defendant
  if (
    c.defendants &&
    c.defendants.length > 0 &&
    c.defendants?.every(
      // Only the latest verdict is relevant
      (d) => d.verdicts?.[0]?.isDefaultJudgement,
    )
  ) {
    return { color: 'purple', text: 'Útivistardómur' }
  }

  return undefined
}

const generateAppealStateTag = (
  c: CaseTableRowCase,
  user: TUser,
): CaseTableCell<TagValue> => {
  const getCompletedColor = (): string => {
    switch (c.appeal?.appealRulingDecision) {
      case AppealCaseRulingDecision.ACCEPTING:
        return 'mint'
      case AppealCaseRulingDecision.CHANGED:
      case AppealCaseRulingDecision.CHANGED_SIGNIFICANTLY:
      case AppealCaseRulingDecision.REPEAL:
      case AppealCaseRulingDecision.DISCONTINUED:
        return 'rose'
      default:
        return 'blueberry'
    }
  }

  const getCompletedOrder = (): string => {
    switch (c.appeal?.appealRulingDecision) {
      case AppealCaseRulingDecision.ACCEPTING:
        return 'E'
      case AppealCaseRulingDecision.REPEAL:
        return 'F'
      case AppealCaseRulingDecision.CHANGED:
      case AppealCaseRulingDecision.CHANGED_SIGNIFICANTLY:
        return 'G'
      case AppealCaseRulingDecision.DISMISSED_FROM_COURT_OF_APPEAL:
      case AppealCaseRulingDecision.DISMISSED_FROM_COURT:
        return 'H'
      case AppealCaseRulingDecision.REMAND:
        return 'I'
      case AppealCaseRulingDecision.DISCONTINUED:
        return 'J'
      default:
        return 'K'
    }
  }

  switch (c.appeal?.appealState) {
    case AppealCaseState.WITHDRAWN:
      return generateCell({ color: 'red', text: 'Afturkallað' }, 'L')
    case AppealCaseState.APPEALED:
      return generateCell({ color: 'red', text: 'Kært' }, 'A')
    case AppealCaseState.RECEIVED:
      if (isCourtOfAppealsUser(user)) {
        if (!c.appeal?.appealCaseNumber) {
          return generateCell({ color: 'purple', text: 'Nýtt' }, 'B')
        }

        if (
          c.appeal?.appealReceivedByCourtDate &&
          Date.now() >=
            c.appeal?.appealReceivedByCourtDate.getTime() +
              getMillisecondsFromDays(1)
        ) {
          return generateCell({ color: 'mint', text: 'Frestir liðnir' }, 'D')
        }
      }

      return generateCell({ color: 'darkerBlue', text: 'Móttekið' }, 'C')
    case AppealCaseState.COMPLETED:
      return generateCell(
        {
          color: getCompletedColor(),
          text: getAppealResultTextByValue(c.appeal?.appealRulingDecision),
        },
        getCompletedOrder(),
      )
    default:
      return generateCell()
  }
}

const generateRequestCaseStateTag = (
  c: Case,
  user: TUser,
): CaseTableCell<TagValue> => {
  switch (c.state) {
    case CaseState.NEW:
    case CaseState.DRAFT:
      return generateCell({ color: 'red', text: 'Drög' }, 'A')
    case CaseState.SUBMITTED:
      return generateCell(
        { color: 'purple', text: isDistrictCourtUser(user) ? 'Nýtt' : 'Sent' },
        'B',
      )
    case CaseState.RECEIVED: {
      return DateLog.arraignmentDate(c.dateLogs)?.date
        ? generateCell({ color: 'mint', text: 'Á dagskrá' }, 'D')
        : generateCell({ color: 'blueberry', text: 'Móttekið' }, 'C')
    }
    case CaseState.ACCEPTED:
      return c.validToDate && c.validToDate < new Date()
        ? generateCell({ color: 'darkerBlue', text: 'Lokið' }, 'G')
        : generateCell(
            {
              color: 'blue',
              text: isRestrictionCase(c.type) ? 'Virkt' : 'Samþykkt',
            },
            isRestrictionCase(c.type) ? 'F' : 'E',
          )
    case CaseState.REJECTED:
      return generateCell({ color: 'rose', text: 'Hafnað' }, 'H')
    case CaseState.DISMISSED:
      return generateCell({ color: 'dark', text: 'Vísað frá' }, 'I')
    default:
      return generateCell({ color: 'white', text: 'Óþekkt' }, 'J')
  }
}

const generateIndictmentRulingDecisionTag = (
  c: Case,
  user: TUser,
  includeAppealState = true,
): CaseTableCell<TagValue | TagGroupValue> => {
  const createCell = (
    tag: TagValue,
    sortValue: string,
    extraTag?: TagValue,
  ) => {
    const isCorrecting =
      isDistrictCourtUser(user) && c.state === CaseState.CORRECTING
    const correctingTag: TagValue | undefined = isCorrecting
      ? { color: 'rose', text: 'Í leiðréttingu' }
      : undefined

    if (correctingTag || extraTag) {
      return generateCell(
        {
          firstTag: tag,
          ...(correctingTag ? { secondTag: correctingTag } : {}),
          ...(extraTag
            ? correctingTag
              ? { thirdTag: extraTag }
              : { secondTag: extraTag }
            : {}),
        },
        sortValue,
      )
    }

    return generateCell(tag, sortValue)
  }

  switch (c.indictmentRulingDecision) {
    case CaseIndictmentRulingDecision.FINE:
      return createCell({ color: 'mint', text: 'Viðurlagaákvörðun' }, 'G')
    case CaseIndictmentRulingDecision.CANCELLATION:
      return createCell({ color: 'rose', text: 'Niðurfelling' }, 'H')
    case CaseIndictmentRulingDecision.MERGE:
      return createCell({ color: 'rose', text: 'Sameinað' }, 'I')
    case CaseIndictmentRulingDecision.DISMISSAL: {
      if (!includeAppealState) {
        return createCell({ color: 'blue', text: 'Frávísun' }, 'J')
      }

      const appealCell = generateAppealStateTag(c, user)

      return createCell(
        { color: 'blue', text: 'Frávísun' },
        `J${appealCell.sortValue ?? ''}`,
        appealCell.value,
      )
    }
    case CaseIndictmentRulingDecision.RULING: {
      const defaultJudgementTag = generateDefaultJudgementTag(c)

      if (!defaultJudgementTag) {
        return createCell({ color: 'darkerBlue', text: 'Dómur' }, 'K')
      }

      return createCell(defaultJudgementTag, 'L')
    }
    case CaseIndictmentRulingDecision.WITHDRAWAL:
      return createCell({ color: 'rose', text: 'Afturkallað' }, 'M')
    default:
      return createCell({ color: 'white', text: 'Óþekkt' }, 'N') // Should not happen
  }
}

const generateIndictmentCaseStateTag = (
  c: Case,
  user: TUser,
): CaseTableCell<TagValue | TagGroupValue> => {
  const { state, indictmentDecision } = c

  const courtDate = getIndictmentCourtDate(c)

  const allServed = c.defendants?.every(
    (d) =>
      d.isAlternativeService ||
      d.subpoenas?.some((s) => isSuccessfulServiceStatus(s.serviceStatus)),
  )

  const generateReceivedIndictmentStateTag = (): CaseTableCell<TagValue> => {
    switch (indictmentDecision) {
      case IndictmentDecision.POSTPONING:
      case IndictmentDecision.SCHEDULING:
      case IndictmentDecision.COMPLETING:
      case IndictmentDecision.COMPLETING_FOR_SOME:
        return generateCell({ color: 'mint', text: 'Á dagskrá' }, 'D')
      case IndictmentDecision.POSTPONING_UNTIL_VERDICT:
        return generateCell({ color: 'mint', text: 'Dómtekið' }, 'E')
      case IndictmentDecision.REDISTRIBUTING:
        return generateCell({ color: 'blue', text: 'Endurúthlutun' }, 'F')
      default:
        return courtDate
          ? allServed
            ? generateCell({ color: 'mint', text: 'Á dagskrá' }, 'D')
            : generateCell({ color: 'red', text: 'Óbirt' })
          : generateCell({ color: 'blueberry', text: 'Móttekið' }, 'C')
    }
  }

  switch (state) {
    case CaseState.NEW:
    case CaseState.DRAFT:
    case CaseState.WAITING_FOR_CONFIRMATION:
      return generateCell({ color: 'red', text: 'Drög' }, 'A')
    case CaseState.WAITING_FOR_REVIEW:
      return generateCell({ color: 'blueberry', text: 'Í yfirlestri' }, 'AB')
    case CaseState.SUBMITTED:
      return generateCell(
        {
          color: 'purple',
          text: isDistrictCourtUser(user) ? 'Nýtt' : 'Sent',
        },
        'B',
      )
    case CaseState.RECEIVED:
      return generateReceivedIndictmentStateTag()
    case CaseState.COMPLETED:
    case CaseState.CORRECTING:
      return generateIndictmentRulingDecisionTag(c, user)
    case CaseState.WAITING_FOR_CANCELLATION:
      return generateCell({ color: 'rose', text: 'Afturkallað' }, 'M')
    default:
      return generateCell({ color: 'white', text: 'Óþekkt' }, 'N') // Should not happen
  }
}

const generateIndictmentCaseType = (
  indictmentSubtypes: IndictmentSubtypeMap | undefined,
): string[] => {
  if (!indictmentSubtypes) return ['Ákæra']

  const labels =
    getAllReadableIndictmentSubtypes(indictmentSubtypes).map(capitalize)

  if (labels.length === 0) return ['Ákæra']

  return labels.length === 1
    ? [labels[0]]
    : [`${labels[0]}`, `+${labels.length - 1}`]
}

const generateRequestCaseType = (
  type: CaseType,
  decision: CaseDecision | undefined,
  parentCaseId: string | undefined,
): string[] => {
  const formatted = capitalize(
    formatCaseType(
      decision === CaseDecision.ACCEPTING_ALTERNATIVE_TRAVEL_BAN
        ? CaseType.CUSTODY
        : type,
    ),
  )

  return [formatted, parentCaseId ? 'Framlenging' : ''].filter(Boolean)
}

const getAppealCaseNumberSortValue = (appealCaseNumber: string): string => {
  const [num, year] = appealCaseNumber.split('/') // Assume the number is of the form xxxxx/yyyy

  if (!num || !year) {
    // Either the case does not yet have an appeal case number or it is malformed
    // In both cases we return a default value
    return '000000000'
  }

  // Assume year is 4 digits
  // Assume num is no more than 5 digits
  const number = num.padStart(5, '0')

  return `${year}${number}`
}

const getCourtCaseNumberSortValue = (courtCaseNumber: string): string => {
  // Retrive the court prefix if it is included
  const [head, tail] = courtCaseNumber.split(': ')
  const court = tail ? head : ''
  const caseNumber = tail ?? head

  // Assume the number starts with 'R-' or 'S-'
  const [num, year] = caseNumber.slice(2).split('/')

  if (!num || !year) {
    // Either the case does not yet have a court case number or it is malformed
    // In both cases we return a default value
    return '000000000'
  }

  // Assume year is 4 digits
  // Assume num is no more than 5 digits
  const number = num.padStart(5, '0')

  return `${court}${year}${number}`
}

const getPoliceCaseNumberSortValue = (policeCaseNumber: string): string => {
  const [prefix, year, numParts] = policeCaseNumber.split('-')

  if (!prefix || !year || !numParts) {
    // Either the case does not yet have a police case number or it is malformed
    // In both cases we return a default value
    return '0000000000000000'
  }

  const [num, post] = numParts.split(' +') // Check for additional police case numbers

  // Assume prefix 3 digits
  // Assume year 4 digits
  // Assume num is no more than 6 digits
  // Assume no more than 999 additional police case numbers
  const number = num.padStart(6, '0') // Assume its no more than 6 digits
  const postfix = post ? post.padStart(3, '0') : '000'

  return `${prefix}${year}${number}${postfix}`
}

const generateCaseNumberSortValue = (
  appealCaseNumber: string,
  courtCaseNumber: string,
  policeCaseNumber: string,
  user: TUser,
): string | undefined => {
  if (isProsecutionUser(user)) {
    return getPoliceCaseNumberSortValue(policeCaseNumber)
  }
  if (isDistrictCourtUser(user) || isDefenceUser(user)) {
    return `${getCourtCaseNumberSortValue(
      courtCaseNumber,
    )}${getPoliceCaseNumberSortValue(policeCaseNumber)}`
  }

  if (isPublicProsecutionOfficeUser(user) || isPrisonSystemUser(user)) {
    return getCourtCaseNumberSortValue(courtCaseNumber)
  }

  if (isCourtOfAppealsUser(user)) {
    return `${getAppealCaseNumberSortValue(
      appealCaseNumber,
    )}${getCourtCaseNumberSortValue(courtCaseNumber)}`
  }

  return undefined
}

// The numbers a case is known by, most specific first: the number the court of
// appeals gave the appeal, the district court's case number, and the police
// case number. Which appeal supplies the first line is the caller's to say -
// a list of appealed verdicts must not label its rows with the number of a
// ruling appeal, and would otherwise show no appeal number at all.
const generateCaseNumber = (
  c: Case,
  user: TUser,
  appealCaseNumber: string,
): CaseTableCell<StringGroupValue> => {
  const court = !isDistrictCourtUser(user)
    ? districtCourtAbbreviation(c.court?.name)
    : ''
  const courtCaseNumber =
    court && c.courtCaseNumber
      ? `${court}: ${c.courtCaseNumber}`
      : c.courtCaseNumber ?? ''
  const policeCaseNumber =
    c.policeCaseNumbers.length > 0
      ? c.policeCaseNumbers.length > 1
        ? `${c.policeCaseNumbers[0]} +${c.policeCaseNumbers.length - 1}`
        : c.policeCaseNumbers[0]
      : ''

  const sortValue = generateCaseNumberSortValue(
    appealCaseNumber,
    courtCaseNumber,
    policeCaseNumber,
    user,
  )

  const hasCheckMark =
    isPublicProsecutionOfficeUser(user) &&
    // It's ok to only check the first defendant here since this
    // checkmark is only used for public prosecutors office users
    // and each defendant has their own line in their cases table
    c.defendants?.[0]?.publicProsecutorIsRegisteredInPoliceSystem

  return generateCell(
    {
      strList: [appealCaseNumber, courtCaseNumber, policeCaseNumber],
      hasCheckMark,
    },
    sortValue,
  )
}

const caseNumber: CaseTableCellGenerator<StringGroupValue> = {
  attributes: ['policeCaseNumbers', 'courtCaseNumber'],
  includes: {
    court: { attributes: ['name'] },
    defendants: { attributes: ['publicProsecutorIsRegisteredInPoliceSystem'] },
    appealCase: { attributes: ['appealCaseNumber'] },
    rulingOrderAppealCases: { attributes: ['appealCaseNumber'] },
  },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<StringGroupValue> =>
    generateCaseNumber(c, user, c.appeal?.appealCaseNumber ?? ''),
}

// The same cell as caseNumber, fed by a different association. The row's own
// appeal is normalised into appealCase before any of this runs, so all that
// differs is which join the list has to make.
const verdictAppealCaseNumber: CaseTableCellGenerator<StringGroupValue> = {
  ...caseNumber,
  includes: {
    court: { attributes: ['name'] },
    defendants: { attributes: ['publicProsecutorIsRegisteredInPoliceSystem'] },
    verdictAppealCase: { attributes: ['appealCaseNumber'] },
  },
}

// For a list whose rows are about whichever case-level appeal came last - see
// presentLatestCaseAppealAsRowAppeal - so both have to be joined for the row
// to choose between.
const latestAppealCaseNumber: CaseTableCellGenerator<StringGroupValue> = {
  ...caseNumber,
  includes: {
    ...caseNumber.includes,
    verdictAppealCase: { attributes: ['appealCaseNumber'] },
  },
}

// For a list that holds cases that come back from the court of appeals beside
// cases that never went there. The court of appeals' number is what tells them
// apart, so it is shown for a completed verdict appeal and for nothing else -
// building the row reads the state fetched here to decide whether the row
// carries the appeal at all.
const caseNumberAfterVerdictAppeal: CaseTableCellGenerator<StringGroupValue> = {
  ...caseNumber,
  includes: {
    court: { attributes: ['name'] },
    defendants: { attributes: ['publicProsecutorIsRegisteredInPoliceSystem'] },
    verdictAppealCase: { attributes: ['appealCaseNumber', 'appealState'] },
  },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<StringGroupValue> =>
    generateCaseNumber(
      c,
      user,
      c.completedVerdictAppeal?.appealCaseNumber ?? '',
    ),
}

const defendants: CaseTableCellGenerator<StringGroupValue> = {
  includes: {
    defendants: {
      attributes: ['noNationalId', 'nationalId', 'name'],
      includes: { eventLogs: { attributes: ['created', 'eventType'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringGroupValue> => {
    if (!c.defendants || c.defendants.length === 0) {
      return generateCell()
    }

    const activeDefendants = c.defendants.filter(
      (defendant) =>
        !DefendantEventLog.getEventLogByEventType(
          [
            DefendantEventType.INDICTMENT_CANCELLED,
            DefendantEventType.INDICTMENT_DISMISSED,
          ],
          defendant.eventLogs,
        ),
    )

    if (activeDefendants.length === 0) {
      return generateCell()
    }

    const strList = [
      activeDefendants[0].name ?? '',
      activeDefendants.length === 1
        ? activeDefendants[0].noNationalId
          ? activeDefendants[0].nationalId
            ? `fd. ${activeDefendants[0].nationalId}`
            : ''
          : `kt. ${formatNationalId(activeDefendants[0].nationalId)}`
        : `+ ${activeDefendants.length - 1}`,
    ]

    return generateCell({ strList }, strList.join(''))
  },
}

export const caseType: CaseTableCellGenerator<StringGroupValue> = {
  attributes: ['type', 'decision', 'parentCaseId', 'indictmentSubtypes'],
  generate: (c: CaseTableRowCase): CaseTableCell<StringGroupValue> => {
    if (isRequestCase(c.type)) {
      const requestType = generateRequestCaseType(
        c.type,
        c.decision,
        c.parentCaseId,
      )

      return generateCell({ strList: requestType }, requestType.join(''))
    }

    const indictmentType = generateIndictmentCaseType(c.indictmentSubtypes)

    return generateCell({ strList: indictmentType }, indictmentType.join(''))
  },
}

const appealCaseType: CaseTableCellGenerator<StringGroupValue> = {
  attributes: [
    'type',
    'courtCaseNumber',
    'decision',
    'parentCaseId',
    'indictmentSubtypes',
  ],
  includes: {
    rulingOrderAppealCases: {
      attributes: [],
      includes: { rulingFile: { attributes: ['userGeneratedFilename'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringGroupValue> => {
    if (isRequestCase(c.type)) {
      const requestType = generateRequestCaseType(
        c.type,
        c.decision,
        c.parentCaseId,
      )

      return generateCell({ strList: requestType }, requestType.join(''))
    }

    const indictmentType = generateIndictmentCaseType(c.indictmentSubtypes)

    if (c.appeal?.rulingFile?.userGeneratedFilename) {
      const fileName = c.appeal.rulingFile.userGeneratedFilename
      const prefix = `${c.courtCaseNumber ?? ''} `
      indictmentType.push(
        fileName.startsWith(prefix) ? fileName.slice(prefix.length) : fileName,
      )
    }

    return generateCell({ strList: indictmentType }, indictmentType.join(''))
  },
}

const appealState: CaseTableCellGenerator<TagValue> = {
  includes: {
    appealCase: {
      attributes: [
        'appealState',
        'appealRulingDecision',
        'appealCaseNumber',
        'appealReceivedByCourtDate',
      ],
    },
    rulingOrderAppealCases: {
      attributes: [
        'appealState',
        'appealRulingDecision',
        'appealCaseNumber',
        'appealReceivedByCourtDate',
      ],
    },
  },
  generate: (c: CaseTableRowCase, user: TUser): CaseTableCell<TagValue> =>
    generateAppealStateTag(c, user),
}

// Same as appealState but with a different title
const appealCaseState = appealState

const requestCaseState: CaseTableCellGenerator<TagValue> = {
  attributes: ['state', 'validToDate', 'type'],
  includes: { dateLogs: { attributes: ['date', 'dateType'] } },
  generate: (c: CaseTableRowCase, user: TUser): CaseTableCell<TagValue> =>
    generateRequestCaseStateTag(c, user),
}

const indictmentCaseState: CaseTableCellGenerator<TagValue | TagGroupValue> = {
  attributes: ['state', 'indictmentDecision', 'indictmentRulingDecision'],
  includes: {
    defendants: {
      attributes: ['isAlternativeService'],
      includes: {
        subpoenas: { attributes: ['serviceStatus'] },
        verdicts: { attributes: ['isDefaultJudgement'] },
      },
    },
    dateLogs: { attributes: ['date', 'dateType'] },
  },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<TagValue | TagGroupValue> =>
    generateIndictmentCaseStateTag(c, user),
}

const courtOfAppealsHead: CaseTableCellGenerator<StringValue> = {
  includes: {
    appealCase: {
      attributes: [],
      includes: {
        appealJudges: {
          attributes: ['displayOrder'],
          includes: { user: { attributes: ['name'] } },
        },
      },
    },
    rulingOrderAppealCases: {
      attributes: [],
      includes: {
        appealJudges: {
          attributes: ['displayOrder'],
          includes: { user: { attributes: ['name'] } },
        },
      },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const initials = getInitials(getPresidingAppealJudge(c.appeal)?.name)

    if (!initials) {
      return generateCell()
    }

    return generateCell({ str: initials }, initials)
  },
}

// Appealed verdicts. These read the case's verdict appeal rather than its
// ruling appeal, so none of the appealCase-backed generators above can be
// reused even where the column title is the same.

// Who the appeal is on behalf of. Both sides may appeal the same verdict, and
// the list has one row per case, so the prosecution takes precedence when both
// have (owner, 2026-09-17).
const verdictAppealAppellant: CaseTableCellGenerator<StringValue> = {
  includes: {
    verdictAppealCase: {
      attributes: [],
      includes: {
        appealEventLogs: {
          attributes: ['eventType', 'defendantId', 'userRole', 'created'],
        },
      },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    if (!c.appeal) {
      return generateCell()
    }

    const appellants = standingVerdictAppellants(c.appeal)

    if (appellants.length === 0) {
      return generateCell()
    }

    const isProsecution = appellants.some(
      (appellant) => appellant.side === 'PROSECUTION',
    )
    const text = isProsecution ? 'Ákæruvald' : 'Dómfelldi'

    return generateCell({ str: text }, text)
  },
}

// A verdict appeal is filed and then waits for the court of appeals to receive
// it, so unlike a ruling appeal the court sees it before it is theirs - as
// "Nýtt". The column belongs to the court's "Mál í vinnslu" list, which holds
// only appeals in progress; a confirmed, completed or withdrawn appeal is in
// "Afgreidd mál" and is described there by its result.
const verdictAppealState: CaseTableCellGenerator<TagValue> = {
  includes: {
    verdictAppealCase: { attributes: ['appealState'] },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    switch (c.appeal?.appealState) {
      case AppealCaseState.APPEALED:
        return generateCell({ color: 'purple', text: 'Nýtt' }, 'A')
      case AppealCaseState.RECEIVED:
        return generateCell({ color: 'darkerBlue', text: 'Móttekið' }, 'B')
      default:
        return generateCell()
    }
  },
}

const verdictAppealHead: CaseTableCellGenerator<StringValue> = {
  includes: {
    verdictAppealCase: {
      attributes: [],
      includes: {
        appealJudges: {
          attributes: ['displayOrder'],
          includes: { user: { attributes: ['name'] } },
        },
      },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const initials = getInitials(getPresidingAppealJudge(c.appeal)?.name)

    if (!initials) {
      return generateCell()
    }

    return generateCell({ str: initials }, initials)
  },
}

// A completed appeal is dated by its ruling; a withdrawn one has no ruling, so
// the withdrawal itself is when the case ended.
const verdictAppealCompletedDate: CaseTableCellGenerator<StringValue> = {
  includes: {
    verdictAppealCase: {
      attributes: ['appealState', 'appealRulingDate'],
      includes: {
        appealEventLogs: { attributes: ['eventType', 'created'] },
      },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const appealCase = c.appeal

    if (appealCase?.appealState === AppealCaseState.WITHDRAWN) {
      const withdrawnDates = (appealCase.appealEventLogs ?? [])
        .filter(
          (eventLog) => eventLog.eventType === AppealEventType.APPEAL_WITHDRAWN,
        )
        .map((eventLog) => eventLog.created)

      return generateDate(
        withdrawnDates.length > 0
          ? new Date(Math.max(...withdrawnDates.map((d) => d.getTime())))
          : undefined,
      )
    }

    return generateDate(appealCase?.appealRulingDate)
  },
}

// The result values are the ones appealed rulings already use (owner,
// 2026-09-17), plus the withdrawal, which ends the case without a ruling. The
// column is the court of appeals' own, so the result shows from the moment the
// court confirms the appeal.
const verdictAppealResult: CaseTableCellGenerator<TagValue> = {
  includes: {
    verdictAppealCase: {
      // The type is what tells a confirmed verdict appeal from a completed
      // ruling appeal.
      attributes: ['appealType', 'appealState', 'appealRulingDecision'],
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    const appealCase = c.appeal

    if (appealCase?.appealState === AppealCaseState.WITHDRAWN) {
      return generateCell({ color: 'red', text: 'Afturkallað' }, 'Z')
    }

    if (!appealCase || !isVerdictAppealConfirmed(appealCase)) {
      return generateCell()
    }

    const color =
      appealCase.appealRulingDecision === AppealCaseRulingDecision.ACCEPTING
        ? 'mint'
        : 'blueberry'

    return generateCell(
      {
        color,
        text: getAppealResultTextByValue(appealCase.appealRulingDecision),
      },
      getAppealResultTextByValue(appealCase.appealRulingDecision),
    )
  },
}

// The court of appeals' list of confirmed appeals still to be completed.

// The date the court recorded for the appeal's conclusion, without a time,
// whatever time the stored value carries. The sort value is the full ISO
// date-time: it sorts chronologically, and the page parses it to tell whether
// the ruling date has come.
const verdictAppealRulingDate: CaseTableCellGenerator<StringValue> = {
  includes: { verdictAppealCase: { attributes: ['appealRulingDate'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const rulingDate = c.appeal?.appealRulingDate

    if (!rulingDate) {
      return generateCell()
    }

    const date = new Date(rulingDate)
    const dateValue = formatDate(date, 'd.M.yyyy')

    if (!dateValue) {
      return generateCell()
    }

    return generateCell({ str: dateValue }, date.toISOString())
  },
}

// Whether the confirmed appeal concludes with a judgment or a ruling.
const verdictAppealRulingType: CaseTableCellGenerator<TagValue> = {
  includes: { verdictAppealCase: { attributes: ['appealRulingType'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    switch (c.appeal?.appealRulingType) {
      case AppealRulingType.VERDICT:
        return generateCell({ color: 'mint', text: 'Dómur staðfestur' }, 'A')
      case AppealRulingType.RULING:
        return generateCell(
          { color: 'blueberry', text: 'Úrskurður staðfestur' },
          'B',
        )
      default:
        return generateCell()
    }
  },
}

// The public prosecution's list of appealed verdicts. One row per case, so the
// appeals regarding each defendant are folded into one answer to "who appealed,
// and when".
//
// Each side is read where it is recorded. The prosecution's appeal is the
// reviewer's decision to appeal, filed the moment it is registered, so its date
// is the appeal event's own. The defendant's appeal may be registered long
// after the declaration arrived, so its filing date is the one typed in on the
// verdict.
//
// A verdict appealed before appeal cases were kept has no events to read. It
// is on the list all the same - the review decision or the verdict's appeal
// date put it there - so those two answer for it: the decision is dated by the
// review event that recorded it, the verdict carries its own date.
const getVerdictAppealSummary = (
  c: CaseTableRowCase,
): { isProsecutionAppeal: boolean; appealDate?: Date } | undefined => {
  const standingEvents = c.appeal ? standingVerdictAppealEvents(c.appeal) : []
  const prosecutionDates: Date[] = []
  const defenceDates: Date[] = []
  let hasProsecutionAppeal = false
  let hasDefenceAppeal = false

  for (const defendant of c.defendants ?? []) {
    const standingEvent = (side: 'PROSECUTION' | 'DEFENCE') =>
      standingEvents.find(
        (eventLog) =>
          eventLog.defendantId === defendant.id &&
          verdictAppellantSide(eventLog.userRole) === side,
      )

    const prosecutionEvent = standingEvent('PROSECUTION')
    // The decision only answers where no event does. Once the prosecution's
    // appeal regarding this defendant is on record, the record decides - a
    // decision left at "appeal" must not bring a withdrawn appeal back.
    const hasProsecutionAppealOnRecord = (c.appeal?.appealEventLogs ?? []).some(
      (eventLog) =>
        eventLog.defendantId === defendant.id &&
        verdictAppellantSide(eventLog.userRole) === 'PROSECUTION' &&
        (eventLog.eventType === AppealEventType.APPEALED ||
          eventLog.eventType === AppealEventType.APPEAL_WITHDRAWN),
    )
    const isAppealedByReviewDecision =
      !hasProsecutionAppealOnRecord &&
      defendant.indictmentReviewDecision === IndictmentCaseReviewDecision.APPEAL

    if (prosecutionEvent || isAppealedByReviewDecision) {
      hasProsecutionAppeal = true

      const prosecutionDate =
        prosecutionEvent?.created ??
        DefendantEventLog.getEventLogDateByEventType(
          DefendantEventType.INDICTMENT_REVIEWED,
          defendant.eventLogs,
        )

      if (prosecutionDate) {
        prosecutionDates.push(prosecutionDate)
      }
    }

    const defenceEvent = standingEvent('DEFENCE')
    // Only the latest verdict is relevant
    const verdictAppealDate = defendant.verdicts?.[0]?.appealDate

    // Unlike the review decision, the verdict date needs no check against the
    // record: withdrawing the defendant's appeal clears the date in the same
    // transaction that writes the withdrawal, so a date that is there is a
    // standing appeal. It is also what puts the case on this list, so a row
    // that ignored it would be listed with nobody named.
    if (defenceEvent || verdictAppealDate) {
      hasDefenceAppeal = true

      const defenceDate = verdictAppealDate ?? defenceEvent?.created

      if (defenceDate) {
        defenceDates.push(defenceDate)
      }
    }
  }

  if (!hasProsecutionAppeal && !hasDefenceAppeal) {
    return undefined
  }

  const dates = [...prosecutionDates, ...defenceDates]

  return {
    isProsecutionAppeal: hasProsecutionAppeal,
    // The verdict was appealed when the first appeal was filed, whoever filed
    // it and regarding whichever defendant.
    appealDate:
      dates.length > 0
        ? new Date(Math.min(...dates.map((date) => date.getTime())))
        : undefined,
  }
}

const verdictAppealSummaryIncludes: CaseIncludes = {
  defendants: {
    attributes: ['indictmentReviewDecision'],
    includes: {
      eventLogs: { attributes: ['created', 'eventType'] },
      verdicts: { attributes: ['appealDate'] },
    },
  },
  verdictAppealCase: {
    attributes: [],
    includes: {
      appealEventLogs: {
        attributes: ['eventType', 'defendantId', 'userRole', 'created'],
      },
    },
  },
}

// The prosecutor at the public prosecutor's office assigned to argue the
// appeal - not the district prosecutor who brought the case, nor the one who
// read the verdict over.
const appealProsecutor: CaseTableCellGenerator<StringValue> = {
  includes: { appealProsecutor: { attributes: ['name'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const name = c.appealProsecutor?.name

    if (!name) {
      return generateCell()
    }

    return generateCell({ str: name }, name)
  },
}

// Both sides may appeal the same verdict, and the list has one row per case,
// so the prosecution takes precedence when both have - as on the court of
// appeals' own list.
const verdictAppealAppellantTag: CaseTableCellGenerator<TagValue> = {
  includes: verdictAppealSummaryIncludes,
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    const summary = getVerdictAppealSummary(c)

    if (!summary) {
      return generateCell()
    }

    return summary.isProsecutionAppeal
      ? generateCell({ color: 'blue', text: 'Ákæruvald' }, 'A')
      : generateCell({ color: 'rose', text: 'Ákærði' }, 'B')
  },
}

const verdictAppealDate: CaseTableCellGenerator<StringValue> = {
  includes: verdictAppealSummaryIncludes,
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> =>
    generateDate(getVerdictAppealSummary(c)?.appealDate),
}

const verdictAppealProgressTags: Record<
  VerdictAppealProgress,
  { tag: TagValue; sortValue: string }
> = {
  NEW: { tag: { color: 'purple', text: 'Nýtt' }, sortValue: 'A' },
  SENT: { tag: { color: 'purple', text: 'Sent' }, sortValue: 'B' },
  RECEIVED: { tag: { color: 'blueberry', text: 'Móttekið' }, sortValue: 'C' },
  STATEMENT_DEADLINES: {
    tag: { color: 'blue', text: 'Frestir' },
    sortValue: 'D',
  },
  SCHEDULED: { tag: { color: 'mint', text: 'Á dagskrá' }, sortValue: 'E' },
  POSTPONED: { tag: { color: 'purple', text: 'Frestað' }, sortValue: 'F' },
  UNDER_ADVISEMENT: {
    tag: { color: 'mint', text: 'Dómtekið' },
    sortValue: 'G',
  },
  COMPLETED: { tag: { color: 'darkerBlue', text: 'Lokið' }, sortValue: 'H' },
}

const verdictAppealProgressIncludes: CaseIncludes = {
  verdictAppealCase: {
    attributes: ['appealState', 'verdictAppealStatus', 'appealCaseNumber'],
    includes: {
      sentAppealSummonses: { attributes: [] },
      courtSessions: { attributes: ['sessionDate'] },
      statementDeadlines: { attributes: ['deadline'] },
    },
  },
}

const generateVerdictAppealProgress = (
  appeal: CaseTableRowCase['appeal'],
): CaseTableCell<TagValue> => {
  const progress = appeal
    ? getVerdictAppealProgress(appeal, new Date())
    : undefined

  if (!progress) {
    return generateCell()
  }

  const { tag, sortValue } = verdictAppealProgressTags[progress]

  return generateCell(tag, sortValue)
}

// How far the appeal has come: the status the court of appeals has recorded,
// and until it has, what can be read off the appeal. A confirmed appeal stays
// on "Dómtekið" until its outcome is released, and is "Lokið" once it is
// completed. "Nýtt" until the appeal has been sent to the court of appeals.
// Empty for a withdrawn appeal and for a verdict appealed before appeal cases
// were kept.
const verdictAppealProgress: CaseTableCellGenerator<TagValue> = {
  includes: verdictAppealProgressIncludes,
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> =>
    generateVerdictAppealProgress(c.appeal),
}

// The two columns below are for a list whose rows are about the case while its
// verdict is under appeal - see expandCasesWithDefendantsUnderVerdictAppeal.
// The appeal sits beside the row rather than being what the row is about, so
// they read it from there: the court of appeals' number once it has given one,
// and how far the appeal has come. A row without a verdict appeal - a fine
// appealed as a ruling, a verdict appealed before appeal cases were kept - has
// no progress to show, and keeps the number of its case-level appeal, as
// caseNumber shows it.
const caseNumberUnderVerdictAppeal: CaseTableCellGenerator<StringGroupValue> = {
  ...caseNumber,
  includes: {
    ...caseNumber.includes,
    verdictAppealCase: { attributes: ['appealCaseNumber'] },
  },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<StringGroupValue> =>
    generateCaseNumber(
      c,
      user,
      c.verdictAppeal?.appealCaseNumber ?? c.appeal?.appealCaseNumber ?? '',
    ),
}

const verdictAppealProgressUnderVerdictAppeal: CaseTableCellGenerator<TagValue> =
  {
    includes: verdictAppealProgressIncludes,
    generate: (c: CaseTableRowCase): CaseTableCell<TagValue> =>
      generateVerdictAppealProgress(c.verdictAppeal),
  }

// The session the court of appeals holds next - or held last, while the status
// it has recorded says it is still calling sessions - and "Frestað" for an
// appeal it has postponed.
const verdictAppealCourtSession: CaseTableCellGenerator<StringGroupValue> = {
  includes: {
    verdictAppealCase: {
      attributes: ['appealState', 'verdictAppealStatus'],
      includes: {
        courtSessions: { attributes: ['sessionType', 'sessionDate'] },
      },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringGroupValue> => {
    const session = c.appeal
      ? currentAppealCourtSession(c.appeal, new Date())
      : undefined

    if (session === 'POSTPONED') {
      // Sorted after every dated session, as the district court's postponed
      // cases are.
      return generateCell({ strList: ['Frestað'] }, '999999999999')
    }

    const datePart = formatDate(session?.sessionDate, 'EEE d. MMMM yyyy')
    const timePart = formatDate(session?.sessionDate, 'HH:mm')
    const sortValue = formatDate(session?.sessionDate, 'yyyyMMddHHmm')

    if (!session || !datePart || !timePart || !sortValue) {
      return generateCell()
    }

    return generateCell(
      {
        strList: [
          appealCourtSessionTypeNames[session.sessionType],
          `${capitalize(datePart)} kl. ${timePart}`,
        ],
      },
      sortValue,
    )
  },
}

const created: CaseTableCellGenerator<StringValue> = {
  attributes: ['created'],
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> =>
    generateDate(c.created),
}

const prosecutor: CaseTableCellGenerator<StringValue> = {
  includes: { prosecutor: { attributes: ['name'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const prosecutor = c.prosecutor
    if (!prosecutor) {
      return generateCell()
    }

    return generateCell({ str: prosecutor.name }, prosecutor.name)
  },
}

const prosecutorInitials: CaseTableCellGenerator<StringValue> = {
  includes: { prosecutor: { attributes: ['name'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const prosecutor = c.prosecutor
    if (!prosecutor) {
      return generateCell()
    }

    const initials = getInitials(prosecutor.name)
    if (!initials) {
      return generateCell()
    }

    return generateCell({ str: initials }, initials)
  },
}

const validFromTo: CaseTableCellGenerator<StringValue> = {
  attributes: [
    'type',
    'state',
    'initialRulingDate',
    'rulingDate',
    'validToDate',
  ],
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    if (!isRestrictionCase(c.type) || c.state !== CaseState.ACCEPTED) {
      return generateCell()
    }

    const endDate = generateDate(c.validToDate)

    if (!endDate.value) {
      return generateCell()
    }

    const startDate = generateDate(c.initialRulingDate ?? c.rulingDate)

    if (!startDate.value) {
      return endDate
    }

    return generateCell(
      { str: `${startDate.value.str} - ${endDate.value.str}` },
      `${endDate.sortValue}${startDate.sortValue}`,
    )
  },
}

const caseSentToCourtDate: CaseTableCellGenerator<StringValue> = {
  includes: { eventLogs: { attributes: ['created', 'eventType'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const caseSentToCourtDate = EventLog.getEventLogDateByEventType(
      [EventType.CASE_SENT_TO_COURT, EventType.INDICTMENT_CONFIRMED],
      c.eventLogs,
    )

    return generateDate(caseSentToCourtDate)
  },
}

const rulingDate: CaseTableCellGenerator<StringValue> = {
  attributes: ['rulingDate'],
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> =>
    generateDate(c.rulingDate),
}

const arraignmentDate: CaseTableCellGenerator<StringGroupValue> = {
  attributes: ['requestedCourtDate'],
  includes: { dateLogs: { attributes: ['date', 'dateType'] } },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<StringGroupValue> => {
    let courtDate = getRequestCaseArraignmentDate(c)
    let prefix = ''

    if (!courtDate && isDistrictCourtUser(user)) {
      courtDate = c.requestedCourtDate
      prefix = 'ÓE '
    }

    const datePart = formatDate(courtDate, 'EEE d. MMMM yyyy')
    const sortValue = formatDate(courtDate, 'yyyyMMddHHmm')

    if (!datePart || !sortValue) {
      // No date part, so we return undefined
      return generateCell()
    }

    const timePart = formatDate(courtDate, 'HH:mm')

    if (!timePart) {
      // This should never happen, but if it does, we return the court date only
      return generateCell(
        { strList: [`${prefix}${capitalize(datePart)}`] },
        sortValue,
      )
    }

    return generateCell(
      { strList: [`${prefix}${capitalize(datePart)}`, `kl. ${timePart}`] },
      sortValue,
    )
  },
}

const indictmentArraignmentDate: CaseTableCellGenerator<StringGroupValue> = {
  attributes: ['courtSessionType', 'indictmentDecision'],
  includes: { dateLogs: { attributes: ['date', 'dateType'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<StringGroupValue> => {
    if (c.indictmentDecision === IndictmentDecision.POSTPONING) {
      return generateCell({ strList: ['Frestað'] }, '999999999999')
    }

    const courtDate = getIndictmentCourtDate(c)

    const datePart = formatDate(courtDate, 'EEE d. MMMM yyyy')
    const sortValue = formatDate(courtDate, 'yyyyMMddHHmm')

    if (!datePart || !sortValue || !c.courtSessionType) {
      // No date part, so we return undefined
      return generateCell()
    }
    const courtSessionType = courtSessionTypeNames[c.courtSessionType]

    const timePart = formatDate(courtDate, 'HH:mm')

    if (!timePart) {
      // This should never happen, but if it does, we return the court date only
      return generateCell(
        { strList: [courtSessionType, `${capitalize(datePart)}`] },
        sortValue,
      )
    }

    return generateCell(
      {
        strList: [courtSessionType, `${capitalize(datePart)} kl. ${timePart}`],
      },
      sortValue,
    )
  },
}

const rulingType: CaseTableCellGenerator<TagValue> = {
  attributes: ['indictmentRulingDecision'],
  includes: {
    defendants: {
      attributes: [],
      includes: {
        verdicts: {
          attributes: [
            'isDefaultJudgement',
            'isAcquittedByPublicProsecutionOffice',
          ],
        },
        appealVerdicts: {
          attributes: ['isAcquittedByPublicProsecutionOffice'],
        },
      },
    },
    verdictAppealCase: {
      attributes: ['appealState'],
      includes: {
        appealEventLogs: {
          attributes: ['eventType', 'defendantId', 'userRole', 'created'],
        },
      },
    },
  },
  generate: (c: CaseTableRowCase, user: TUser): CaseTableCell<TagValue> => {
    switch (c.indictmentRulingDecision) {
      case CaseIndictmentRulingDecision.FINE:
        return generateCell(
          { color: 'darkerBlue', text: 'Viðurlagaákvörðun' },
          'Viðurlagaákvörðun',
        )
      case CaseIndictmentRulingDecision.RULING: {
        const defendant = c.defendants?.[0]

        if (
          isPublicProsecutionOfficeUser(user) &&
          defendant &&
          // The record on the verdict that counts for the defendant: the
          // court of appeals verdict once it is in effect, else the latest
          // district court verdict.
          isAcquittedOnVerdictInEffect({
            verdictAppealCase: c.completedVerdictAppeal,
            defendantId: defendant.id,
            isDistrictVerdictAcquitted:
              defendant.verdicts?.[0]?.isAcquittedByPublicProsecutionOffice,
            isAppealVerdictAcquitted:
              defendant.appealVerdicts?.[0]
                ?.isAcquittedByPublicProsecutionOffice,
          })
        ) {
          return generateCell(
            { color: 'mint', text: 'Sýknudómur' },
            'Sýknudómur',
          )
        }

        const defaultJudgementTag = generateDefaultJudgementTag(c)

        if (!defaultJudgementTag) {
          return generateCell({ color: 'darkerBlue', text: 'Dómur' }, 'Dómur')
        }

        return generateCell(defaultJudgementTag, 'Útivistardómur')
      }
      default:
        return generateCell()
    }
  },
}

const punishmentType: CaseTableCellGenerator<TagValue> = {
  includes: { defendants: { attributes: ['punishmentType'] } },
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    if (
      !c.defendants ||
      c.defendants.length === 0 ||
      !c.defendants[0].punishmentType
    ) {
      return generateCell()
    }

    const punishmentType = c.defendants[0].punishmentType

    const getPunishmentTypeLabel = () => {
      switch (punishmentType) {
        case PunishmentType.IMPRISONMENT:
          return 'Óskb.'
        case PunishmentType.PROBATION:
          return 'Skb.'
        case PunishmentType.FINE:
          return 'Sekt'
        case PunishmentType.INDICTMENT_RULING_DECISION_FINE:
          return 'VL'
        case PunishmentType.SIGNED_FINE_INVITATION:
          return 'ÁS'
        case PunishmentType.OTHER:
          return 'Annað'
        default:
          return 'Óþekkt'
      }
    }

    const label = getPunishmentTypeLabel()

    return generateCell({ color: 'red', text: label }, label)
  },
}

const prisonAdminReceivalDate: CaseTableCellGenerator<StringValue> = {
  includes: {
    defendants: {
      attributes: [],
      includes: { eventLogs: { attributes: ['created', 'eventType'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    if (!c.defendants || c.defendants.length === 0) {
      return generateCell()
    }

    const dateOpened = DefendantEventLog.getEventLogDateByEventType(
      DefendantEventType.OPENED_BY_PRISON_ADMIN,
      c.defendants[0].eventLogs,
    )

    return generateDate(dateOpened)
  },
}

const prisonAdminState: CaseTableCellGenerator<TagValue> = {
  includes: {
    defendants: {
      attributes: [],
      includes: { eventLogs: { attributes: ['created', 'eventType'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    if (!c.defendants || c.defendants.length === 0) {
      return generateCell({ color: 'red', text: 'Óþekkt' }, 'C') // This should never happen
    }

    const dateOpened = DefendantEventLog.getEventLogDateByEventType(
      DefendantEventType.OPENED_BY_PRISON_ADMIN,
      c.defendants[0].eventLogs,
    )

    if (dateOpened) {
      return generateCell({ color: 'blue', text: 'Móttekið' }, 'B')
    }

    return generateCell({ color: 'purple', text: 'Nýtt' }, 'A')
  },
}

const indictmentAppealDeadline: CaseTableCellGenerator<StringValue> = {
  attributes: ['rulingDate', 'indictmentRulingDecision'],
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    if (!c.rulingDate) {
      return generateCell()
    }

    const { deadlineDate } = getIndictmentAppealDeadline({
      baseDate: c.rulingDate,
      isFine: c.indictmentRulingDecision === CaseIndictmentRulingDecision.FINE,
    })

    return generateDate(deadlineDate)
  },
}

const subpoenaServiceState: CaseTableCellGenerator<TagValue> = {
  attributes: ['rulingDate', 'indictmentRulingDecision'],
  includes: {
    defendants: {
      attributes: [],
      includes: {
        verdicts: { attributes: ['serviceRequirement', 'serviceDate'] },
      },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<TagValue> => {
    if (c.indictmentRulingDecision !== CaseIndictmentRulingDecision.RULING) {
      return generateCell()
    }

    const verdictInfo: VerdictInfo[] | undefined = c.defendants?.map((d) => ({
      canAppealVerdict: true,
      serviceDate: getDefendantServiceDate({
        // Only the latest verdict is relevant
        verdict: d.verdicts?.[0],
        fallbackDate: c.rulingDate,
      }),
    }))

    const {
      isVerdictViewedByAllRequiredDefendants,
      hasVerdictAppealDeadlineExpiredForAll,
    } = getIndictmentVerdictAppealDeadlineStatus(verdictInfo, false)

    if (!isVerdictViewedByAllRequiredDefendants) {
      return generateCell({ color: 'red', text: 'Óbirt' }, 'A')
    }

    if (hasVerdictAppealDeadlineExpiredForAll) {
      return generateCell({ color: 'mint', text: 'Frestur liðinn' }, 'B')
    }

    return generateCell({ color: 'blue', text: 'Á fresti' }, 'C')
  },
}

const indictmentReviewer: CaseTableCellGenerator<StringValue> = {
  includes: {
    defendants: { attributes: [] },
    indictmentReviewer: { attributes: ['name'] },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    const indictmentReviewerName = c.indictmentReviewer?.name.trim()

    if (!indictmentReviewerName) {
      return generateCell()
    }

    return generateCell({ str: indictmentReviewerName }, indictmentReviewerName)
  },
}

const sentToPrisonAdminDate: CaseTableCellGenerator<StringValue> = {
  includes: {
    defendants: {
      attributes: [],
      includes: { eventLogs: { attributes: ['created', 'eventType'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    if (!c.defendants) {
      return generateCell()
    }

    const dateSent = c.defendants.reduce<Date | undefined>((firstSent, d) => {
      const dateSent = DefendantEventLog.getEventLogDateByEventType(
        DefendantEventType.SENT_TO_PRISON_ADMIN,
        d.eventLogs,
      )

      if (dateSent && (!firstSent || firstSent > dateSent)) {
        return dateSent
      }

      return firstSent
    }, undefined)

    return generateDate(dateSent)
  },
}

const closedWithoutEnforcementDate: CaseTableCellGenerator<StringValue> = {
  includes: {
    defendants: {
      attributes: [],
      includes: { eventLogs: { attributes: ['created', 'eventType'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<StringValue> => {
    if (!c.defendants) {
      return generateCell()
    }

    const dateClosed = c.defendants.reduce<Date | undefined>(
      (firstClosed, d) => {
        const dateClosed = DefendantEventLog.getEventLogDateByEventType(
          DefendantEventType.CLOSED_WITHOUT_ENFORCEMENT,
          d.eventLogs,
        )

        if (dateClosed && (!firstClosed || firstClosed > dateClosed)) {
          return dateClosed
        }

        return firstClosed
      },
      undefined,
    )

    return generateDate(dateClosed)
  },
}

const indictmentRulingDecision: CaseTableCellGenerator<
  TagValue | TagGroupValue
> = {
  attributes: ['state', 'indictmentRulingDecision'],
  includes: {
    defendants: {
      attributes: [],
      includes: { verdicts: { attributes: ['isDefaultJudgement'] } },
    },
    appealCase: {
      attributes: [
        'appealState',
        'appealCaseNumber',
        'appealReceivedByCourtDate',
        'appealRulingDecision',
      ],
    },
    rulingOrderAppealCases: {
      attributes: [
        'appealState',
        'appealCaseNumber',
        'appealReceivedByCourtDate',
        'appealRulingDecision',
      ],
    },
  },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<TagValue | TagGroupValue> =>
    completedIndictmentCaseStates.includes(c.state)
      ? generateIndictmentRulingDecisionTag(c, user)
      : generateCell(),
}

// Used on tables with a separate appeal state column to avoid showing the
// appeal state twice
const indictmentRulingDecisionWithoutAppealState: CaseTableCellGenerator<
  TagValue | TagGroupValue
> = {
  attributes: ['state', 'indictmentRulingDecision'],
  includes: {
    defendants: {
      attributes: [],
      includes: { verdicts: { attributes: ['isDefaultJudgement'] } },
    },
  },
  generate: (
    c: CaseTableRowCase,
    user: TUser,
  ): CaseTableCell<TagValue | TagGroupValue> =>
    completedIndictmentCaseStates.includes(c.state)
      ? generateIndictmentRulingDecisionTag(c, user, false)
      : generateCell(),
}

const indictmentReviewDecision: CaseTableCellGenerator<TagGroupValue> = {
  attributes: ['indictmentRulingDecision'],
  includes: {
    defendants: {
      attributes: ['indictmentReviewDecision'],
      includes: { verdicts: { attributes: ['appealDate'] } },
    },
  },
  generate: (c: CaseTableRowCase): CaseTableCell<TagGroupValue> => {
    const hasIndictmentReviewDecision = c.defendants?.some(
      (d) => d.indictmentReviewDecision,
    )

    const firstTag = {
      color: 'darkerBlue',
      text: hasIndictmentReviewDecision
        ? c.defendants?.some(
            (d) =>
              d.indictmentReviewDecision ===
              IndictmentCaseReviewDecision.APPEAL,
          )
          ? c.indictmentRulingDecision === CaseIndictmentRulingDecision.FINE
            ? 'Kæra'
            : 'Áfrýja'
          : 'Una'
        : 'Í yfirlestri',
    }

    const defendantAppealed = c.defendants?.some(
      // Only the latest verdict is relevant
      (d) => d.verdicts?.[0]?.appealDate,
    )

    const secondTag = defendantAppealed
      ? { color: 'red', text: 'Ákærði áfrýjar' }
      : undefined

    const sortValue = secondTag
      ? `${firstTag.text}${secondTag.text}`
      : firstTag.text

    return generateCell({ firstTag, secondTag }, sortValue)
  },
}

// The four columns below belong to a list that holds cases that come back from
// the court of appeals beside cases that never went there - see
// caseNumberAfterVerdictAppeal. A row that carries a completed verdict appeal
// is about the court of appeals' conclusion, so these columns answer from the
// appeal; every other row answers as the column it stands in for.
//
// Each fetches the appeal state itself: the row only carries the appeal if the
// state says it is completed.

// Whether the court of appeals concluded with a judgment or a ruling.
const rulingTypeAfterVerdictAppeal: CaseTableCellGenerator<TagValue> = {
  ...rulingType,
  includes: {
    ...rulingType.includes,
    verdictAppealCase: {
      ...rulingType.includes?.verdictAppealCase,
      attributes: ['appealState', 'appealRulingType'],
    },
  },
  generate: (c: CaseTableRowCase, user: TUser): CaseTableCell<TagValue> => {
    if (!c.completedVerdictAppeal) {
      return rulingType.generate(c, user)
    }

    switch (c.completedVerdictAppeal.appealRulingType) {
      case AppealRulingType.VERDICT:
        return generateCell({ color: 'darkerBlue', text: 'Dómur' }, 'Dómur')
      case AppealRulingType.RULING:
        return generateCell(
          { color: 'blueberry', text: 'Úrskurður' },
          'Úrskurður',
        )
      default:
        return generateCell()
    }
  },
}

// Service of the court of appeals' conclusion is not recorded yet. The service
// of the district court verdict is not shown in its place: it would read as
// the service of the conclusion the row is about.
const subpoenaServiceStateAfterVerdictAppeal: CaseTableCellGenerator<TagValue> =
  {
    ...subpoenaServiceState,
    includes: {
      ...subpoenaServiceState.includes,
      verdictAppealCase: { attributes: ['appealState'] },
    },
    generate: (c: CaseTableRowCase, user: TUser): CaseTableCell<TagValue> =>
      c.completedVerdictAppeal
        ? generateCell()
        : subpoenaServiceState.generate(c, user),
  }

// The prosecutor who argued the appeal reviews the court of appeals'
// conclusion, not the one who read the district court verdict over.
const indictmentReviewerAfterVerdictAppeal: CaseTableCellGenerator<StringValue> =
  {
    ...indictmentReviewer,
    includes: {
      ...indictmentReviewer.includes,
      ...appealProsecutor.includes,
      verdictAppealCase: { attributes: ['appealState'] },
    },
    generate: (c: CaseTableRowCase, user: TUser): CaseTableCell<StringValue> =>
      c.completedVerdictAppeal
        ? appealProsecutor.generate(c, user)
        : indictmentReviewer.generate(c, user),
  }

// The prosecution's deadline to take a position on the court of appeals'
// conclusion: the appeal window counted from the date the court recorded for
// its conclusion.
const indictmentAppealDeadlineAfterVerdictAppeal: CaseTableCellGenerator<StringValue> =
  {
    ...indictmentAppealDeadline,
    includes: {
      ...indictmentAppealDeadline.includes,
      verdictAppealCase: { attributes: ['appealState', 'appealRulingDate'] },
    },
    generate: (
      c: CaseTableRowCase,
      user: TUser,
    ): CaseTableCell<StringValue> => {
      if (!c.completedVerdictAppeal) {
        return indictmentAppealDeadline.generate(c, user)
      }

      const { appealRulingDate } = c.completedVerdictAppeal

      if (!appealRulingDate) {
        return generateCell()
      }

      const { deadlineDate } = getIndictmentAppealDeadline({
        baseDate: new Date(appealRulingDate),
        isFine: false,
      })

      return generateDate(deadlineDate)
    },
  }

export const caseTableCellGenerators: Record<
  CaseTableColumnKey,
  CaseTableCellGenerator<CaseTableCellValue>
> = {
  caseNumber,
  defendants,
  caseType,
  appealCaseType,
  appealState,
  courtOfAppealsHead,
  created,
  prosecutor,
  prosecutorInitials,
  validFromTo,
  rulingDate,
  requestCaseState,
  appealCaseState,
  rulingType,
  punishmentType,
  prisonAdminReceivalDate,
  prisonAdminState,
  indictmentAppealDeadline,
  subpoenaServiceState,
  indictmentReviewer,
  sentToPrisonAdminDate,
  closedWithoutEnforcementDate,
  indictmentReviewDecision,
  caseSentToCourtDate,
  arraignmentDate,
  indictmentCaseState,
  indictmentArraignmentDate,
  indictmentRulingDecision,
  indictmentRulingDecisionWithoutAppealState,
  // The district court's ruling date, which the verdict appeal lists show under
  // a title of their own.
  districtCourtRulingDate: rulingDate,
  verdictAppealCaseNumber,
  latestAppealCaseNumber,
  caseNumberAfterVerdictAppeal,
  rulingTypeAfterVerdictAppeal,
  subpoenaServiceStateAfterVerdictAppeal,
  indictmentReviewerAfterVerdictAppeal,
  indictmentAppealDeadlineAfterVerdictAppeal,
  caseNumberUnderVerdictAppeal,
  verdictAppealProgressUnderVerdictAppeal,
  verdictAppealAppellant,
  verdictAppealState,
  verdictAppealHead,
  verdictAppealCompletedDate,
  verdictAppealResult,
  verdictAppealRulingDate,
  verdictAppealRulingType,
  appealProsecutor,
  verdictAppealAppellantTag,
  verdictAppealDate,
  verdictAppealProgress,
  verdictAppealCourtSession,
}
