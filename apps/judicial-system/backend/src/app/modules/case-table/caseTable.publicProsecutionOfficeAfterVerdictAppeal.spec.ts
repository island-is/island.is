import type { User } from '@island.is/judicial-system/types'
import {
  AppealCaseState,
  AppealRulingType,
  CaseIndictmentRulingDecision,
  caseTables,
  CaseTableType,
  InstitutionType,
  UserRole,
} from '@island.is/judicial-system/types'

import * as repository from '../repository'
import { caseTableCellGenerators } from './caseTable.cellGenerators'
import { captureSql, initCaseTableModels } from './caseTable.sqlProbe'
import { type CaseTableRowCase, toDisplayCases } from './caseTable.types'
import {
  getAllIncludes,
  getAttributes,
  getGlobalIncludes,
} from './caseTable.utils'
import { caseTableWhereOptions } from './caseTable.whereOptions'

/**
 * A case comes back to the public prosecution office once the court of appeals
 * has completed the verdict appeal.
 *
 * It goes straight to the review list, for every defendant of the case, and is
 * told apart there by the court of appeals' case number. A defendant leaves the
 * review list when the prosecutor who argued the appeal has decided on the
 * court of appeals verdict: for the reviewed list if the public prosecution
 * accepts it, for the leave to appeal list if it does not. Which list a case is
 * in is decided in SQL the where options only hint at, so that is asserted on
 * the SQL; which rows carry the court of appeals' number is decided when the
 * rows are built, and is asserted on the rows.
 */
