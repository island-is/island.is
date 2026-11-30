import {
  FindAttributeOptions,
  FindOptions,
  literal,
  Op,
  Transaction,
  UpdateOptions,
  WhereOptions,
} from 'sequelize'

import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'

import { type Logger, LOGGER_PROVIDER } from '@island.is/logging'

import {
  CaseIndictmentRulingDecision,
  CaseOrigin,
  CaseState,
  CaseType,
  completedIndictmentCaseStates,
  DateType,
  isIndictmentCase,
} from '@island.is/judicial-system/types'

import { Case } from '../models/case.model'
import { DateLog } from '../models/dateLog.model'
import { Defendant } from '../models/defendant.model'
import { Institution } from '../models/institution.model'
import { User } from '../models/user.model'
import {
  archivableCaseInclude,
  archivableCaseOrder,
  archivableCaseWhere,
  caseInclude,
  caseStatisticsInclude,
  defendantIndictmentCaseInclude,
  defendantIndictmentCaseListInclude,
  getCivilClaimantIndictmentCaseInclude,
  getLimitedAccessCaseInclude,
  indictmentCaseEventExportInclude,
  indictmentReviewCaseInclude,
  limitedAccessCaseAttributes,
  requestCaseEventExportInclude,
  UpdateCase,
  verdictAppealDeadlineCaseInclude,
} from '../types/caseRepository.types'
import { CaseDefendantPoliceCaseNumberRepositoryService } from './caseDefendantPoliceCaseNumber.repository.service'

interface FindAllOptions {
  where?: FindOptions['where']
  transaction?: Transaction
  include?: FindOptions['include']
  attributes?: FindOptions['attributes']
  order?: FindOptions['order']
  limit?: FindOptions['limit']
  offset?: FindOptions['offset']
  group?: FindOptions['group']
  having?: FindOptions['having']
}

// The period the statistics are asked for, and the institution they are asked
// about - an institution matches a case it either prosecutes or presides over.
export type CaseStatisticsFilter = {
  from?: Date
  to?: Date
  institutionId?: string
}

@Injectable()
export class CaseRepositoryService {
  constructor(
    @InjectModel(Case) private readonly caseModel: typeof Case,
    // Every case read resolves its police case numbers from the junction
    // table, and every write syncs them back, so the aggregate keeps this one
    // repository edge for its own model's sake (see the plan file's E2 row)
    private readonly caseDefendantPoliceCaseNumberRepositoryService: CaseDefendantPoliceCaseNumberRepositoryService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  /**
   * When the Sequelize query includes `policeCaseNumbers`, resolve that field from the junction table.
   */
  private shouldResolvePoliceCaseNumbers(
    attributes?: FindAttributeOptions,
  ): boolean {
    if (!attributes) return true
    if (Array.isArray(attributes)) {
      return attributes.some((attr) => attr === 'policeCaseNumbers')
    }
    return !attributes.exclude?.includes('policeCaseNumbers')
  }

  private async resolvePoliceCaseNumbersForCaseGraph(
    cases: Case[],
    options?: { transaction?: Transaction },
  ): Promise<void> {
    const byId = new Map<string, Case>()

    // Add merged cases so we resolve their police case numbers too
    for (const c of cases) {
      if (c.id) {
        byId.set(c.id, c)
      }
      c.mergedCases?.forEach((mergedCase) => {
        if (mergedCase.id) {
          byId.set(mergedCase.id, mergedCase)
        }
      })
    }

    const toResolve = [...byId.values()]

    await this.caseDefendantPoliceCaseNumberRepositoryService.resolvePoliceCaseNumbersForCases(
      toResolve,
      { transaction: options?.transaction },
    )
  }

  async findById(
    id: string,
    options?: { transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding case by ID ${id}`)

      const result = await this.caseModel.findByPk(id, {
        transaction: options?.transaction,
      })

      this.logger.debug(`Case ${id} ${result ? 'found' : 'not found'}`)

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(`Error finding case by ID ${id}:`, { error })

      throw error
    }
  }

  /**
   * A case with the court users assigned to it - the judge and the registrar -
   * so the court can be reached about a case it is handling.
   */
  async findByIdWithJudgeAndRegistrar(
    id: string,
    options?: { transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding case ${id} with its judge and registrar`)

      const result = await this.caseModel.findByPk(id, {
        include: [
          { model: User, as: 'judge' },
          { model: User, as: 'registrar' },
        ],
        transaction: options?.transaction,
      })

      this.logger.debug(`Case ${id} ${result ? 'found' : 'not found'}`)

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(
        `Error finding case ${id} with its judge and registrar:`,
        {
          error,
        },
      )

      throw error
    }
  }

