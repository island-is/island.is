import { Transaction } from 'sequelize'

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'

import { type Logger, LOGGER_PROVIDER } from '@island.is/logging'
import { type ConfigType } from '@island.is/nest/config'

import { capitalize, formatDate } from '@island.is/judicial-system/formatters'
import { MessageType } from '@island.is/judicial-system/message'
import type { User } from '@island.is/judicial-system/types'
import {
  AppealCaseNotificationType,
  AppealCaseState,
  AppealCaseTransition,
  AppealCaseType,
  AppealEventType,
  AppealOrigin,
  canDefendantAppealVerdict,
  CaseAppealDecision,
  CaseFileCategory,
  CaseFileState,
  CaseIndictmentRulingDecision,
  CaseOrigin,
  findAppealStatementDeadline,
  getAppealJudgeUserIds,
  hasAllAppealJudges,
  hasFiledAppealStatement,
  IndictmentCaseNotificationType,
  isCompletedCase,
  isDefenceUser,
  isDefenderOfRequestCaseDefendant,
  isIndictmentCase,
  isProsecutionUser,
  isPublicProsecutionOfficeUser,
  isPublicProsecutionUser,
  isSameAppealBench,
  isSameAppealStatementParty,
  isStoredVerdictAppealRulingPdf,
  isVerdictAppealConfirmed,
  verdictAppealDeclarationFileCategories,
  VerdictAppealStatus,
} from '@island.is/judicial-system/types'

import { nowFactory } from '../../factories'
import { queueMessagesAfterCommit } from '../../middleware'
import { canUserAccessCase } from '../case/filters/case.filter'
import { FileService } from '../file'
import {
  AppealCase,
  AppealCaseJudgeRepositoryService,
  AppealCaseRepositoryService,
  AppealDecisionRepositoryService,
  AppealEventLogRepositoryService,
  Case,
  CaseRepositoryService,
  CivilClaimant,
  CreateAppealCase,
  Defendant,
  DefendantRepositoryService,
  UpdateAppealCase,
  UpdateDefendant,
  VerdictRepositoryService,
} from '../repository'
import { getLatestVerdict } from '../verdict/getLatestVerdict'
import { validateVerdictAppealUpdate } from '../verdict/verdict.helpers'
import { CreateAppealCaseDto } from './dto/createAppealCase.dto'
import { UpdateAppealCaseDto } from './dto/updateAppealCase.dto'
import {
  AppealTransitionResult,
  transitionAppealCase,
} from './state/appealCase.state'
import { appealCaseModuleConfig } from './appealCase.config'
import {
  changedLockedCompletedVerdictAppealFields,
  changesConfirmedVerdictAppealOutcome,
  findUserRulingOrderAppealDecision,
  getRequestCaseLevelAppealInfo,
  hasStandingVerdictAppeal,
  isInCourtRulingOrderAppeal,
  isVerdictAppealOver,
  resolveDefenceParties,
  standingVerdictAppellants,
  userRulingOrderAppealDecisions,
  type VerdictAppellantSide,
} from './appealCase.helpers'

// What a verdict appeal is filed with, beyond the case and the user. A defender
// appealing in the system supplies the defendant only; the public prosecution
// office registering an appeal that arrived by letter or email also supplies
// when it was filed and by which defender.
export type VerdictAppealRequest = Pick<
  CreateAppealCaseDto,
  | 'defendantId'
  | 'appealDate'
  | 'appealDefenderName'
  | 'appealDefenderNationalId'
  | 'appealDefenderEmail'
  | 'appealDefenderPhoneNumber'
>

@Injectable()
export class AppealCaseService {
  constructor(
    private readonly appealCaseRepositoryService: AppealCaseRepositoryService,
    private readonly appealCaseJudgeRepositoryService: AppealCaseJudgeRepositoryService,
    @Inject(forwardRef(() => CaseRepositoryService))
    private readonly caseRepositoryService: CaseRepositoryService,
    private readonly appealEventLogRepositoryService: AppealEventLogRepositoryService,
    private readonly appealDecisionRepositoryService: AppealDecisionRepositoryService,
    private readonly verdictRepositoryService: VerdictRepositoryService,
    private readonly defendantRepositoryService: DefendantRepositoryService,
    @Inject(forwardRef(() => FileService))
    private readonly fileService: FileService,
    @Inject(appealCaseModuleConfig.KEY)
    private readonly config: ConfigType<typeof appealCaseModuleConfig>,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  // Writes appeal event-log rows with an actor snapshot of who performed the
  // event. Defenders are not system users, so userId is null and
  // national_id/name identify them (plus the defence party); for
  // prosecution/court users the system user id is stored. A defence user who
  // represents several parties gets one row per party. Shared by
  // registerAppellant and createEventLog.
  private async writeEventLog(
    theCase: Case,
    appealCase: AppealCase,
    eventType: AppealEventType,
    user: User,
    transaction: Transaction,
  ): Promise<void> {
    const parties = isDefenceUser(user)
      ? resolveDefenceParties(theCase, user.nationalId)
      : []
    // Prosecution and request-case collective defence carry no party, but still
    // get a single event row.
    const partyRows = parties.length > 0 ? parties : [{}]

    await this.writeEventLogRows(
      theCase,
      appealCase,
      eventType,
      user,
      partyRows,
      transaction,
    )
  }

  // Writes one appeal event-log row per given party. Callers decide which
  // parties an event applies to: writeEventLog to every party the user
  // represents (an appeal / statement covers all of them), the withdrawal flow
  // to only the parties actually being withdrawn. An act of the court of
  // appeals itself - completing a verdict appeal - names no party and is
  // written as a single row without one.
  private async writeEventLogRows(
    theCase: Case,
    appealCase: AppealCase,
    eventType: AppealEventType,
    user: User,
    partyRows: { defendantId?: string; civilClaimantId?: string }[],
    transaction: Transaction,
  ): Promise<void> {
    const isDefence = isDefenceUser(user)

    await Promise.all(
      partyRows.map((party) =>
        this.appealEventLogRepositoryService.create(
          {
            caseId: theCase.id,
            appealCaseId: appealCase.id,
            eventType,
            // An APPEALED event written here is a party appealing outside the
            // court record; in-court APPEALED events are built by
            // buildInCourtAppealedEvent instead. No other event has an origin,
            // whether a party's or the court of appeals' own APPEAL_COMPLETED.
            appealOrigin:
              eventType === AppealEventType.APPEALED
                ? AppealOrigin.OUT_OF_COURT
                : undefined,
            userRole: user.role,
            userId: isDefence ? undefined : user.id,
            ...party,
            nationalId: user.nationalId,
            userName: user.name,
            userTitle: user.title,
            institutionName: user.institution?.name,
          },
          { transaction },
        ),
      ),
    )
  }

  // True iff the user's party recorded an in-court ACCEPT ("unir úrskurðinum")
  // for this ruling order. Such a party has waived its right to appeal it, so an
  // out-of-court appeal from it must be rejected.
  private hasAcceptedRulingOrderInCourt(
    theCase: Case,
    rulingFileId: string,
    user: User,
  ): boolean {
    return (
      findUserRulingOrderAppealDecision(theCase, rulingFileId, user)
        ?.decision === CaseAppealDecision.ACCEPT
    )
  }

  // Records an APPEALED event for an out-of-court appeal - the appellant source
  // now that the legacy postponed-date / appealed-by columns are gone. In-court
  // appeals are recorded by the appeal_decision rows instead and never reach
  // here. Unlike createEventLog it dispatches no notification - the appeal
  // notification is queued separately by the caller
  // (addMessagesFor[RulingOrder]AppealedCaseToQueue).
  private registerAppellant(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
    transaction: Transaction,
  ): Promise<void> {
    return this.writeEventLog(
      theCase,
      appealCase,
      AppealEventType.APPEALED,
      user,
      transaction,
    )
  }

  // An appeal case is fully assigned once it has an assistant and a complete
  // bench of judges.
  private allAppealRolesAssigned(
    appealAssistantId: string | undefined,
    appealJudgeIds: string[],
  ): boolean {
    return (
      Boolean(appealAssistantId) &&
      hasAllAppealJudges({
        appealJudges: appealJudgeIds.map((userId) => ({ userId })),
      })
    )
  }

  private addMessagesForAppealedCaseToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
    fileCategories: CaseFileCategory[],
  ): void {
    // If case was appealed in court we don't need to send these messages. The
    // in-court stance is on the case-level appeal_decision rows (ruling_file_id
    // null) now that the accused/prosecutor appeal decision columns are gone.
    const appealedInCourt = theCase.appealDecisions?.some(
      (decision) =>
        !decision.rulingFileId &&
        decision.decision === CaseAppealDecision.APPEAL,
    )
    if (appealedInCourt) {
      return
    }

    for (const caseFile of theCase.caseFiles ?? []) {
      if (
        !caseFile.rulingFileId &&
        caseFile.state === CaseFileState.STORED_IN_RVG &&
        caseFile.isKeyAccessible &&
        caseFile.category &&
        fileCategories.includes(caseFile.category)
      ) {
        queueMessagesAfterCommit({
          type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
          user,
          caseId: theCase.id,
          elementId: caseFile.id,
        })
      }
    }

    queueMessagesAfterCommit({
      type: MessageType.APPEAL_CASE_NOTIFICATION,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
      body: { type: AppealCaseNotificationType.APPEAL_TO_COURT_OF_APPEALS },
    })
  }