describe('public prosecution office lists after a verdict appeal', () => {
  const officeUser = {
    id: 'office_user_id',
    role: UserRole.PUBLIC_PROSECUTOR_STAFF,
    institution: {
      id: 'public_prosecutors_office_id',
      type: InstitutionType.PUBLIC_PROSECUTORS_OFFICE,
    },
  } as User

  beforeAll(initCaseTableModels)

  const flat = (sql: string) => sql.replace(/\s+/g, ' ')

  const membershipSql = async (tableType: CaseTableType) => {
    const whereOptions = caseTableWhereOptions[tableType](officeUser)
    const [include, order] = getGlobalIncludes(
      whereOptions.includes ?? {},
      officeUser,
    )

    return flat(
      await captureSql(() =>
        repository.Case.findAll({
          attributes: ['id'],
          include,
          where: whereOptions.where,
          order,
        }),
      ),
    )
  }

  const rowSql = async (tableType: CaseTableType) => {
    const columnKeys = caseTables[tableType].columnKeys
    const whereOptions = caseTableWhereOptions[tableType](officeUser)
    const [include, order] = getAllIncludes(
      whereOptions.includes ?? {},
      columnKeys,
      officeUser,
    )

    return flat(
      await captureSql(() =>
        repository.Case.findAll({
          attributes: getAttributes(columnKeys, officeUser),
          include,
          where: whereOptions.where,
          order,
        }),
      ),
    )
  }

  const caseWith = (
    verdictAppealCase?: Record<string, unknown>,
    overrides: Record<string, unknown> = {},
  ) => {
    const defendants = [
      { id: 'defendant_1', eventLogs: [] },
      { id: 'defendant_2', eventLogs: [] },
    ]
    const json = {
      id: 'case_id',
      courtCaseNumber: 'S-222/2021',
      policeCaseNumbers: ['007-2020-56798'],
      court: { name: 'Héraðsdómur Reykjavíkur' },
      rulingDate: new Date('2026-03-02T12:00:00Z'),
      indictmentRulingDecision: CaseIndictmentRulingDecision.RULING,
      indictmentReviewer: { name: 'District Reviewer' },
      appealProsecutor: { name: 'Appeal Prosecutor' },
      defendants,
      verdictAppealCase,
      ...overrides,
    }

    return {
      ...json,
      verdictAppealCase: verdictAppealCase && {
        ...verdictAppealCase,
        toJSON: () => verdictAppealCase,
      },
      toJSON: () => json,
    } as unknown as repository.Case
  }

  const completedCase = () =>
    caseWith({
      id: 'verdict_appeal_id',
      appealCaseNumber: '555/2026',
      appealState: AppealCaseState.COMPLETED,
    })

  const rowsOf = (tableType: CaseTableType, theCase: repository.Case) =>
    toDisplayCases(
      [theCase],
      caseTableWhereOptions[tableType](officeUser).displayCases,
    )

  const completedVerdictAppeal = `EXISTS ( SELECT 1 FROM "appeal_case" ac WHERE ac."case_id" = "Case"."id" AND ac."appeal_type" = 'VERDICT' AND ac."appeal_state" = 'COMPLETED' )`

  describe('the review list', () => {
    // A case has a reviewer before it can go to the court of appeals, so the
    // case level asks for nothing more than it did: the completed appeal only
    // decides which defendants get a row, once for each round.
    it('still asks only for a reviewer at the case level', async () => {
      const sql = await membershipSql(
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW,
      )

      expect(sql).toContain('"Case"."indictment_reviewer_id" IS NOT NULL')
      expect(sql.split('"appeal_case"')).toHaveLength(3)
    })

    // The defendants join decides which rows the case gets. A defendant
    // awaiting the district court review qualifies as before; a completed
    // verdict appeal qualifies every defendant the public prosecution has not
    // yet decided on, whatever the district court review said of them. It
    // also ends the district court round: a defendant it left undecided - the
    // defence can appeal before the reviewer decides, and the decision is
    // locked from then on - must leave the list once the court of appeals
    // verdict is decided on.
    it('lists the defendants awaiting a decision on the court of appeals verdict', async () => {
      const sql = await membershipSql(
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW,
      )

      expect(sql).toContain(
        `((("defendants"."indictment_review_decision" IS NULL AND "defendants"."is_closed_without_enforcement" IS NOT true) AND NOT ${completedVerdictAppeal} ) OR ( ${completedVerdictAppeal} AND "defendants"."appeal_verdict_review_decision" IS NULL))`,
      )
    })

    // The membership query says everything it needs with the correlated
    // condition; the join belongs to the columns that read the appeal.
    it('joins the verdict appeal on the row query, not on membership', async () => {
      expect(
        await membershipSql(
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW,
        ),
      ).not.toContain('"verdictAppealCase"')

      const sql = await rowSql(
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW,
      )

      expect(sql).toContain(
        `LEFT OUTER JOIN "appeal_case" AS "verdictAppealCase" ON "Case"."id" = "verdictAppealCase"."case_id" AND "verdictAppealCase"."appeal_type" = 'VERDICT'`,
      )
      expect(sql).toContain('"verdictAppealCase"."appeal_case_number"')
      // The row decides from the state whether the appeal is completed.
      expect(sql).toContain('"verdictAppealCase"."appeal_state"')
      // What the type, deadline and prosecutor columns read once it is.
      expect(sql).toContain('"verdictAppealCase"."appeal_ruling_type"')
      expect(sql).toContain('"verdictAppealCase"."appeal_ruling_date"')
      expect(sql).toContain('AS "appealProsecutor"')
    })

    it('shows the case number that carries the court of appeals number', () => {
      expect(
        caseTables[
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW
        ].columnKeys[0],
      ).toBe('caseNumberAfterVerdictAppeal')
    })
  })

  it('takes a case off the appealed list once its verdict appeal is completed', async () => {
    const sql = await membershipSql(
      CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEALED,
    )

    expect(sql).toContain(
      `"Case"."indictment_reviewer_id" IS NOT NULL AND NOT ${completedVerdictAppeal}`,
    )
  })

  // While the verdict is under appeal the office's appealed list follows the
  // appeal: the court of appeals' number in the case number cell, and how far
  // the appeal has come. The rows stay about the case, one per defendant.
  describe('the appealed list', () => {
    it('joins the verdict appeal on the row query, not on membership', async () => {
      expect(
        await membershipSql(
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEALED,
        ),
      ).not.toContain('"verdictAppealCase"')

      const sql = await rowSql(
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEALED,
      )

      expect(sql).toContain(
        `LEFT OUTER JOIN "appeal_case" AS "verdictAppealCase" ON "Case"."id" = "verdictAppealCase"."case_id" AND "verdictAppealCase"."appeal_type" = 'VERDICT'`,
      )
      expect(sql).toContain('"verdictAppealCase"."appeal_case_number"')
      // What the progress is read off.
      expect(sql).toContain('"verdictAppealCase"."appeal_state"')
      expect(sql).toContain('"verdictAppealCase"."verdict_appeal_status"')

      // The rest of it is loaded beside the row query, each by its own. The
      // event logs are the type column's, for the acquittal on record.
      const [include] = getAllIncludes(
        {},
        caseTables[CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEALED]
          .columnKeys,
        officeUser,
      )
      const verdictAppealInclude = (
        include as { as?: string; include?: { as?: string }[] }[]
      ).find((node) => node.as === 'verdictAppealCase')

      expect(
        verdictAppealInclude?.include?.map((node) => node.as).sort(),
      ).toEqual([
        'appealEventLogs',
        'courtSessions',
        'sentAppealSummonses',
        'statementDeadlines',
      ])
    })

    it('shows the type and the progress between the defendant and the review decision', () => {
      expect(
        caseTables[CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEALED]
          .columnKeys,
      ).toEqual([
        'caseNumberUnderVerdictAppeal',
        'defendants',
        'rulingType',
        'verdictAppealProgressUnderVerdictAppeal',
        'indictmentReviewDecision',
        'subpoenaServiceState',
      ])
    })
  })

  describe('the reviewed list', () => {
    // An accepted court of appeals verdict is an alternative to the district
    // court rule, not an addition to it: the district court review of such a
    // defendant may well have been to appeal. What applies to both - not sent
    // to enforcement, not closed without it - stays outside the choice.
    //
    // The district court rule does not ask about the verdict appeal at all. A
    // co-defendant whose district court verdict was accepted and is still
    // waiting to be served stays here when the appeal is completed, beside
    // the review list: the office keeps following that defendant's own
    // progress while it processes the completed appeal.
    it('lists a defendant whose court of appeals verdict is accepted, beside the district court rule', async () => {
      const sql = await membershipSql(
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REVIEWED,
      )

      expect(sql).toContain(
        `("defendants"."is_sent_to_prison_admin" IS NOT true AND "defendants"."is_closed_without_enforcement" IS NOT true AND (( ${completedVerdictAppeal} AND "defendants"."appeal_verdict_review_decision" = 'ACCEPT') OR ("defendants"."indictment_review_decision" = 'ACCEPT' AND `,
      )
      // The district court rule keeps everything it asked before it became
      // one of two: a judgment, inside its appeal window.
      expect(sql).toContain(
        `>= ((date_trunc('day', NOW() AT TIME ZONE 'UTC') - INTERVAL '28 days') AT TIME ZONE 'UTC')) AND verdict.created = ( SELECT MAX(v2.created) FROM verdict v2 WHERE v2.defendant_id = "defendants".id ) )) AND "Case"."indictment_ruling_decision" = 'RULING')))) WHERE`,
      )
      expect(sql.split('"appeal_case"')).toHaveLength(2)
    })

    it('shows the case number that carries the court of appeals number', () => {
      expect(
        caseTables[CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REVIEWED]
          .columnKeys[0],
      ).toBe('caseNumberAfterVerdictAppeal')
      expect(
        rowsOf(
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REVIEWED,
          completedCase(),
        ).map((row) => row.completedVerdictAppeal?.appealCaseNumber),
      ).toEqual(['555/2026', '555/2026'])
    })
  })

  describe('the leave to appeal list', () => {
    // The defendant asking for leave to appeal the district court verdict, or
    // the public prosecution asking for leave to appeal the court of appeals
    // verdict. Either way not a defendant closed without enforcement.
    //
    // The defendant's own request does not ask about the verdict appeal: a
    // co-defendant who has asked for leave stays here when the appeal is
    // completed, beside the review list.
    it('lists a defendant whose court of appeals verdict the public prosecution wants to appeal', async () => {
      const sql = await membershipSql(
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REQUESTED_APPEAL,
      )

      expect(sql).toContain(
        `("defendants"."is_closed_without_enforcement" IS NOT true AND (EXISTS ( SELECT 1 FROM verdict WHERE verdict.defendant_id = defendants.id AND verdict.defendant_has_requested_appeal = TRUE`,
      )
      expect(sql).toContain(
        `) OR ( ${completedVerdictAppeal} AND "defendants"."appeal_verdict_review_decision" = 'REQUEST_LEAVE_TO_APPEAL')))`,
      )
      expect(sql.split('"appeal_case"')).toHaveLength(2)
    })

    it('shows the case number that carries the court of appeals number', () => {
      expect(
        caseTables[
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REQUESTED_APPEAL
        ].columnKeys[0],
      ).toBe('caseNumberAfterVerdictAppeal')
      expect(
        rowsOf(
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REQUESTED_APPEAL,
          completedCase(),
        ).map((row) => row.completedVerdictAppeal?.appealCaseNumber),
      ).toEqual(['555/2026', '555/2026'])
    })
  })

  // A decision is only ever asked about beside the completed verdict appeal.
  // It cannot be taken before the court completes the appeal, but a completed
  // appeal can be reopened, and the decision then describes a verdict that is
  // no longer out.
  it.each([
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW,
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REVIEWED,
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_REQUESTED_APPEAL,
  ])(
    'asks %s for the decision only of a completed verdict appeal',
    async (tableType) => {
      const sql = await membershipSql(tableType)

      expect(sql.split('"appeal_verdict_review_decision"')).toHaveLength(2)
      expect(sql).toContain(
        `( ${completedVerdictAppeal} AND "defendants"."appeal_verdict_review_decision"`,
      )
    },
  )

  // The other lists say nothing about a completed verdict appeal, except the
  // list of acquittals, which caseTable.publicProsecutionOfficeAcquitted.spec
  // covers. The list of new cases needs no rule: a returning case already has a
  // reviewer. For the rest, what moves a court of appeals verdict through them
  // is not recorded yet.
  it.each([
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_NEW,
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEAL_PERIOD_EXPIRED,
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_SENT_TO_PRISON_ADMIN,
    CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_CLOSED_WITHOUT_ENFORCEMENT,
  ])('leaves %s as it was', async (tableType) => {
    expect(await membershipSql(tableType)).not.toContain('"appeal_case"')
  })

  describe('rows', () => {
    // Through the list's own displayCases, as the service builds rows: the
    // number depends on the list naming the expander that carries the appeal.
    const inReviewRows = (theCase: repository.Case) =>
      toDisplayCases(
        [theCase],
        caseTableWhereOptions[
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_IN_REVIEW
        ](officeUser).displayCases,
      )

    const caseNumberCell = (row: CaseTableRowCase) =>
      caseTableCellGenerators.caseNumberAfterVerdictAppeal.generate(
        row,
        officeUser,
      ).value

    it('gives every defendant a row that carries the completed verdict appeal', () => {
      const rows = inReviewRows(
        caseWith({
          id: 'verdict_appeal_id',
          appealCaseNumber: '555/2026',
          appealState: AppealCaseState.COMPLETED,
        }),
      )

      expect(rows.map((row) => row.defendants?.map((d) => d.id))).toEqual([
        ['defendant_1'],
        ['defendant_2'],
      ])

      for (const row of rows) {
        expect(caseNumberCell(row)).toEqual(
          expect.objectContaining({
            strList: ['555/2026', 'HDR: S-222/2021', '007-2020-56798'],
          }),
        )
        // The row is about the case, not the appeal: it must open the case and
        // offer no appeal action, which is what an appeal id on the row means.
        expect(row.appeal).toBeUndefined()
      }
    })

    // A defendant still in review while a co-defendant's appeal is before the
    // court: the appeal has a number, and the row must not be labelled with it.
    // Nor may an appeal the court has confirmed but not yet completed - its
    // outcome is not out, and the number on the row would give that away.
    it.each([
      AppealCaseState.APPEALED,
      AppealCaseState.RECEIVED,
      AppealCaseState.READY_TO_COMPLETE,
      AppealCaseState.WITHDRAWN,
      undefined,
    ])(
      'shows no court of appeals number for an appeal in state %s',
      (appealState) => {
        const rows = inReviewRows(
          caseWith({
            id: 'verdict_appeal_id',
            appealCaseNumber: '555/2026',
            appealState,
          }),
        )

        expect(rows).toHaveLength(2)

        for (const row of rows) {
          expect(row.completedVerdictAppeal).toBeUndefined()
          expect(caseNumberCell(row)).toEqual(
            expect.objectContaining({
              strList: ['', 'HDR: S-222/2021', '007-2020-56798'],
            }),
          )
        }
      },
    )

    // Type, service, prosecutor and deadline, in the order the list shows them.
    const appealAwareCells = (row: CaseTableRowCase) => {
      const value = (
        key:
          | 'rulingTypeAfterVerdictAppeal'
          | 'subpoenaServiceStateAfterVerdictAppeal'
          | 'indictmentReviewerAfterVerdictAppeal'
          | 'indictmentAppealDeadlineAfterVerdictAppeal',
      ) =>
        caseTableCellGenerators[key].generate(row, officeUser).value as
          | { text?: string; str?: string }
          | undefined

      return [
        value('rulingTypeAfterVerdictAppeal')?.text,
        value('subpoenaServiceStateAfterVerdictAppeal')?.text,
        value('indictmentReviewerAfterVerdictAppeal')?.str,
        value('indictmentAppealDeadlineAfterVerdictAppeal')?.str,
      ]
    }

    // The deadline is the appeal window counted from the date the court of
    // appeals recorded for its conclusion, not from the district court's.
    it.each([
      [AppealRulingType.VERDICT, 'Dómur'],
      [AppealRulingType.RULING, 'Úrskurður'],
    ])(
      'answers type, service, prosecutor and deadline from a completed verdict appeal concluded with %s',
      (appealRulingType, expectedType) => {
        const rows = inReviewRows(
          caseWith({
            id: 'verdict_appeal_id',
            appealCaseNumber: '555/2026',
            appealState: AppealCaseState.COMPLETED,
            appealRulingType,
            appealRulingDate: new Date('2026-11-02T12:00:00Z'),
          }),
        )

        expect(rows).toHaveLength(2)

        for (const row of rows) {
          expect(appealAwareCells(row)).toEqual([
            expectedType,
            undefined,
            'Appeal Prosecutor',
            '30.11.2026',
          ])
        }
      },
    )

    it('leaves the deadline empty for a completed verdict appeal without a recorded date', () => {
      const [row] = inReviewRows(
        caseWith({
          id: 'verdict_appeal_id',
          appealState: AppealCaseState.COMPLETED,
          appealRulingType: AppealRulingType.VERDICT,
        }),
      )

      expect(appealAwareCells(row)[3]).toBeUndefined()
    })

    // Nobody arguing the appeal is not a reason to name the prosecutor who
    // read the district court verdict over: the row is not theirs.
    it('names no prosecutor for a completed verdict appeal without an appeal prosecutor', () => {
      const rows = inReviewRows(
        caseWith(
          {
            id: 'verdict_appeal_id',
            appealState: AppealCaseState.COMPLETED,
            appealRulingType: AppealRulingType.VERDICT,
          },
          { appealProsecutor: undefined },
        ),
      )

      expect(rows).toHaveLength(2)

      for (const row of rows) {
        expect(appealAwareCells(row)[2]).toBeUndefined()
      }
    })

    // The appeal has everything a completed one has, bar the state: the
    // columns must go on answering for the district court round.
    it.each([AppealCaseState.READY_TO_COMPLETE, AppealCaseState.WITHDRAWN])(
      'answers from the district court round for an appeal in state %s',
      (appealState) => {
        const rows = inReviewRows(
          caseWith({
            id: 'verdict_appeal_id',
            appealCaseNumber: '555/2026',
            appealState,
            appealRulingType: AppealRulingType.RULING,
            appealRulingDate: new Date('2026-11-02T12:00:00Z'),
          }),
        )

        expect(rows).toHaveLength(2)

        for (const row of rows) {
          expect(appealAwareCells(row)).toEqual([
            'Dómur',
            'Frestur liðinn',
            'District Reviewer',
            '30.3.2026',
          ])
        }
      },
    )

    const appealedRows = (theCase: repository.Case) =>
      toDisplayCases(
        [theCase],
        caseTableWhereOptions[
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_APPEALED
        ](officeUser).displayCases,
      )

    // Number and progress, as the appealed list shows them.
    const appealedCells = (row: CaseTableRowCase) => [
      (
        caseTableCellGenerators.caseNumberUnderVerdictAppeal.generate(
          row,
          officeUser,
        ).value as { strList: string[] }
      ).strList[0],
      (
        caseTableCellGenerators.verdictAppealProgressUnderVerdictAppeal.generate(
          row,
          officeUser,
        ).value as { text?: string } | undefined
      )?.text,
    ]

    it.each([
      ['not sent', {}, '', 'Nýtt'],
      ['sent', { sentAppealSummonses: [{ id: 'summons' }] }, '', 'Sent'],
      ['received', { appealCaseNumber: '555/2026' }, '555/2026', 'Móttekið'],
      [
        'withdrawn',
        {
          appealState: AppealCaseState.WITHDRAWN,
          appealCaseNumber: '555/2026',
        },
        '555/2026',
        undefined,
      ],
    ])(
      'gives every defendant on the appealed list the number and progress of an appeal %s',
      (_, appeal, expectedNumber, expectedProgress) => {
        const rows = appealedRows(
          caseWith({
            id: 'verdict_appeal_id',
            appealState: AppealCaseState.APPEALED,
            ...appeal,
          }),
        )

        expect(rows.map((row) => row.defendants?.map((d) => d.id))).toEqual([
          ['defendant_1'],
          ['defendant_2'],
        ])

        for (const row of rows) {
          expect(appealedCells(row)).toEqual([expectedNumber, expectedProgress])
          // The row is about the case, not the appeal - see above.
          expect(row.appeal).toBeUndefined()
        }
      },
    )

    // A fine appealed as a ruling, or a verdict appealed before appeal cases
    // were kept: there is no verdict appeal to follow, and "Nýtt" would claim
    // one is waiting to be sent.
    it('shows no number and no progress on the appealed list for a case without a verdict appeal', () => {
      const rows = appealedRows(
        caseWith(undefined, {
          indictmentRulingDecision: CaseIndictmentRulingDecision.FINE,
        }),
      )

      expect(rows).toHaveLength(2)

      for (const row of rows) {
        expect(appealedCells(row)).toEqual(['', undefined])
      }
    })

    // The ruling appeal of a fine is the case-level appeal. Its number was on
    // the list before the verdict appeal was, and stays.
    it('keeps the number of a case-level appeal on the appealed list, with no progress', () => {
      const rows = appealedRows(
        caseWith(undefined, {
          indictmentRulingDecision: CaseIndictmentRulingDecision.FINE,
          appealCase: { id: 'ruling_appeal_id', appealCaseNumber: '123/2026' },
        }),
      )

      expect(rows).toHaveLength(2)

      for (const row of rows) {
        expect(appealedCells(row)).toEqual(['123/2026', undefined])
      }
    })

    it('answers from the district court round for a case without a verdict appeal', () => {
      const rows = inReviewRows(caseWith())

      expect(rows).toHaveLength(2)

      for (const row of rows) {
        expect(caseNumberCell(row)).toEqual(
          expect.objectContaining({
            strList: ['', 'HDR: S-222/2021', '007-2020-56798'],
          }),
        )
        expect(appealAwareCells(row)).toEqual([
          'Dómur',
          'Frestur liðinn',
          'District Reviewer',
          '30.3.2026',
        ])
      }
    })
  })
})