  /**
   * A case with its assigned prosecutor - so the prosecutor can be notified
   * about a delivery that the police system rejected.
   */
  async findByIdWithProsecutor(
    id: string,
    options?: { transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding case ${id} with its prosecutor`)

      const result = await this.caseModel.findByPk(id, {
        include: [{ model: User, as: 'prosecutor' }],
        transaction: options?.transaction,
      })

      this.logger.debug(`Case ${id} ${result ? 'found' : 'not found'}`)

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(`Error finding case ${id} with its prosecutor:`, {
        error,
      })

      throw error
    }
  }

  /**
   * The case an indictment was split from, with the full case graph - what a
   * document about the split case renders the original case from. Unlike
   * findLiveById this applies no state filter: the source case is read on
   * behalf of the case that came out of it, so it has to stay readable after
   * the source itself has been deleted or archived.
   */
  async findSplitSourceById(
    id: string,
    options?: { transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding split source case ${id}`)

      const result = await this.caseModel.findByPk(id, {
        include: caseInclude,
        transaction: options?.transaction,
      })

      this.logger.debug(
        `Split source case ${id} ${result ? 'found' : 'not found'}`,
      )

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(`Error finding split source case ${id}:`, { error })

      throw error
    }
  }

  // The cases merged into a given case, oldest merge first. Read through the
  // aggregate's own path so each merged case carries its police case numbers.
  async findAllMergedToCase(
    caseId: string,
    options?: { transaction?: Transaction },
  ): Promise<Case[]> {
    try {
      this.logger.debug(`Finding cases merged into case ${caseId}`)

      const results = await this.caseModel.findAll({
        where: { mergeCaseId: caseId },
        order: [['created', 'ASC']],
        transaction: options?.transaction,
      })

      this.logger.debug(
        `Found ${results.length} cases merged into case ${caseId}`,
      )

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results, {
          transaction: options?.transaction,
        })
      }

      return results
    } catch (error) {
      this.logger.error(`Error finding cases merged into case ${caseId}:`, {
        error,
      })

      throw error
    }
  }

  // The ancestor reads take the request's transaction where the route has
  // one: they run from interceptors after a guard may have locked the case
  // row in it, and a read outside it would need a second pool connection
  // while that lock blocks the requests holding the others.
  async findParentCaseId(
    id: string,
    options?: { transaction?: Transaction },
  ): Promise<string | null | undefined> {
    const result = await this.caseModel.findByPk(id, {
      attributes: ['parentCaseId'],
      transaction: options?.transaction,
    })
    return result?.parentCaseId
  }

  async findOriginalAncestorId(
    theCase: Case,
    options?: { transaction?: Transaction },
  ): Promise<string> {
    // Split indictment continuations point back to the original via splitCaseId
    if (isIndictmentCase(theCase.type) && theCase.splitCaseId) {
      return theCase.splitCaseId
    }

    // Extended request cases and duplicated indictment drafts point back to
    // their origin via parentCaseId - walk the chain to the original ancestor
    let originalAncestorId = theCase.id
    let parentCaseId: string | null | undefined = theCase.parentCaseId

    while (parentCaseId) {
      originalAncestorId = parentCaseId
      parentCaseId = await this.findParentCaseId(parentCaseId, options)
    }

    return originalAncestorId
  }

  // The case the police files of a case family live under: the split origin of
  // a split indictment, otherwise the root of the parentCaseId chain. Returns
  // the given case itself when it is its own original ancestor.
  async findOriginalAncestor(
    theCase: Case,
    options?: { transaction?: Transaction },
  ): Promise<Case> {
    const originalAncestorId = await this.findOriginalAncestorId(
      theCase,
      options,
    )

    if (originalAncestorId === theCase.id) {
      return theCase
    }

    const originalAncestor = await this.findById(originalAncestorId, options)

    if (!originalAncestor) {
      throw new InternalServerErrorException(
        `Original ancestor of case ${theCase.id} not found`,
      )
    }

    return originalAncestor
  }

  // Walks the parentCaseId duplicate chain to the newest non-deleted leaf.
  // Split cases are out of scope for case police state.
  // Only id and state are loaded for children; callers must not rely on other fields.
  async findLiveDescendantCase(
    theCase: Pick<Case, 'id' | 'state'>,
  ): Promise<Pick<Case, 'id' | 'state'>> {
    let current: Pick<Case, 'id' | 'state'> = theCase
    const visited = new Set<string>([theCase.id])

    for (;;) {
      const child = await this.caseModel.findOne({
        where: {
          parentCaseId: current.id,
          state: { [Op.not]: CaseState.DELETED },
        },
        attributes: ['id', 'state'],
        order: [['created', 'DESC']],
      })

      if (!child) {
        return current
      }

      if (visited.has(child.id)) {
        throw new InternalServerErrorException(
          `Cyclic parentCaseId chain detected at case ${child.id}`,
        )
      }

      visited.add(child.id)
      current = child
    }
  }

  // The next case that has outlived its retention window, with the whole graph
  // the archive is built from. The caller writes the archive and clears the
  // encrypted properties in the same transaction, so this read joins the
  // transaction too.
  //
  // The case row is locked, and checked again under the lock, before the graph
  // is read: a lifetime extension or a restore that commits in between would
  // otherwise be overwritten by an archive decided on what the case was before.
  async findNextCaseToArchive(transaction: Transaction): Promise<Case | null> {
    try {
      this.logger.debug('Finding the next case to archive')

      let result: Case | null = null

      for (let attempt = 0; attempt < 3 && !result; attempt++) {
        const candidate = await this.caseModel.findOne({
          attributes: ['id'],
          where: archivableCaseWhere,
          transaction,
        })

        if (!candidate) {
          break
        }

        const locked = await this.lockByIdForUpdate(candidate.id, transaction, {
          [Op.and]: [{ id: candidate.id }, archivableCaseWhere],
        })

        // A candidate that stopped being archivable is not picked again
        if (!locked) {
          continue
        }

        result = await this.caseModel.findOne({
          where: { id: candidate.id },
          include: archivableCaseInclude,
          order: archivableCaseOrder,
          transaction,
        })
      }

      this.logger.debug(`Case to archive ${result ? 'found' : 'not found'}`)

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error('Error finding the next case to archive:', { error })

      throw error
    }
  }

  // A case with the graph its archive was built from, in the order the archive
  // was written in, whether or not the case is archived or deleted - the caller
  // decides what to make of either. The case row is locked first, so neither
  // the archiving job nor another restore can get in between the read and the
  // write that follows.
  async findWithArchiveGraphByIdForUpdate(
    id: string,
    transaction: Transaction,
  ): Promise<Case | null> {
    const locked = await this.lockByIdForUpdate(id, transaction)

    if (!locked) {
      return null
    }

    try {
      this.logger.debug(`Finding case ${id} with its archive graph`)

      return await this.caseModel.findOne({
        where: { id },
        include: archivableCaseInclude,
        order: archivableCaseOrder,
        transaction,
      })
    } catch (error) {
      this.logger.error(`Error finding case ${id} with its archive graph:`, {
        error,
      })

      throw error
    }
  }

  // Every ruled indictment case that came from LOKE, with each defendant's
  // verdicts and the events already filed for them - the caller decides per
  // defendant whether the verdict appeal deadline has passed. Only LOKE cases
  // have a police case to report the outcome back to.
  async findIndictmentCasesForVerdictAppealDeadlineCheck(): Promise<Case[]> {
    try {
      this.logger.debug(
        'Finding indictment cases for the verdict appeal deadline check',
      )

      const results = await this.caseModel.findAll({
        where: {
          state: completedIndictmentCaseStates,
          type: CaseType.INDICTMENT,
          indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
          origin: CaseOrigin.LOKE,
        },
        include: verdictAppealDeadlineCaseInclude,
      })

      this.logger.debug(
        `Found ${results.length} indictment cases for the verdict appeal deadline check`,
      )

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results)
      }

      return results
    } catch (error) {
      this.logger.error(
        'Error finding indictment cases for the verdict appeal deadline check:',
        { error },
      )

      throw error
    }
  }

  // The received cases with a hearing arranged on a given day, earliest
  // hearing first. The day is bounded here rather than by the caller, on a
  // copy of the date - setHours mutates the Date it is called on.
  async findCasesWithHearingArrangementsOnDate(date: Date): Promise<Case[]> {
    try {
      this.logger.debug('Finding cases with hearing arrangements on a date')

      const startOfDay = new Date(date)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(date)
      endOfDay.setHours(23, 59, 59, 999)

      const results = await this.caseModel.findAll({
        where: { state: { [Op.eq]: CaseState.RECEIVED } },
        include: [
          {
            model: DateLog,
            as: 'dateLogs',
            where: {
              dateType: [DateType.ARRAIGNMENT_DATE, DateType.COURT_DATE],
              date: {
                [Op.gte]: startOfDay,
                [Op.lte]: endOfDay,
              },
            },
            required: true,
          },
        ],
        order: [[{ model: DateLog, as: 'dateLogs' }, 'date', 'ASC']],
      })

      this.logger.debug(
        `Found ${results.length} cases with hearing arrangements on the date`,
      )

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results)
      }

      return results
    } catch (error) {
      this.logger.error(
        'Error finding cases with hearing arrangements on a date:',
        { error },
      )

      throw error
    }
  }

  // The indictment cases a defendant has been summoned to, newest arraignment
  // first, reduced to what the digital mailbox lists them by. National ids are
  // stored without a separator, so one is stripped off the argument - it
  // reaches this repository from a raw request parameter.
  async findDefendantIndictmentCases(
    defendantNationalId: string,
  ): Promise<Case[]> {
    try {
      this.logger.debug('Finding indictment cases for a defendant')

      // Police case numbers are not among the attributes read here, so they
      // are deliberately left unresolved
      const results = await this.caseModel.findAll({
        where: {
          type: CaseType.INDICTMENT,
          // Cases in deleted or otherwise inaccessible states stay hidden
          state: [
            CaseState.RECEIVED,
            CaseState.WAITING_FOR_CANCELLATION,
            ...completedIndictmentCaseStates,
          ],
          '$defendants.national_id$': defendantNationalId.replace(/-/g, ''),
        },
        include: defendantIndictmentCaseListInclude,
        order: [[{ model: DateLog, as: 'dateLogs' }, 'created', 'DESC']],
        attributes: ['id', 'courtCaseNumber', 'type', 'state'],
      })

      this.logger.debug(
        `Found ${results.length} indictment cases for the defendant`,
      )

      return results
    } catch (error) {
      this.logger.error('Error finding indictment cases for a defendant:', {
        error,
      })

      throw error
    }
  }

  // One live indictment case as the digital mailbox shows it to a defendant.
  // The case only carries the defendant matching the national id - the join
  // condition selects them, so the other defendants are not read at all.
  async findIndictmentCaseByIdAndDefendantNationalId(
    caseId: string,
    defendantNationalId: string,
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding indictment case ${caseId} for a defendant`)

      // Police case numbers are not among the attributes read here, so they
      // are deliberately left unresolved
      const result = await this.caseModel.findOne({
        where: {
          id: caseId,
          type: CaseType.INDICTMENT,
          state: { [Op.not]: CaseState.DELETED },
          isArchived: false,
          // The national id reaches this repository from a raw request
          // parameter, and is stored without a separator
          '$defendants.national_id$': defendantNationalId.replace(/-/g, ''),
        },
        include: defendantIndictmentCaseInclude,
        attributes: [
          'courtCaseNumber',
          'id',
          'state',
          'indictmentRulingDecision',
          'rulingDate',
          'ruling',
        ],
      })

      this.logger.debug(
        `Indictment case ${caseId} ${result ? 'found' : 'not found'}`,
      )

      return result
    } catch (error) {
      this.logger.error(`Error finding indictment case ${caseId}:`, { error })

      throw error
    }
  }

  // Same digital-mailbox case shape as for a defendant, but keyed by a civil
  // claimant national id so appeal-summons service for claimants can be read.
  async findIndictmentCaseByIdAndCivilClaimantNationalId(
    caseId: string,
    civilClaimantNationalId: string,
  ): Promise<Case | null> {
    try {
      this.logger.debug(
        `Finding indictment case ${caseId} for a civil claimant`,
      )

      const result = await this.caseModel.findOne({
        where: {
          id: caseId,
          type: CaseType.INDICTMENT,
          state: { [Op.not]: CaseState.DELETED },
          isArchived: false,
          '$civilClaimants.national_id$': civilClaimantNationalId.replace(
            /-/g,
            '',
          ),
        },
        include: getCivilClaimantIndictmentCaseInclude(civilClaimantNationalId),
        attributes: [
          'courtCaseNumber',
          'id',
          'state',
          'indictmentRulingDecision',
          'rulingDate',
          'ruling',
        ],
      })

      this.logger.debug(
        `Indictment case ${caseId} ${
          result ? 'found' : 'not found'
        } for civil claimant`,
      )

      return result
    } catch (error) {
      this.logger.error(
        `Error finding indictment case ${caseId} for a civil claimant:`,
        { error },
      )

      throw error
    }
  }

  // The indictment cases assigned to one reviewer whose ruling landed inside a
  // period, with the defendants no one has decided on yet. The caller derives
  // the period from the appeal deadline it is chasing.
  async findIndictmentCasesAwaitingReviewByRulingDate(
    indictmentReviewerId: string,
    fromRulingDate: Date,
    toRulingDate: Date,
  ): Promise<Case[]> {
    try {
      this.logger.debug('Finding indictment cases awaiting review')

      const results = await this.caseModel.findAll({
        where: {
          indictmentReviewerId,
          indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
          rulingDate: { [Op.gte]: fromRulingDate, [Op.lte]: toRulingDate },
        },
        include: indictmentReviewCaseInclude,
      })

      this.logger.debug(
        `Found ${results.length} indictment cases awaiting review`,
      )

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results)
      }

      return results
    } catch (error) {
      this.logger.error('Error finding indictment cases awaiting review:', {
        error,
      })

      throw error
    }
  }

  /**
   * The case aggregate by id, with the full case graph - the read every route
   * decides against. Archived cases are never served here; deleted ones are
   * hidden too, unless the caller asks for them, which the routes that still
   * have to answer for a case after it was deleted do.
   *
   * findLiveByIdForUpdate is this read with the case row locked first.
   */
  async findLiveById(
    id: string,
    options?: { allowDeleted?: boolean; transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding live case ${id}`)

      const result = await this.caseModel.findOne({
        include: caseInclude,
        where: this.liveCaseWhere(id, options?.allowDeleted),
        transaction: options?.transaction,
      })

      this.logger.debug(`Case ${id} ${result ? 'found' : 'not found'}`)

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(`Error finding live case ${id}:`, { error })

      throw error
    }
  }

  // The case row on its own, with none of its associations read - what
  // MinimalCase describes. The routes that only decide against the case's own
  // columns take this read rather than the whole graph.
  //
  // findLiveMinimalByIdForUpdate is this read with the case row locked first.
  async findLiveMinimalById(
    id: string,
    options?: { transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding minimal case ${id}`)

      const result = await this.caseModel.findOne({
        where: this.liveCaseWhere(id),
        transaction: options?.transaction,
      })

      this.logger.debug(`Minimal case ${id} ${result ? 'found' : 'not found'}`)

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(`Error finding minimal case ${id}:`, { error })

      throw error
    }
  }

  /**
   * One case as a limited access user is served it: the columns and the graph
   * that path is restricted to. A defence user only sees the parties they act
   * for on the cases linked to this one, so their national id narrows those
   * joins - the caller decides who counts as a defence user, this decides what
   * such a user gets to read.
   *
   * findLimitedAccessByIdForUpdate is this read with the case row locked first.
   */
  async findLimitedAccessById(
    id: string,
    options?: { defenceUserNationalId?: string; transaction?: Transaction },
  ): Promise<Case | null> {
    try {
      this.logger.debug(`Finding limited access case ${id}`)

      const result = await this.caseModel.findOne({
        attributes: limitedAccessCaseAttributes,
        include: getLimitedAccessCaseInclude(options?.defenceUserNationalId),
        where: this.liveCaseWhere(id),
        transaction: options?.transaction,
      })

      this.logger.debug(
        `Limited access case ${id} ${result ? 'found' : 'not found'}`,
      )

      if (result) {
        await this.resolvePoliceCaseNumbersForCaseGraph([result], {
          transaction: options?.transaction,
        })
      }

      return result
    } catch (error) {
      this.logger.error(`Error finding limited access case ${id}:`, { error })

      throw error
    }
  }

  /**
   * The received indictment cases, in any court, that share at least one
   * defendant with this one - the cases a user is shown as connected to it.
   * Only the matching defendants are read, so the caller can say which
   * defendant each connection is about.
   */
  async findConnectedIndictmentCases(theCase: Case): Promise<Case[]> {
    const defendantMatch = this.defendantMatch(theCase)

    if (!defendantMatch) {
      return []
    }

    try {
      this.logger.debug(`Finding cases connected to case ${theCase.id}`)

      // Police case numbers are not among the attributes read here, so they
      // are deliberately left unresolved
      const results = await this.caseModel.findAll({
        include: [
          { model: Institution, as: 'court', attributes: ['id', 'name'] },
          {
            model: Defendant,
            as: 'defendants',
            required: true,
            attributes: ['id', 'noNationalId', 'nationalId', 'name'],
            where: defendantMatch,
          },
        ],
        attributes: ['id', 'courtCaseNumber'],
        where: {
          [Op.and]: {
            isArchived: false,
            type: CaseType.INDICTMENT,
            state: [CaseState.RECEIVED],
            id: { [Op.ne]: theCase.id },
          },
        },
      })

      this.logger.debug(
        `Found ${results.length} cases connected to case ${theCase.id}`,
      )

      return results
    } catch (error) {
      this.logger.error(`Error finding cases connected to ${theCase.id}:`, {
        error,
      })

      throw error
    }
  }

  /**
   * The received indictment cases in the same court whose defendants cover
   * every defendant of this one - the cases it may be merged into. Matching
   * one defendant is not enough, so the join is grouped per case and counted
   * against the number of defendants this case has.
   */
  async findCandidateMergeCases(
    theCase: Case,
    options?: { transaction?: Transaction },
  ): Promise<Case[]> {
    const defendantMatch = this.defendantMatch(theCase)

    if (!defendantMatch) {
      return []
    }

    try {
      this.logger.debug(`Finding merge candidates for case ${theCase.id}`)

      // Police case numbers are not among the attributes read here, so they
      // are deliberately left unresolved
      const results = await this.caseModel.findAll({
        include: [
          {
            model: Defendant,
            as: 'defendants',
            required: true,
            // The defendants only decide which cases match, they are not read
            attributes: [],
            where: defendantMatch,
          },
        ],
        attributes: ['id', 'courtCaseNumber'],
        where: {
          [Op.and]: {
            isArchived: false,
            id: { [Op.ne]: theCase.id },
            type: CaseType.INDICTMENT,
            state: CaseState.RECEIVED,
            courtId: theCase.courtId,
          },
        },
        group: ['Case.id'],
        having: literal(
          `COUNT(DISTINCT "defendants"."id") = ${theCase.defendants?.length}`,
        ),
        transaction: options?.transaction,
      })

      this.logger.debug(
        `Found ${results.length} merge candidates for case ${theCase.id}`,
      )

      return results
    } catch (error) {
      this.logger.error(
        `Error finding merge candidates for case ${theCase.id}:`,
        { error },
      )

      throw error
    }
  }

  // A live case is neither archived nor - unless the caller says otherwise -
  // deleted. Every read that serves a case to a route starts from this.
  private liveCaseWhere(id: string, allowDeleted = false): WhereOptions {
    return {
      id,
      ...(allowDeleted ? {} : { state: { [Op.not]: CaseState.DELETED } }),
      isArchived: false,
    }
  }

  /**
   * Matches a case's defendants against the defendants of another case: by
   * national id, and by name as well for a defendant registered without one,
   * whose national id is a placeholder shared with every other such defendant.
   * Returns nothing when there is no one to match, so the caller does not run
   * a query that would match every case.
   */
  private defendantMatch(theCase: Case): WhereOptions | undefined {
    if (!theCase.defendants || theCase.defendants.length === 0) {
      return undefined
    }

    return {
      [Op.or]: theCase.defendants.map((defendant) =>
        defendant.noNationalId
          ? { nationalId: defendant.nationalId, name: defendant.name }
          : { nationalId: defendant.nationalId },
      ),
    }
  }

  /**
   * Reads a live case - neither deleted nor archived - with its row locked for
   * the rest of the transaction, so the caller can decide a mutation against a
   * case no one else can change in the meantime.
   *
   * The lock is taken by a query of its own rather than by locking the
   * aggregate read: Postgres cannot lock the nullable side of an outer join,
   * and `caseInclude` is a tree of them. Scoping the lock to the case row
   * (`FOR UPDATE OF "Case"`) does not help either, because Sequelize passes
   * `lock` down to the `separate: true` includes, where that table is not in
   * the FROM clause. The aggregate read that follows runs in the same
   * transaction and therefore sees the row it just locked.
   */
  async findLiveByIdForUpdate(
    id: string,
    transaction: Transaction,
  ): Promise<Case | null> {
    const locked = await this.lockByIdForUpdate(
      id,
      transaction,
      this.liveCaseWhere(id),
    )

    if (!locked) {
      return null
    }

    return this.findLiveById(id, { transaction })
  }

  /**
   * findLiveMinimalById with the case row locked first: the read for a route
   * that decides against the case's own columns and needs no one else to
   * change them until it commits. The lock is a query of its own for the
   * reason findLiveByIdForUpdate gives, and so that the two for-update reads
   * stay the same shape - the minimal read has no joins to lock through, but
   * a lock folded into it would silently stop covering the row the day it
   * gains one.
   */
  async findLiveMinimalByIdForUpdate(
    id: string,
    transaction: Transaction,
  ): Promise<Case | null> {
    const locked = await this.lockByIdForUpdate(
      id,
      transaction,
      this.liveCaseWhere(id),
    )

    if (!locked) {
      return null
    }

    return this.findLiveMinimalById(id, { transaction })
  }

  /**
   * findLimitedAccessById with the case row locked first: the read for a
   * limited access route that changes the case, or something on it, and needs
   * no one else to change the case until it commits. The lock is a query of
   * its own for the reason findLiveByIdForUpdate gives - the limited access
   * include is a tree of outer joins too - and the defender-narrowed read
   * that follows runs in the same transaction, so it sees the row it just
   * locked.
   */
  async findLimitedAccessByIdForUpdate(
    id: string,
    options: { defenceUserNationalId?: string; transaction: Transaction },
  ): Promise<Case | null> {
    const locked = await this.lockByIdForUpdate(
      id,
      options.transaction,
      this.liveCaseWhere(id),
    )

    if (!locked) {
      return null
    }

    return this.findLimitedAccessById(id, options)
  }

  /**
   * Takes the case row's write lock for the rest of the transaction without
   * reading the case aggregate, for a caller that already holds the case and
   * only needs its decision serialized against other writers on the same case.
   * Returns whether the row was there to lock.
   *
   * See findLiveByIdForUpdate for why the lock is a query of its own.
   */
  async lockByIdForUpdate(
    id: string,
    transaction: Transaction,
    where: WhereOptions = { id },
  ): Promise<boolean> {
    try {
      this.logger.debug(`Locking case ${id} for update`)

      const lockedCase = await this.caseModel.findOne({
        attributes: ['id'],
        where,
        lock: Transaction.LOCK.UPDATE,
        transaction,
      })

      if (!lockedCase) {
        this.logger.debug(`Case ${id} not found`)

        return false
      }

      return true
    } catch (error) {
      this.logger.error(`Error locking case ${id} for update:`, { error })

      throw error
    }
  }

  private caseStatisticsWhere(filter: CaseStatisticsFilter): WhereOptions {
    return {
      // Cases that never left the prosecutor's desk are not part of any count
      state: {
        [Op.not]: [
          CaseState.DELETED,
          CaseState.DRAFT,
          CaseState.NEW,
          CaseState.WAITING_FOR_CONFIRMATION,
        ],
      },
      ...(filter.from || filter.to
        ? {
            created: {
              ...(filter.from ? { [Op.gte]: filter.from } : {}),
              ...(filter.to ? { [Op.lte]: filter.to } : {}),
            },
          }
        : {}),
      ...(filter.institutionId
        ? {
            [Op.or]: [
              { courtId: filter.institutionId },
              { prosecutorsOfficeId: filter.institutionId },
            ],
          }
        : {}),
    }
  }

  // Every case that counts towards the statistics for a period, with the event
  // that confirmed its indictment - what the caller needs to count cases and
  // measure how long a ruling took.
  async findCasesForStatistics(filter: CaseStatisticsFilter): Promise<Case[]> {
    try {
      this.logger.debug('Finding cases for statistics')

      const results = await this.caseModel.findAll({
        where: this.caseStatisticsWhere(filter),
        include: caseStatisticsInclude,
      })

      this.logger.debug(`Found ${results.length} cases for statistics`)

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results)
      }

      return results
    } catch (error) {
      this.logger.error('Error finding cases for statistics:', { error })

      throw error
    }
  }

  // Every request case, oldest first, with the graph the event export derives
  // its rows from. The export is not bounded by a period here - it filters the
  // events it derives, not the cases it derives them from.
  async findRequestCasesForEventExport(): Promise<Case[]> {
    try {
      this.logger.debug('Finding request cases for the event export')

      const results = await this.caseModel.findAll({
        where: { type: { [Op.not]: [CaseType.INDICTMENT] } },
        order: [['created', 'ASC']],
        include: requestCaseEventExportInclude,
      })

      this.logger.debug(
        `Found ${results.length} request cases for the event export`,
      )

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results)
      }

      return results
    } catch (error) {
      this.logger.error('Error finding request cases for the event export:', {
        error,
      })

      throw error
    }
  }

  // Every indictment case, oldest first, with the graph the event export
  // derives its rows from - see findRequestCasesForEventExport on the period.
  async findIndictmentCasesForEventExport(): Promise<Case[]> {
    try {
      this.logger.debug('Finding indictment cases for the event export')

      const results = await this.caseModel.findAll({
        where: { type: CaseType.INDICTMENT },
        order: [['created', 'ASC']],
        include: indictmentCaseEventExportInclude,
      })

      this.logger.debug(
        `Found ${results.length} indictment cases for the event export`,
      )

      if (results.length > 0) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results)
      }

      return results
    } catch (error) {
      this.logger.error(
        'Error finding indictment cases for the event export:',
        { error },
      )

      throw error
    }
  }

  /**
   * The one generic read left in this repository. It exists
   * for caseTable.service.ts, whose role-based whereOptions are composed from
   * ten rule files, and it must gain no other caller: every other read here is
   * named for what it reads, and a new filter gets a new intent method rather
   * than a query object.
   */
  async findAll(options?: FindAllOptions): Promise<Case[]> {
    try {
      this.logger.debug('Finding all cases with conditions:', {
        where: Object.keys(options?.where ?? {}),
      })

      const findOptions: FindOptions = {}

      if (options?.where) {
        findOptions.where = options.where
      }

      if (options?.transaction) {
        findOptions.transaction = options.transaction
      }

      if (options?.include) {
        findOptions.include = options.include
      }

      if (options?.attributes) {
        findOptions.attributes = options.attributes
      }

      if (options?.order) {
        findOptions.order = options.order
      }

      if (options?.limit) {
        findOptions.limit = options.limit
      }

      if (options?.offset) {
        findOptions.offset = options.offset
      }

      if (options?.group) {
        findOptions.group = options.group
      }

      if (options?.having) {
        findOptions.having = options.having
      }

      const results = await this.caseModel.findAll(findOptions)

      this.logger.debug(`Found ${results.length} cases`)

      if (
        results.length > 0 &&
        this.shouldResolvePoliceCaseNumbers(options?.attributes)
      ) {
        await this.resolvePoliceCaseNumbersForCaseGraph(results, {
          transaction: options?.transaction,
        })
      }

      return results
    } catch (error) {
      this.logger.error('Error finding all cases with conditions:', {
        where: Object.keys(options?.where ?? {}),
        error,
      })

      throw error
    }
  }

  /**
   * How many indictments a prosecutors office still has waiting to be
   * confirmed. An unconfirmed indictment carries no prosecutors office of its
   * own, so the office is read through the prosecutor who created it.
   */
  async countIndictmentsAwaitingConfirmationForProsecutorsOffice(
    prosecutorsOfficeId: string,
  ): Promise<number> {
    try {
      this.logger.debug(
        `Counting indictments awaiting confirmation for prosecutors office ${prosecutorsOfficeId}`,
      )

      const result = await this.caseModel.count({
        include: [{ model: User, as: 'creatingProsecutor' }],
        where: {
          type: CaseType.INDICTMENT,
          state: CaseState.WAITING_FOR_CONFIRMATION,
          '$creatingProsecutor.institution_id$': prosecutorsOfficeId,
        },
      })

      this.logger.debug(
        `Counted ${result} indictment(s) awaiting confirmation for prosecutors office ${prosecutorsOfficeId}`,
      )

      return result
    } catch (error) {
      this.logger.error(
        `Error counting indictments awaiting confirmation for prosecutors office ${prosecutorsOfficeId}:`,
        { error },
      )

      throw error
    }
  }

  async create(
    data: Partial<Case>,
    options: { transaction: Transaction },
  ): Promise<Case> {
    try {
      this.logger.debug('Creating a new case with data:', {
        data: Object.keys(data),
      })

      const { policeCaseNumbers, ...caseFields } = data

      const result = await this.caseModel.create(caseFields, options)

      this.logger.debug(`Created a new case ${result.id}`)

      await this.caseDefendantPoliceCaseNumberRepositoryService.replaceUnassignedFromPoliceCaseNumbersArray(
        result.id,
        policeCaseNumbers ?? [],
        { transaction: options.transaction },
      )

      await this.caseDefendantPoliceCaseNumberRepositoryService.resolvePoliceCaseNumbersForCases(
        [result],
        { transaction: options.transaction },
      )

      return result
    } catch (error) {
      this.logger.error('Error creating a new case with data:', {
        data: Object.keys(data),
        error,
      })

      throw error
    }
  }

  async update(
    caseId: string,
    data: UpdateCase,
    options: { transaction: Transaction },
  ): Promise<Case> {
    try {
      this.logger.debug(`Updating case ${caseId} with data:`, {
        data: Object.keys(data),
      })

      const updateOptions: UpdateOptions = {
        where: { id: caseId },
        transaction: options.transaction,
      }

      const { policeCaseNumbers, ...caseFields } = data

      let updatedCase: Case

      if (Object.keys(caseFields).length > 0) {
        const [numberOfAffectedRows, cases] = await this.caseModel.update(
          caseFields,
          { ...updateOptions, returning: true },
        )

        if (numberOfAffectedRows < 1) {
          throw new InternalServerErrorException(
            `Could not update case ${caseId}`,
          )
        }

        if (numberOfAffectedRows > 1) {
          // Tolerate failure, but log error
          this.logger.error(
            `Unexpected number of rows (${numberOfAffectedRows}) affected when updating case ${caseId} with data:`,
            { data: Object.keys(data) },
          )
        }

        updatedCase = cases[0]
      } else {
        const theCase = await this.caseModel.findByPk(caseId, {
          transaction: options.transaction,
        })

        if (!theCase) {
          throw new InternalServerErrorException(
            `Could not update case ${caseId}`,
          )
        }

        updatedCase = theCase
      }

      this.logger.debug(`Updated case ${caseId}`)

      if (policeCaseNumbers) {
        await this.caseDefendantPoliceCaseNumberRepositoryService.replaceUnassignedFromPoliceCaseNumbersArray(
          caseId,
          policeCaseNumbers ?? [],
          { transaction: options.transaction },
        )
      }

      await this.caseDefendantPoliceCaseNumberRepositoryService.resolvePoliceCaseNumbersForCases(
        [updatedCase],
        { transaction: options.transaction },
      )

      return updatedCase
    } catch (error) {
      this.logger.error(`Error updating case ${caseId} with data:`, {
        data: Object.keys(data),
        error,
      })

      throw error
    }
  }
}