  private addMessagesForRulingOrderAppealedCaseToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    let fileCategories: CaseFileCategory[]

    if (isProsecutionUser(user)) {
      fileCategories = [
        CaseFileCategory.PROSECUTOR_APPEAL_BRIEF,
        CaseFileCategory.PROSECUTOR_APPEAL_BRIEF_CASE_FILE,
      ]
    } else if (isDefenceUser(user)) {
      fileCategories = [
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE,
      ]
    } else {
      // Should never happen
      fileCategories = []
    }

    for (const caseFile of theCase.caseFiles ?? []) {
      if (
        appealCase.rulingFileId === caseFile.rulingFileId &&
        caseFile.state === CaseFileState.STORED_IN_RVG &&
        caseFile.isKeyAccessible &&
        caseFile.category &&
        fileCategories.includes(caseFile.category)
      ) {
        queueMessagesAfterCommit({
          type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
          user,
          caseId: theCase.id,
          elementId: caseFile.id,
        })
      }
    }

    queueMessagesAfterCommit({
      type: MessageType.APPEAL_CASE_NOTIFICATION,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
      body: { type: AppealCaseNotificationType.APPEAL_TO_COURT_OF_APPEALS },
    })
  }

  private addMessagesForReceivedAppealCaseToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    queueMessagesAfterCommit({
      type: MessageType.APPEAL_CASE_NOTIFICATION,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
      body: { type: AppealCaseNotificationType.APPEAL_RECEIVED_BY_COURT },
    })
  }

  private addMessagesForCompletedAppealCaseToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    for (const caseFile of theCase.caseFiles ?? []) {
      if (
        appealCase.rulingFileId === caseFile.rulingFileId &&
        caseFile.state === CaseFileState.STORED_IN_RVG &&
        caseFile.isKeyAccessible &&
        caseFile.category &&
        caseFile.category === CaseFileCategory.APPEAL_RULING
      ) {
        queueMessagesAfterCommit({
          type: MessageType.DELIVERY_TO_COURT_CASE_FILE,
          user,
          caseId: theCase.id,
          elementId: caseFile.id,
        })
      }
    }

    queueMessagesAfterCommit(
      {
        type: MessageType.APPEAL_CASE_NOTIFICATION,
        user,
        caseId: theCase.id,
        elementId: appealCase.id,
        body: { type: AppealCaseNotificationType.APPEAL_COMPLETED },
      },
      {
        type: MessageType.DELIVERY_TO_COURT_OF_APPEALS_CONCLUSION,
        user,
        caseId: theCase.id,
        elementId: appealCase.id,
      },
    )

    if (theCase.origin === CaseOrigin.LOKE) {
      queueMessagesAfterCommit({
        type: MessageType.DELIVERY_TO_POLICE_APPEAL,
        user,
        caseId: theCase.id,
        elementId: appealCase.id,
      })
    }
  }

  private addMessagesForAppealStatementToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    queueMessagesAfterCommit({
      type: MessageType.APPEAL_CASE_NOTIFICATION,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
      body: { type: AppealCaseNotificationType.APPEAL_STATEMENT },
    })
  }

  private addMessagesForAppealWithdrawnToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    queueMessagesAfterCommit({
      type: MessageType.APPEAL_CASE_NOTIFICATION,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
      body: { type: AppealCaseNotificationType.APPEAL_WITHDRAWN },
    })
  }

  private addMessagesForNewAppealCaseNumberToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    for (const caseFile of theCase.caseFiles ?? []) {
      if (
        caseFile.isKeyAccessible &&
        caseFile.category &&
        [
          CaseFileCategory.PROSECUTOR_APPEAL_STATEMENT,
          CaseFileCategory.DEFENDANT_APPEAL_STATEMENT,
          CaseFileCategory.PROSECUTOR_APPEAL_STATEMENT_CASE_FILE,
          CaseFileCategory.DEFENDANT_APPEAL_STATEMENT_CASE_FILE,
          CaseFileCategory.PROSECUTOR_APPEAL_CASE_FILE,
          CaseFileCategory.DEFENDANT_APPEAL_CASE_FILE,
        ].includes(caseFile.category)
      ) {
        queueMessagesAfterCommit({
          type: MessageType.DELIVERY_TO_COURT_OF_APPEALS_CASE_FILE,
          user,
          caseId: theCase.id,
          elementId: [appealCase.id, caseFile.id],
        })
      }
    }

    queueMessagesAfterCommit({
      type: MessageType.DELIVERY_TO_COURT_OF_APPEALS_RECEIVED_DATE,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
    })

    if (
      this.allAppealRolesAssigned(
        appealCase.appealAssistantId,
        getAppealJudgeUserIds(appealCase),
      )
    ) {
      this.addMessagesForAssignedAppealRolesToQueue(theCase, appealCase, user)
    }
  }

  private addMessagesForAssignedAppealRolesToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    queueMessagesAfterCommit({
      type: MessageType.DELIVERY_TO_COURT_OF_APPEALS_ASSIGNED_ROLES,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
    })
  }

  // The ids of the users in the appeal roles (assistant + judges).
  private getAssignedAppealUserIds(
    appealAssistantId: string | undefined,
    appealJudgeIds: string[],
  ): string[] {
    return [appealAssistantId, ...appealJudgeIds].filter((id): id is string =>
      Boolean(id),
    )
  }

  private addMessagesForAppealJudgesAssignedToQueue(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
    userIds: string[],
  ): void {
    queueMessagesAfterCommit({
      type: MessageType.APPEAL_CASE_NOTIFICATION,
      user,
      caseId: theCase.id,
      elementId: appealCase.id,
      body: {
        type: AppealCaseNotificationType.APPEAL_JUDGES_ASSIGNED,
        userIds,
      },
    })
  }

  async create(
    theCase: Case,
    user: User,
    rulingFileId: string | undefined,
    transaction: Transaction,
    verdictAppeal?: VerdictAppealRequest,
  ): Promise<AppealCase> {
    this.logger.debug(`Creating appeal case for case ${theCase.id}`)

    if (verdictAppeal) {
      return this.createVerdictAppeal(theCase, user, verdictAppeal, transaction)
    }

    if (rulingFileId) {
      return this.createRulingOrderAppeal(
        theCase,
        user,
        rulingFileId,
        transaction,
      )
    }

    if (
      isIndictmentCase(theCase.type) &&
      theCase.indictmentRulingDecision !==
        CaseIndictmentRulingDecision.DISMISSAL
    ) {
      throw new ForbiddenException(
        'Only dismissed indictment cases can be appealed',
      )
    }

    if (!isIndictmentCase(theCase.type)) {
      this.verifyRequestCaseAppeal(theCase, user)
    }

    const appealCaseData: CreateAppealCase = {
      appealType: AppealCaseType.RULING,
      appealState: AppealCaseState.APPEALED,
      // An appeal filed out-of-court happens now - in-court appeals get
      // the ruling date instead (see case.service update on completion)
      appealDate: nowFactory(),
    }

    let fileCategories: CaseFileCategory[]

    if (isProsecutionUser(user)) {
      fileCategories = [
        CaseFileCategory.PROSECUTOR_APPEAL_BRIEF,
        CaseFileCategory.PROSECUTOR_APPEAL_BRIEF_CASE_FILE,
      ]
    } else if (isDefenceUser(user)) {
      fileCategories = [
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE,
      ]
    } else {
      throw new ForbiddenException(
        `Current user cannot appeal a ${theCase.type} case`,
      )
    }

    const appealCase = await this.appealCaseRepositoryService.create(
      theCase.id,
      appealCaseData,
      { transaction },
    )

    await this.registerAppellant(theCase, appealCase, user, transaction)

    this.addMessagesForAppealedCaseToQueue(
      theCase,
      appealCase,
      user,
      fileCategories,
    )

    return appealCase
  }

  // The conditions for appealing the ruling of a request case outside the
  // court record. They are the ones the case payload reports as
  // canProsecutorAppeal / canDefenderAppeal, which the web offers the appeal
  // action on, plus who the appellant is. The defence of a request case appeals
  // collectively, so any defender of a defendant on the case may file. The
  // appeal deadline is deliberately not among them: a late appeal is accepted
  // and its admissibility is for the court of appeals to decide.
  private verifyRequestCaseAppeal(theCase: Case, user: User): void {
    const isProsecutionAppeal = isProsecutionUser(user)

    if (!isProsecutionAppeal && !this.isRequestCaseDefender(theCase, user)) {
      throw new ForbiddenException(
        `Only the prosecution or a defender of a defendant can appeal the ruling of case ${theCase.id}`,
      )
    }

    if (
      !isCompletedCase(theCase.state) ||
      !theCase.rulingDate ||
      theCase.isCompletedWithoutRuling
    ) {
      throw new ForbiddenException(
        'Only a completed case with a ruling can be appealed',
      )
    }

    // One appeal per case, whatever became of it - a withdrawn or completed
    // appeal is not followed by a new one.
    if (theCase.appealCase) {
      throw new ConflictException(
        `The ruling of case ${theCase.id} has already been appealed`,
      )
    }

    const { canProsecutorAppeal, canDefenderAppeal } =
      getRequestCaseLevelAppealInfo(theCase)

    if (!(isProsecutionAppeal ? canProsecutorAppeal : canDefenderAppeal)) {
      throw new ForbiddenException(
        "The appealing side's decision in court does not allow an appeal of the ruling",
      )
    }
  }

  private isRequestCaseDefender(theCase: Case, user: User): boolean {
    return (
      isDefenceUser(user) &&
      isDefenderOfRequestCaseDefendant(user.nationalId, theCase.defendants)
    )
  }

  private async createRulingOrderAppeal(
    theCase: Case,
    user: User,
    rulingFileId: string,
    transaction: Transaction,
  ): Promise<AppealCase> {
    if (!isIndictmentCase(theCase.type)) {
      throw new ForbiddenException(
        'Only indictment cases support ruling-order appeals',
      )
    }

    if (isCompletedCase(theCase.state)) {
      throw new ForbiddenException(
        'Ruling orders cannot be appealed after the case has completed',
      )
    }

    const caseFile = theCase.caseFiles?.find((f) => f.id === rulingFileId)

    if (!caseFile) {
      throw new NotFoundException(
        `Case file ${rulingFileId} of case ${theCase.id} does not exist`,
      )
    }

    if (caseFile.category !== CaseFileCategory.COURT_INDICTMENT_RULING_ORDER) {
      throw new BadRequestException(
        'The selected file is not a court indictment ruling order',
      )
    }

    if (!isProsecutionUser(user) && !isDefenceUser(user)) {
      throw new ForbiddenException(
        `Current user cannot appeal a ruling order on a ${theCase.type} case`,
      )
    }

    if (this.hasAcceptedRulingOrderInCourt(theCase, rulingFileId, user)) {
      throw new ForbiddenException(
        'A party that accepted the ruling order in court cannot appeal it',
      )
    }

    const appealCaseData: CreateAppealCase = {
      appealType: AppealCaseType.RULING,
      appealState: AppealCaseState.APPEALED,
      rulingFileId,
      // An appeal filed out-of-court happens now - in-court appeals get
      // the court session end time instead
      appealDate: nowFactory(),
    }

    const appealCase = await this.appealCaseRepositoryService.create(
      theCase.id,
      appealCaseData,
      {
        transaction,
      },
    )

    await this.registerAppellant(theCase, appealCase, user, transaction)

    this.addMessagesForRulingOrderAppealedCaseToQueue(theCase, appealCase, user)

    return appealCase
  }

  // Who is filing a verdict appeal, and for which side. The defendant's
  // confirmed defender and the public prosecution office both file the
  // defendant's appeal - the office on a letter that reached it outside the
  // system - while the public prosecution reviewer files the prosecution's
  // appeal of the verdict regarding that defendant. Each is per defendant.
  private verdictAppealActor(
    user: User,
  ):
    | { actor: 'DEFENDER' | 'OFFICE'; side: 'DEFENCE' }
    | { actor: 'REVIEWER'; side: 'PROSECUTION' } {
    if (isDefenceUser(user)) {
      return { actor: 'DEFENDER', side: 'DEFENCE' }
    }

    if (isPublicProsecutionOfficeUser(user)) {
      return { actor: 'OFFICE', side: 'DEFENCE' }
    }

    if (isPublicProsecutionUser(user)) {
      return { actor: 'REVIEWER', side: 'PROSECUTION' }
    }

    throw new ForbiddenException(
      'Only a defence user, the public prosecution office or the public prosecution can appeal a verdict',
    )
  }

  // A verdict appeal is filed for one specific defendant rather than every
  // party the lawyer represents - the action lives on that defendant's card,
  // and two defendants of the same defender can appeal on different days or
  // not at all - so resolveDefenceParties is deliberately not used.
  //
  // Three ways in. The defendant's confirmed defender appeals in the system:
  // the legal act itself, so every condition is checked hard. The public
  // prosecution office registers an appeal that reached it outside the system
  // (a letter, typically from a new defender): it acts for the defendant, so it
  // is not held to being their defender, and it records an act that already
  // happened, so the appeal date is the filing's and the deadline is not
  // enforced. The public prosecution reviewer appeals the verdict regarding a
  // defendant on the prosecution's behalf: the decision confirmed on the
  // review page is the appeal, the deadline is theirs to judge (confirmed on
  // that page), and nothing about the defendant's own appeal - the service
  // state, the mirror on the verdict, the appeal defender - applies.
  private async createVerdictAppeal(
    theCase: Case,
    user: User,
    request: VerdictAppealRequest,
    transaction: Transaction,
  ): Promise<AppealCase> {
    const { actor, side } = this.verdictAppealActor(user)
    const isRegisteredByProsecutionOffice = actor === 'OFFICE'
    const isProsecutionAppeal = actor === 'REVIEWER'

    if (isProsecutionAppeal && theCase.indictmentReviewerId !== user.id) {
      throw new ForbiddenException(
        'Only the reviewer assigned to the case can appeal a verdict for the prosecution',
      )
    }

    const { defendantId } = request

    if (!defendantId) {
      throw new BadRequestException(
        'A verdict appeal must name the defendant it is filed for',
      )
    }

    const defendant = theCase.defendants?.find((d) => d.id === defendantId)

    if (!defendant) {
      throw new NotFoundException(
        `Defendant ${defendantId} of case ${theCase.id} does not exist`,
      )
    }

    if (
      actor === 'DEFENDER' &&
      !Defendant.isConfirmedDefenderOfDefendant(user.nationalId, [defendant])
    ) {
      throw new ForbiddenException(
        `Current user is not the confirmed defender of defendant ${defendantId}`,
      )
    }

    if (
      !isIndictmentCase(theCase.type) ||
      !isCompletedCase(theCase.state) ||
      theCase.indictmentRulingDecision !== CaseIndictmentRulingDecision.RULING
    ) {
      throw new ForbiddenException(
        'Only a completed indictment case that ended in a verdict can be appealed',
      )
    }

    // Prefer the newest verdict when a corrected ruling created a replacement.
    const verdict = getLatestVerdict(defendant.verdicts)

    if (!verdict) {
      throw new ForbiddenException(
        `Defendant ${defendantId} has no verdict to appeal`,
      )
    }

    // The defendant's appeal covers the útivistardómur (reopened rather than
    // appealed) and the service state: the defendant must have been made aware
    // of the verdict. The prosecution's right to appeal depends on neither.
    if (!isProsecutionAppeal && !canDefendantAppealVerdict(verdict)) {
      throw new ForbiddenException(
        `The verdict of defendant ${defendantId} cannot be appealed`,
      )
    }

    // The deadline is hard for a defender appealing in the system: the filing
    // is the legal act. The public prosecution office registers an appeal that
    // already happened, possibly after the deadline - late bookkeeping of a
    // timely appeal, or a genuinely late one - and its screen confirms the
    // latter with the user, the same way its appeal date picker did before. The
    // reviewer's deadline runs from the ruling date and the review page
    // confirms a late decision the same way.
    if (actor === 'DEFENDER') {
      validateVerdictAppealUpdate({
        caseId: theCase.id,
        indictmentRulingDecision: theCase.indictmentRulingDecision,
        rulingDate: theCase.rulingDate,
        verdict,
      })
    }

    // verdict.appealDate mirrors the defendant's own appeal only.
    if (side === 'DEFENCE' && verdict.appealDate) {
      throw new ForbiddenException(
        `The verdict of defendant ${defendantId} has already been appealed`,
      )
    }

    const appealedAt = isRegisteredByProsecutionOffice
      ? this.registeredVerdictAppealDate(request.appealDate)
      : nowFactory()

    // One Landsréttur case per district court case, whoever the appellants are:
    // the first defendant to appeal creates it and later ones join it, each
    // adding their own APPEALED event and their own declaration files.
    //
    // Locking the case row first is what makes that safe. Two defenders filing
    // at once would otherwise both find no appeal case and both create one;
    // under READ COMMITTED neither sees the other's uncommitted row. The second
    // transaction blocks here instead, and then reads the row the first
    // committed. The unique index on (case_id, ruling_file_id) - NULLS NOT
    // DISTINCT, so it holds for the null ruling file of a case-level appeal - is
    // the backstop, not the mechanism: it would turn the race into a failed
    // appeal rather than a joined one.
    await this.lockCaseForVerdictAppeal(theCase, user, actor, transaction)

    const existingAppealCase =
      await this.appealCaseRepositoryService.findVerdictAppealByCaseId(
        theCase.id,
        { transaction },
      )

    // The appealDate check above reads the case as it was loaded before the
    // transaction, so it cannot see an appeal filed in the meantime - two
    // requests for the same defendant, a double-clicked filing being the easy
    // way there, would both pass it. This is the same question asked again under
    // the lock, against what the appeal case actually records - and for the
    // prosecution, which has no mirror, it is the only check.
    if (existingAppealCase) {
      // Once the court of appeals has received the case the prosecution's
      // decision is made; a late change is not a matter for this system.
      if (
        isProsecutionAppeal &&
        existingAppealCase.appealState !== AppealCaseState.APPEALED &&
        existingAppealCase.appealState !== AppealCaseState.WITHDRAWN
      ) {
        throw new ForbiddenException(
          'The verdict appeal has been received by the court of appeals',
        )
      }

      const appealEventLogs =
        await this.appealEventLogRepositoryService.findAllForAppealCase(
          existingAppealCase.id,
          { transaction },
        )

      if (hasStandingVerdictAppeal({ appealEventLogs }, defendantId, side)) {
        throw new ForbiddenException(
          `The verdict of defendant ${defendantId} has already been appealed`,
        )
      }
    }

    let appealCase =
      existingAppealCase ??
      (await this.appealCaseRepositoryService.create(
        theCase.id,
        {
          appealType: AppealCaseType.VERDICT,
          appealState: AppealCaseState.APPEALED,
          appealDate: appealedAt,
        },
        { transaction },
      ))

    // A defendant may appeal again within the deadline after every appellant had
    // withdrawn, which left this shared appeal case WITHDRAWN. It is the same
    // Landsréttur case coming back to life rather than a new one, so it returns
    // to APPEALED - otherwise it would stand withdrawn while carrying a standing
    // appellant. Only from WITHDRAWN: once Landsréttur has received the appeal a
    // late appellant is its own problem, and must not reset the state under it.
    if (existingAppealCase?.appealState === AppealCaseState.WITHDRAWN) {
      appealCase = await this.appealCaseRepositoryService.update(
        existingAppealCase.id,
        {
          appealState: AppealCaseState.APPEALED,
          appealDate: appealedAt,
        },
        { transaction },
      )
    }

    await this.writeEventLogRows(
      theCase,
      appealCase,
      AppealEventType.APPEALED,
      user,
      [{ defendantId }],
      transaction,
    )

    if (isRegisteredByProsecutionOffice) {
      await this.recordAppealDefender(
        theCase,
        defendantId,
        request,
        transaction,
      )
    }

    // AppealCase is the source of truth for who appealed; verdict.appealDate is
    // kept as a one-way mirror of the *defendant's* appeal so the public
    // prosecution office's existing screen keeps working untouched. It mirrors
    // when *this* defendant appealed, which is not the appeal case's own
    // appealDate for a defendant joining an appeal someone else filed - that
    // screen shows the date per defendant. The prosecution's appeal is read
    // from the event log alone.
    if (side === 'DEFENCE') {
      await this.verdictRepositoryService.update(
        theCase.id,
        defendantId,
        verdict.id,
        { appealDate: appealedAt },
        { transaction },
      )
    }

    // The public prosecution is told when a defender files an appeal through the
    // portal, and only then: an appeal the office registered itself is one it
    // already knows about, and the prosecution's own appeal needs no telling.
    if (actor === 'DEFENDER') {
      queueMessagesAfterCommit({
        type: MessageType.NOTIFICATION,
        user,
        caseId: theCase.id,
        body: {
          type: IndictmentCaseNotificationType.INDICTMENT_VERDICT_APPEALED,
        },
      })
    }

    return appealCase
  }

  // Locks the case row for a verdict appeal action. The reviewer's authority
  // comes from the case's reviewer assignment, which the guard read before the
  // transaction; locking the row *as* the case assigned to this reviewer makes
  // the check and the lock one statement, so a reassignment committed in the
  // meantime fails the lock instead of slipping past a stale snapshot.
  private async lockCaseForVerdictAppeal(
    theCase: Case,
    user: User,
    actor: 'DEFENDER' | 'OFFICE' | 'REVIEWER',
    transaction: Transaction,
  ): Promise<void> {
    const locked =
      actor === 'REVIEWER'
        ? await this.caseRepositoryService.lockByIdForUpdate(
            theCase.id,
            transaction,
            { id: theCase.id, indictmentReviewerId: user.id },
          )
        : await this.caseRepositoryService.lockByIdForUpdate(
            theCase.id,
            transaction,
          )

    if (!locked) {
      throw new ForbiddenException(
        actor === 'REVIEWER'
          ? 'Only the reviewer assigned to the case can act on a verdict appeal for the prosecution'
          : `Case ${theCase.id} does not exist`,
      )
    }
  }

  // The date the public prosecution office registers is the one on the filing
  // it received, which cannot be in the future. Anything else about it - a
  // filing after the deadline in particular - is for the office to judge.
  //
  // The DTO declares a Date, but the validation pipe does not transform the
  // body, so what arrives is whatever the client sent - an ISO string from the
  // web. Read it as a date here rather than trust the declared type.
  private registeredVerdictAppealDate(
    appealDate: Date | string | undefined,
  ): Date {
    if (!appealDate) {
      throw new BadRequestException(
        'Registering a verdict appeal must state when it was filed',
      )
    }

    const date = new Date(appealDate)

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(
        `${appealDate} is not a date a verdict appeal can have been filed on`,
      )
    }

    if (date.getTime() > nowFactory().getTime()) {
      throw new BadRequestException(
        'A verdict appeal cannot have been filed in the future',
      )
    }

    return date
  }

  // Records which defender filed the appeal the public prosecution office is
  // registering. Information only - the defender of record is untouched and
  // nothing grants the appeal defender access; that follows once the court of
  // appeals confirms them.
  private async recordAppealDefender(
    theCase: Case,
    defendantId: string,
    request: VerdictAppealRequest,
    transaction: Transaction,
  ): Promise<void> {
    const supplied = [
      request.appealDefenderName,
      request.appealDefenderNationalId,
      request.appealDefenderEmail,
      request.appealDefenderPhoneNumber,
    ]

    if (supplied.every((value) => value === undefined)) {
      return
    }

    // The supplied fields describe one person, so the ones left out are
    // cleared rather than kept from whoever was recorded before - Sequelize
    // skips undefined, so the clearing has to be explicit. A new appeal
    // defender is also a new person for the court of appeals to confirm,
    // whatever it had decided about the previous one.
    const appealDefender: UpdateDefendant = {
      appealDefenderName: request.appealDefenderName ?? null,
      appealDefenderNationalId: request.appealDefenderNationalId ?? null,
      appealDefenderEmail: request.appealDefenderEmail ?? null,
      appealDefenderPhoneNumber: request.appealDefenderPhoneNumber ?? null,
      isAppealDefenderConfirmed: false,
    }

    await this.defendantRepositoryService.update(
      theCase.id,
      defendantId,
      appealDefender,
      { transaction },
    )
  }

  // The appeal defender belongs to the appeal concerning that defendant.
  // Cleared once no appeal for them remains on either side — kept while a
  // prosecution appeal against them still stands after a defence withdrawal.
  private async clearAppealDefender(
    theCase: Case,
    defendantId: string,
    transaction: Transaction,
  ): Promise<void> {
    await this.defendantRepositoryService.update(
      theCase.id,
      defendantId,
      {
        appealDefenderName: null,
        appealDefenderNationalId: null,
        appealDefenderEmail: null,
        appealDefenderPhoneNumber: null,
        isAppealDefenderConfirmed: null,
      },
      { transaction },
    )
  }

  async update(
    theCase: Case,
    appealCase: AppealCase,
    update: UpdateAppealCaseDto,
    user: User,
    transaction: Transaction,
  ): Promise<AppealCase> {
    this.logger.debug(
      `Updating appeal case ${appealCase.id} of case ${theCase.id}`,
    )

    if (
      update.appealRulingType &&
      appealCase.appealType !== AppealCaseType.VERDICT
    ) {
      throw new BadRequestException(
        `Appeal case ${appealCase.id} is not a verdict appeal and has no ruling type`,
      )
    }

    if (
      update.verdictAppealStatus &&
      appealCase.appealType !== AppealCaseType.VERDICT
    ) {
      throw new BadRequestException(
        `Appeal case ${appealCase.id} is not a verdict appeal and has no verdict appeal status`,
      )
    }

    // The date an appeal ended is never cleared: a completed appeal and the
    // stamp on its ruling document both rest on it.
    if (update.appealRulingDate === null) {
      throw new BadRequestException(
        `The ruling date of appeal case ${appealCase.id} cannot be cleared`,
      )
    }

    // A ruling appeal is dated when it is completed; only the court of
    // appeals' conclusion of a verdict appeal is dated by the court itself.
    if (
      update.appealRulingDate !== undefined &&
      appealCase.appealType !== AppealCaseType.VERDICT
    ) {
      throw new BadRequestException(
        `Appeal case ${appealCase.id} is not a verdict appeal and its ruling date is set when it is completed`,
      )
    }

    // A completed verdict appeal is over: its outcome has been released to
    // everyone, and nothing more is delivered or notified for it. Its record
    // is frozen - the outcome, and the court's case number, bench and
    // assistant under which it was decided - before anything is written or
    // queued.
    if (
      appealCase.appealType === AppealCaseType.VERDICT &&
      appealCase.appealState === AppealCaseState.COMPLETED
    ) {
      const changedLockedFields = changedLockedCompletedVerdictAppealFields(
        appealCase,
        update,
      )

      if (changedLockedFields.length > 0) {
        throw new ForbiddenException(
          `Completed verdict appeal ${
            appealCase.id
          } cannot be changed (${changedLockedFields.join(', ')})`,
        )
      }
    }

    // The bench is not a column: it is replaced as rows, below.
    const { appealJudgeIds, ...columnUpdate } = update
    const data: UpdateAppealCase = { ...columnUpdate }

    if (update.appealRulingModifiedHistory) {
      const existingHistory = appealCase.appealRulingModifiedHistory
        ? `${appealCase.appealRulingModifiedHistory}\n\n`
        : ''
      const today = capitalize(formatDate(nowFactory(), 'PPPPp'))
      data.appealRulingModifiedHistory = `${existingHistory}${today} - ${user.name} ${user.title}\n\n${update.appealRulingModifiedHistory}`
    }

    // Verdict appeals cannot use RECEIVE_APPEAL yet, but assigning the CoA
    // case number still queues the same "móttaka" robot mail as kærumál.
    // Stamp the received date here so that mail is not sent with null.
    if (
      update.appealCaseNumber &&
      update.appealCaseNumber !== appealCase.appealCaseNumber &&
      !appealCase.appealReceivedByCourtDate
    ) {
      data.appealReceivedByCourtDate = nowFactory()
    }

    // The court of appeals confirmed a verdict appeal with the outcome on
    // record then, so a change to it has the appeal confirmed again. It goes
    // back to APPEALED in the same write, with everything recorded kept.
    // Nothing is announced: the outcome was never released.
    const takesConfirmationBack =
      appealCase.appealType === AppealCaseType.VERDICT &&
      appealCase.appealState === AppealCaseState.READY_TO_COMPLETE &&
      changesConfirmedVerdictAppealOutcome(appealCase, update)

    if (takesConfirmationBack) {
      const { appealCaseUpdate } = transitionAppealCase(
        AppealCaseTransition.UNMARK_APPEAL_READY_TO_COMPLETE,
        theCase,
        appealCase,
      )

      Object.assign(data, appealCaseUpdate)
    }

    let updatedAppealCase = appealCase

    // Sequelize reports an empty update as affecting no rows, which the
    // repository treats as a failure, so skip it when only the bench changes.
    const columnsChanged = Object.keys(data).length > 0

    if (columnsChanged) {
      await this.appealCaseRepositoryService.update(appealCase.id, data, {
        transaction,
      })
    }

    // An appeal whose confirmation is taken back is no longer confirmed, so
    // the stamped copy of its ruling document is not trusted either. That
    // covers a new date of conclusion, which the copy is stamped with. A
    // completed appeal keeps its copy: its outcome cannot change.
    if (takesConfirmationBack) {
      await this.fileService.invalidateVerdictAppealRulingConfirmation(
        theCase.id,
        transaction,
      )
    }

    // The api's list is nullable, so a null bench arrives as well as an
    // omitted one; neither is a change. An empty list clears the bench.
    const previousJudgeIds = getAppealJudgeUserIds(appealCase)
    const judgesChanged =
      Array.isArray(appealJudgeIds) &&
      !isSameAppealBench(appealJudgeIds, previousJudgeIds)
    const nextJudgeIds = judgesChanged ? appealJudgeIds : previousJudgeIds

    if (judgesChanged) {
      await this.appealCaseJudgeRepositoryService.replaceForAppealCase(
        appealCase.id,
        appealJudgeIds,
        { transaction },
      )
    }

    // The response carries the appeal case as stored: the bench in order and
    // the assistant as a user. The row the update returns has neither, only
    // the assistant's id.
    if (columnsChanged || judgesChanged) {
      const reloadedAppealCase =
        await this.appealCaseRepositoryService.findById(appealCase.id, {
          transaction,
        })

      if (!reloadedAppealCase) {
        throw new NotFoundException(
          `Appeal case ${appealCase.id} not found after updating it`,
        )
      }

      updatedAppealCase = reloadedAppealCase
    }

    const nextAssistantId =
      update.appealAssistantId ?? appealCase.appealAssistantId
    const assistantChanged = Boolean(
      update.appealAssistantId &&
        update.appealAssistantId !== appealCase.appealAssistantId,
    )

    if (
      update.appealCaseNumber &&
      update.appealCaseNumber !== appealCase.appealCaseNumber
    ) {
      // Queue messages for new appeal case number
      this.addMessagesForNewAppealCaseNumberToQueue(theCase, appealCase, user)
    } else if (
      appealCase.appealCaseNumber &&
      this.allAppealRolesAssigned(nextAssistantId, nextJudgeIds) &&
      (assistantChanged || judgesChanged)
    ) {
      // Queue messages for assigned roles
      this.addMessagesForAssignedAppealRolesToQueue(theCase, appealCase, user)
    }

    // Notify any users that are newly assigned to an appeal role, i.e. users
    // that were not already assigned to one of the roles before this update.
    const previouslyAssignedUserIds = this.getAssignedAppealUserIds(
      appealCase.appealAssistantId,
      previousJudgeIds,
    )
    const newlyAssignedUserIds = [
      ...new Set(
        this.getAssignedAppealUserIds(nextAssistantId, nextJudgeIds).filter(
          (id) => !previouslyAssignedUserIds.includes(id),
        ),
      ),
    ]

    if (newlyAssignedUserIds.length > 0) {
      this.addMessagesForAppealJudgesAssignedToQueue(
        theCase,
        appealCase,
        user,
        newlyAssignedUserIds,
      )
    }

    return updatedAppealCase
  }

  async createEventLog(
    theCase: Case,
    appealCase: AppealCase,
    eventType: AppealEventType,
    user: User,
    transaction: Transaction,
    party?: { defendantId?: string; civilClaimantId?: string },
  ): Promise<AppealCase> {
    this.logger.debug(
      `Recording appeal event ${eventType} for appeal case ${appealCase.id} of case ${theCase.id}`,
    )

    const requiresScopedParty =
      appealCase.appealType === AppealCaseType.VERDICT &&
      eventType === AppealEventType.APPEAL_STATEMENT_SENT

    // Party IDs select the single-party write path only for verdict-appeal
    // statements. Ruling-appeal statements stay collective (writeEventLog) —
    // a stray party ID must not shrink that write to one represented party.
    if (
      !requiresScopedParty &&
      (party?.defendantId || party?.civilClaimantId)
    ) {
      throw new BadRequestException(
        'defendantId and civilClaimantId are only allowed for verdict appeal statement events',
      )
    }

    // Verdict-appeal statements are per party. Require an explicit party so we
    // never fall back to writing one row for every party the defence user
    // represents. File create requires Landsréttur confirmation for these
    // categories — the event log must match that bar.
    if (requiresScopedParty) {
      if (!party?.defendantId && !party?.civilClaimantId) {
        throw new BadRequestException(
          'Verdict appeal statement events require defendantId or civilClaimantId',
        )
      }

      if (isVerdictAppealOver(appealCase)) {
        throw new BadRequestException(
          `Cannot record a statement for completed or withdrawn appeal case ${appealCase.id} of case ${theCase.id}`,
        )
      }

      const partyRow = this.resolveScopedDefenceParty(
        theCase,
        user,
        party ?? {},
      )

      const statementDeadline = findAppealStatementDeadline(
        appealCase.statementDeadlines,
        partyRow,
      )?.deadline

      if (!statementDeadline) {
        throw new BadRequestException(
          `No statement deadline for the party on appeal case ${appealCase.id} of case ${theCase.id}`,
        )
      }

      // An expired deadline still allows filing — the court may accept a late
      // statement; the deadline is informational for the portal, not a hard gate.

      if (hasFiledAppealStatement(appealCase.appealEventLogs, partyRow)) {
        throw new BadRequestException(
          `The party has already filed its statement in appeal case ${appealCase.id} of case ${theCase.id}`,
        )
      }

      const hasStatementFile = (theCase.caseFiles ?? []).some(
        (caseFile) =>
          caseFile.category ===
            CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT &&
          caseFile.state === CaseFileState.STORED_IN_RVG &&
          caseFile.isKeyAccessible &&
          (caseFile.rulingFileId ?? null) === null &&
          isSameAppealStatementParty(
            {
              defendantId: caseFile.defendantId,
              civilClaimantId: caseFile.civilClaimantId,
            },
            partyRow,
          ),
      )

      if (!hasStatementFile) {
        throw new BadRequestException(
          `No verdict appeal statement file for the party on appeal case ${appealCase.id} of case ${theCase.id}`,
        )
      }

      await this.writeEventLogRows(
        theCase,
        appealCase,
        eventType,
        user,
        [partyRow],
        transaction,
      )
    } else {
      // The defence of a request case is its defendants' defenders, the same
      // as for the appeal itself.
      if (
        !isIndictmentCase(theCase.type) &&
        isDefenceUser(user) &&
        !this.isRequestCaseDefender(theCase, user)
      ) {
        throw new ForbiddenException(
          `Only a defender of a defendant can record defence events on appeal case ${appealCase.id} of case ${theCase.id}`,
        )
      }

      await this.writeEventLog(
        theCase,
        appealCase,
        eventType,
        user,
        transaction,
      )
    }

    this.dispatchEventNotifications(eventType, theCase, appealCase, user)

    return appealCase
  }

  // Validates that the defence user is Landsréttur-confirmed for the named
  // party and returns a single party row for writeEventLogRows. Used only for
  // verdict-appeal statement events.
  private resolveScopedDefenceParty(
    theCase: Case,
    user: User,
    party: { defendantId?: string; civilClaimantId?: string },
  ): { defendantId?: string; civilClaimantId?: string } {
    if (party.defendantId && party.civilClaimantId) {
      throw new BadRequestException(
        'Provide either defendantId or civilClaimantId, not both',
      )
    }

    if (party.defendantId) {
      const defendant = theCase.defendants?.find(
        (d) => d.id === party.defendantId,
      )

      if (!defendant) {
        throw new BadRequestException(
          `Defendant ${party.defendantId} of case ${theCase.id} does not exist`,
        )
      }

      if (
        !Defendant.isConfirmedAppealDefenderOfDefendant(user.nationalId, [
          defendant,
        ])
      ) {
        throw new ForbiddenException(
          `Current user is not a confirmed appeal defender of defendant ${party.defendantId}`,
        )
      }

      return { defendantId: defendant.id }
    }

    if (party.civilClaimantId) {
      const civilClaimant = theCase.civilClaimants?.find(
        (c) => c.id === party.civilClaimantId,
      )

      if (!civilClaimant) {
        throw new BadRequestException(
          `Civil claimant ${party.civilClaimantId} of case ${theCase.id} does not exist`,
        )
      }

      if (
        !CivilClaimant.isConfirmedAppealSpokespersonOfCivilClaimant(
          user.nationalId,
          [civilClaimant],
        )
      ) {
        throw new ForbiddenException(
          `Current user is not a confirmed appeal spokesperson of civil claimant ${party.civilClaimantId}`,
        )
      }

      return { civilClaimantId: civilClaimant.id }
    }

    throw new BadRequestException('Missing defendantId or civilClaimantId')
  }

  // Side-effect dispatch keyed on eventType — mirror EventLogService's
  // eventToNotificationMap pattern.
  private dispatchEventNotifications(
    eventType: AppealEventType,
    theCase: Case,
    appealCase: AppealCase,
    user: User,
  ): void {
    switch (eventType) {
      case AppealEventType.APPEAL_STATEMENT_SENT:
        this.addMessagesForAppealStatementToQueue(theCase, appealCase, user)
        break
    }
  }

  async transition(
    theCase: Case,
    appealCase: AppealCase,
    transition: AppealCaseTransition,
    user: User,
    transaction: Transaction,
    defendantId?: string,
  ): Promise<AppealTransitionResult & { appealCase: AppealCase }> {
    // Taking a confirmation back follows from the court changing what it
    // confirmed, which the backend applies itself; no user requests it.
    if (transition === AppealCaseTransition.UNMARK_APPEAL_READY_TO_COMPLETE) {
      throw new ForbiddenException(
        `The appeal transition ${transition} cannot be requested`,
      )
    }

    // Withdrawing a verdict appeal is per defendant, the same way filing one is.
    if (
      transition === AppealCaseTransition.WITHDRAW_APPEAL &&
      appealCase.appealType === AppealCaseType.VERDICT
    ) {
      return this.withdrawVerdictAppeal(
        theCase,
        appealCase,
        defendantId,
        user,
        transaction,
      )
    }

    if (
      transition === AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE &&
      appealCase.appealType === AppealCaseType.VERDICT
    ) {
      return this.confirmVerdictAppeal(theCase, appealCase, transaction)
    }

    if (
      transition === AppealCaseTransition.COMPLETE_APPEAL &&
      appealCase.appealType === AppealCaseType.VERDICT
    ) {
      return this.releaseVerdictAppeal(theCase, appealCase, user, transaction)
    }

    // Withdrawing an in-court ruling-order appeal is per party: only the
    // withdrawing party's decision is marked, and the appeal case is not
    // withdrawn until every appealing party has withdrawn.
    if (
      transition === AppealCaseTransition.WITHDRAW_APPEAL &&
      appealCase.rulingFileId &&
      isInCourtRulingOrderAppeal(theCase, appealCase.rulingFileId)
    ) {
      return this.withdrawInCourtRulingOrderAppeal(
        theCase,
        appealCase,
        appealCase.rulingFileId,
        user,
        transaction,
      )
    }

    return this.applyTransition(
      theCase,
      appealCase,
      transition,
      user,
      transaction,
    )
  }

  // A defence user withdraws its in-court ruling-order appeal. Just as an appeal
  // is made for every party the lawyer represents, withdrawal covers all of them
  // at once: every represented party with a standing (APPEAL, not yet withdrawn)
  // decision for this ruling is withdrawn together. Each such decision row is
  // stamped with the server's withdrawal time (never the client's) and an
  // APPEAL_WITHDRAWN event records who did it, per withdrawn party. The appeal
  // stands - and no party is notified - until every appealing party has
  // withdrawn, at which point the appeal case itself is withdrawn (the existing
  // WITHDRAW_APPEAL transition).
  private async withdrawInCourtRulingOrderAppeal(
    theCase: Case,
    appealCase: AppealCase,
    rulingFileId: string,
    user: User,
    transaction: Transaction,
  ): Promise<AppealTransitionResult & { appealCase: AppealCase }> {
    const withdrawable = userRulingOrderAppealDecisions(
      theCase,
      rulingFileId,
      user,
    ).filter(
      (decision) =>
        decision.decision === CaseAppealDecision.APPEAL &&
        !decision.withdrawnDate,
    )

    if (withdrawable.length === 0) {
      throw new ForbiddenException(
        'Only a party that appealed this ruling in court and has not already withdrawn can withdraw the appeal',
      )
    }

    // Serialize concurrent withdrawals for this ruling. Two parties withdrawing
    // at once would otherwise each stamp only their own row and, under READ
    // COMMITTED, read a set that still shows the other party as not-withdrawn -
    // so both skip WITHDRAW_APPEAL and the appeal stands even though everyone
    // has withdrawn. Locking every party's row up front (in a consistent order,
    // before we write our own) forces the second transaction to block here and
    // then re-read the freshly committed set. The lock must precede the update:
    // taking it after would let each transaction hold a lock on its own updated
    // row and deadlock on the other's.
    await this.appealDecisionRepositoryService.lockAllForRuling(
      theCase.id,
      rulingFileId,
      { transaction },
    )

    const withdrawnDate = nowFactory()

    await Promise.all(
      withdrawable.map((decision) =>
        this.appealDecisionRepositoryService.update(
          decision.id,
          { withdrawnDate },
          { transaction },
        ),
      ),
    )

    // One APPEAL_WITHDRAWN event per party actually withdrawn - not per party the
    // user represents, since a represented party that accepted in court has no
    // appeal to withdraw.
    await this.writeEventLogRows(
      theCase,
      appealCase,
      AppealEventType.APPEAL_WITHDRAWN,
      user,
      withdrawable.map((decision) => ({
        defendantId: decision.defendantId ?? undefined,
        civilClaimantId: decision.civilClaimantId ?? undefined,
      })),
      transaction,
    )

    // The appeal stands until every party that appealed in court has withdrawn.
    const appealDecisions =
      await this.appealDecisionRepositoryService.findAllForRuling(
        theCase.id,
        rulingFileId,
        { transaction },
      )
    const allWithdrawn = appealDecisions
      .filter((d) => d.decision === CaseAppealDecision.APPEAL)
      .every((d) => d.withdrawnDate)

    if (allWithdrawn) {
      return this.applyTransition(
        theCase,
        appealCase,
        AppealCaseTransition.WITHDRAW_APPEAL,
        user,
        transaction,
      )
    }

    // No state change and no notification - the appeal still stands.
    return { caseUpdate: {}, appealCaseUpdate: {}, appealCase }
  }

  // A defence user withdraws the verdict appeal it filed for one of its defendants.
  // Only that defendant stops appealing: the appeal case stands until every
  // appellant has withdrawn, at which point it is withdrawn itself and the
  // notification goes out - the same shape as withdrawInCourtRulingOrderAppeal,
  // but keyed on the appeal event log rather than on appeal_decision rows, since
  // an out-of-court appellant has none.
  private async withdrawVerdictAppeal(
    theCase: Case,
    appealCase: AppealCase,
    defendantId: string | undefined,
    user: User,
    transaction: Transaction,
  ): Promise<AppealTransitionResult & { appealCase: AppealCase }> {
    // The same three actors as filing, each withdrawing their own side's appeal
    // for the defendant: the office on the defendant's behalf, so it is not held
    // to being their defender; the reviewer the prosecution's.
    const { actor, side } = this.verdictAppealActor(user)

    if (actor === 'REVIEWER' && theCase.indictmentReviewerId !== user.id) {
      throw new ForbiddenException(
        'Only the reviewer assigned to the case can withdraw a verdict appeal for the prosecution',
      )
    }

    if (!defendantId) {
      throw new BadRequestException(
        'Withdrawing a verdict appeal must name the defendant it is withdrawn for',
      )
    }

    const defendant = theCase.defendants?.find((d) => d.id === defendantId)

    if (!defendant) {
      throw new NotFoundException(
        `Defendant ${defendantId} of case ${theCase.id} does not exist`,
      )
    }

    if (
      actor === 'DEFENDER' &&
      !Defendant.isConfirmedDefenderOfDefendant(user.nationalId, [defendant]) &&
      !Defendant.isConfirmedAppealDefenderOfDefendant(user.nationalId, [
        defendant,
      ])
    ) {
      throw new ForbiddenException(
        `Current user is not the confirmed defender of defendant ${defendantId}`,
      )
    }

    // Serialize concurrent withdrawals on this case, for the same reason the
    // in-court withdrawal serializes them: two defenders withdrawing at once
    // would each write only their own event and then read a set that still shows
    // the other as standing, so neither would withdraw the appeal case and it
    // would stand with no appellants left. The second transaction blocks here
    // and re-reads the freshly committed events.
    await this.lockCaseForVerdictAppeal(theCase, user, actor, transaction)

    // The guard loaded the appeal case before the transaction, so the state is
    // read again under the lock.
    const lockedAppealCase = await this.appealCaseRepositoryService.findById(
      appealCase.id,
      { transaction },
    )

    // Once the court of appeals has received the case the prosecution's
    // decision is made.
    if (
      actor === 'REVIEWER' &&
      lockedAppealCase?.appealState !== AppealCaseState.APPEALED
    ) {
      throw new ForbiddenException(
        'The verdict appeal has been received by the court of appeals',
      )
    }

    // An appeal the court of appeals has confirmed or completed has nothing
    // left to withdraw, whoever else still stands as an appellant. The outcome
    // stays with the court until it is released, so the refusal does not say
    // why, nor tell a confirmed appeal from a completed one.
    if (isVerdictAppealConfirmed(lockedAppealCase)) {
      throw new ForbiddenException('The verdict appeal cannot be withdrawn')
    }

    const appealEventLogs =
      await this.appealEventLogRepositoryService.findAllForAppealCase(
        appealCase.id,
        { transaction },
      )

    const standingAppellants = standingVerdictAppellants({ appealEventLogs })
    const isWithdrawn = (appellant: {
      defendantId: string
      side: VerdictAppellantSide
    }) => appellant.defendantId === defendantId && appellant.side === side

    if (!standingAppellants.some(isWithdrawn)) {
      throw new ForbiddenException(
        side === 'PROSECUTION'
          ? `The prosecution has no standing appeal of the verdict of defendant ${defendantId} to withdraw`
          : `Defendant ${defendantId} has no standing appeal of the verdict to withdraw`,
      )
    }

    await this.writeEventLogRows(
      theCase,
      appealCase,
      AppealEventType.APPEAL_WITHDRAWN,
      user,
      [{ defendantId }],
      transaction,
    )

    // The appeal case stands while any appellant of either side stands.
    const remainingAppellants = standingAppellants.filter(
      (appellant) => !isWithdrawn(appellant),
    )

    // Drop the appeal appointment once nothing remains for this defendant —
    // including when the prosecution withdraws last after the defence already
    // did. Leaving it would keep granting the advocate access with no appeal.
    const defendantStillHasStandingAppeal = remainingAppellants.some(
      (appellant) => appellant.defendantId === defendantId,
    )

    if (!defendantStillHasStandingAppeal) {
      await this.clearAppealDefender(theCase, defendantId, transaction)
    }

    // The defendant's own appeal carries a mirror on the verdict and declaration
    // files; the prosecution's carries neither.
    if (side === 'DEFENCE') {
      // Clear the mirror on the verdict, so the public prosecution office's
      // screen stops showing this defendant as having appealed.
      const verdict = getLatestVerdict(defendant.verdicts)

      if (verdict) {
        await this.verdictRepositoryService.update(
          theCase.id,
          defendantId,
          verdict.id,
          { appealDate: null },
          { transaction },
        )
      }

      // Soft-delete this defendant's áfrýjunaryfirlýsing and accompanying files.
      // They are otherwise locked while a verdict appeal case exists, so leaving
      // them behind blocks a fresh appeal upload after withdrawal.
      const appealDeclarationFiles = (theCase.caseFiles ?? []).filter(
        (file) =>
          file.defendantId === defendantId &&
          file.category &&
          verdictAppealDeclarationFileCategories.includes(file.category),
      )

      for (const file of appealDeclarationFiles) {
        await this.fileService.deleteCaseFile(theCase, file, transaction)
      }
    }

    if (remainingAppellants.length === 0) {
      return this.applyTransition(
        theCase,
        appealCase,
        AppealCaseTransition.WITHDRAW_APPEAL,
        user,
        transaction,
      )
    }

    // The appeal still stands for the other appellants - no state change and no
    // notification.
    return { caseUpdate: {}, appealCaseUpdate: {}, appealCase }
  }

  // Everything about how a verdict appeal ended has to be on record both when
  // the court confirms it and when its outcome is released: the appeal has
  // been sent to the court, the court has given it a status of completed, the
  // outcome, whether it is a judgment or a ruling, the concluding words, the
  // date it ended and the document itself, stored as a PDF. The court can
  // still edit the record after confirming, so the release checks it again
  // rather than publish an empty or contradictory outcome.
  private assertVerdictAppealRecordComplete(
    theCase: Case,
    appealCase: AppealCase,
  ): void {
    // The court of appeals can reach the case through another appeal of it
    // while the public prosecution is still preparing this one.
    if (!appealCase.sentAppealSummonses?.length) {
      throw new ForbiddenException(
        `Verdict appeal ${appealCase.id} has not been sent to the court of appeals`,
      )
    }

    const hasRulingFile = (theCase.caseFiles ?? []).some(
      isStoredVerdictAppealRulingPdf,
    )

    if (
      appealCase.verdictAppealStatus !== VerdictAppealStatus.COMPLETED ||
      !appealCase.appealRulingDecision ||
      !appealCase.appealRulingType ||
      !appealCase.appealConclusion?.trim() ||
      !appealCase.appealRulingDate ||
      !hasRulingFile
    ) {
      throw new BadRequestException(
        `Verdict appeal ${appealCase.id} cannot be confirmed or completed before its status is completed and its outcome, ruling type, conclusion, date of conclusion and ruling document, a PDF, are in place`,
      )
    }
  }

  // The court of appeals confirms how a verdict appeal ended once its record
  // is complete. The date it ended is the court's own and is kept as entered.
  //
  // Nothing is announced. The outcome stays with the court until it is
  // released, so no message is queued and nothing is delivered - which is why
  // this does not go through applyTransition.
  private async confirmVerdictAppeal(
    theCase: Case,
    appealCase: AppealCase,
    transaction: Transaction,
  ): Promise<AppealTransitionResult & { appealCase: AppealCase }> {
    const { caseUpdate, appealCaseUpdate } = transitionAppealCase(
      AppealCaseTransition.MARK_APPEAL_READY_TO_COMPLETE,
      theCase,
      appealCase,
    )

    this.assertVerdictAppealRecordComplete(theCase, appealCase)

    this.logger.debug(
      `Confirming verdict appeal ${appealCase.id} of case ${theCase.id}`,
    )

    const updatedAppealCase = await this.appealCaseRepositoryService.update(
      appealCase.id,
      appealCaseUpdate,
      { transaction },
    )

    return { caseUpdate, appealCaseUpdate, appealCase: updatedAppealCase }
  }

  // A confirmed verdict appeal is completed when its outcome is released to
  // everyone who can open it. The state machine refuses it unless the court has
  // confirmed the appeal, the record is checked again since the court may have
  // edited it after confirming, and the date the court entered is kept. The
  // release is recorded as an event of the court, naming the user who made it.
  // It does not go through applyTransition, where completing an appeal
  // notifies the parties and delivers the ruling: the court's ruling document
  // stays with the court, so nothing is queued or delivered here.
  //
  // Completing one appeal and completing many come through here alike.
  private async releaseVerdictAppeal(
    theCase: Case,
    appealCase: AppealCase,
    user: User,
    transaction: Transaction,
  ): Promise<AppealTransitionResult & { appealCase: AppealCase }> {
    const { caseUpdate, appealCaseUpdate } = transitionAppealCase(
      AppealCaseTransition.COMPLETE_APPEAL,
      theCase,
      appealCase,
    )

    this.assertVerdictAppealRecordComplete(theCase, appealCase)

    this.logger.debug(
      `Completing verdict appeal ${appealCase.id} of case ${theCase.id}`,
    )

    const updatedAppealCase = await this.appealCaseRepositoryService.update(
      appealCase.id,
      appealCaseUpdate,
      { transaction },
    )

    await this.writeEventLogRows(
      theCase,
      appealCase,
      AppealEventType.APPEAL_COMPLETED,
      user,
      [{}],
      transaction,
    )

    await this.resetAppellantsPoliceSystemRegistration(
      theCase,
      appealCase,
      transaction,
    )

    return { caseUpdate, appealCaseUpdate, appealCase: updatedAppealCase }
  }

  // The public prosecutor's office registered the district court's verdict in
  // LÖKE for each defendant. Once the court of appeals releases its verdict,
  // the office has to register that one as well, so the registration is
  // cleared for every defendant whose appeal stood - on either side, but
  // once per defendant. Defendants who did not appeal keep theirs.
  private async resetAppellantsPoliceSystemRegistration(
    theCase: Case,
    appealCase: AppealCase,
    transaction: Transaction,
  ): Promise<void> {
    const defendantIds = [
      ...new Set(
        standingVerdictAppellants(appealCase).map(
          (appellant) => appellant.defendantId,
        ),
      ),
    ]

    for (const defendantId of defendantIds) {
      await this.defendantRepositoryService.update(
        theCase.id,
        defendantId,
        { publicProsecutorIsRegisteredInPoliceSystem: null },
        { transaction },
      )
    }
  }

  // The court of appeals completes many confirmed verdict appeals at once.
  // Each goes through releaseVerdictAppeal exactly as a single completion
  // does, and the request is all or nothing: anything refused - an appeal
  // that is missing, is not a verdict appeal, is on a case the user cannot
  // write, is not confirmed or has an incomplete record - throws, and the
  // transaction rolls back every appeal completed before it.
  //
  // The route names no case, so what the per-appeal route's guards do is done
  // here: the cases are read under FOR UPDATE and the user's write access to
  // each is checked. The locks are taken in the order the single route takes
  // them, case row before appeal row, and each kind in id order, so a bulk
  // completion and a single one on the same appeal wait for each other rather
  // than deadlock.
  async completeVerdictAppeals(
    appealCaseIds: string[],
    user: User,
    transaction: Transaction,
  ): Promise<{ theCase: Case; appealCase: AppealCase }[]> {
    // Ids are stored in lower case; a uuid sent in upper case names the same
    // appeal, and is matched and deduplicated as such.
    const ids = [...new Set(appealCaseIds.map((id) => id.toLowerCase()))].sort()

    this.logger.debug(`Completing verdict appeals ${ids}`)

    const found = await this.appealCaseRepositoryService.findByIds(ids, {
      transaction,
    })

    const missingIds = ids.filter((id) => !found.some((a) => a.id === id))

    if (missingIds.length > 0) {
      throw new NotFoundException(
        `Appeal cases ${missingIds.join(', ')} do not exist`,
      )
    }

    const notVerdictAppealIds = found
      .filter((a) => a.appealType !== AppealCaseType.VERDICT)
      .map((a) => a.id)

    if (notVerdictAppealIds.length > 0) {
      throw new BadRequestException(
        `Appeal cases ${notVerdictAppealIds.join(
          ', ',
        )} are not verdict appeals`,
      )
    }

    // A case has at most one verdict appeal, so each case is locked once.
    const caseIds = [...new Set(found.map((a) => a.caseId))].sort()

    for (const caseId of caseIds) {
      await this.caseRepositoryService.lockByIdForUpdate(caseId, transaction)
    }

    await this.appealCaseRepositoryService.findByIds(ids, {
      transaction,
      forUpdate: true,
    })

    // Read with everything the single route's guards read, now that nothing
    // can change under it.
    const appeals: { theCase: Case; appealCase: AppealCase }[] = []

    for (const { id, caseId } of found) {
      const theCase = await this.caseRepositoryService.findLiveById(caseId, {
        transaction,
      })

      if (!theCase || theCase.verdictAppealCase?.id !== id) {
        throw new NotFoundException(
          `Verdict appeal ${id} of case ${caseId} does not exist`,
        )
      }

      appeals.push({ theCase, appealCase: theCase.verdictAppealCase })
    }

    const inaccessible = appeals.filter(
      ({ theCase }) => !canUserAccessCase(theCase, user, true),
    )

    if (inaccessible.length > 0) {
      throw new ForbiddenException(
        `User ${
          user.id
        } does not have write access to the cases of verdict appeals ${inaccessible
          .map(({ appealCase }) => appealCase.id)
          .join(', ')}`,
      )
    }

    const completed: { theCase: Case; appealCase: AppealCase }[] = []

    for (const { theCase, appealCase } of appeals) {
      const result = await this.releaseVerdictAppeal(
        theCase,
        appealCase,
        user,
        transaction,
      )

      completed.push({ theCase, appealCase: result.appealCase })
    }

    return completed
  }

  private async applyTransition(
    theCase: Case,
    appealCase: AppealCase,
    transition: AppealCaseTransition,
    user: User,
    transaction: Transaction,
  ): Promise<AppealTransitionResult & { appealCase: AppealCase }> {
    this.logger.debug(
      `Transitioning appeal case ${appealCase.id} of case ${theCase.id} with ${transition}`,
    )

    const result = transitionAppealCase(transition, theCase, appealCase)

    const updatedAppealCase = await this.appealCaseRepositoryService.update(
      appealCase.id,
      result.appealCaseUpdate,
      { transaction },
    )

    if (Object.keys(result.caseUpdate).length > 0) {
      await this.caseRepositoryService.update(theCase.id, result.caseUpdate, {
        transaction,
      })
    }

    // Queue messages based on new appeal state. This applies to all appeal
    // cases, including ruling-order appeals.
    const newAppealState = result.appealCaseUpdate.appealState
    const oldAppealState = appealCase.appealState

    if (newAppealState === AppealCaseState.RECEIVED) {
      // Only send received messages when transitioning from APPEALED (not when reopening)
      if (oldAppealState === AppealCaseState.APPEALED) {
        this.addMessagesForReceivedAppealCaseToQueue(theCase, appealCase, user)
      }
    } else if (newAppealState === AppealCaseState.COMPLETED) {
      this.addMessagesForCompletedAppealCaseToQueue(theCase, appealCase, user)
    } else if (newAppealState === AppealCaseState.WITHDRAWN) {
      this.addMessagesForAppealWithdrawnToQueue(theCase, appealCase, user)
    }

    return { ...result, appealCase: updatedAppealCase }
  }
}
