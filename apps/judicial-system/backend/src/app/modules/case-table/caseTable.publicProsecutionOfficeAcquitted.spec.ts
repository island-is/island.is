import type { User } from '@island.is/judicial-system/types'
import {
  AppealCaseState,
  CaseTableType,
  InstitutionType,
  UserRole,
} from '@island.is/judicial-system/types'

import * as repository from '../repository'
import { captureSql, initCaseTableModels } from './caseTable.sqlProbe'
import { toDisplayCases } from './caseTable.types'
import { getGlobalIncludes } from './caseTable.utils'
import { caseTableWhereOptions } from './caseTable.whereOptions'

/**
 * The public prosecution office's list of acquittals reads the record on the
 * verdict that counts for each defendant: the district court verdict, or the
 * court of appeals verdict once the verdict appeal is completed and the
 * defendant is party to it. Membership is decided in SQL, so it is asserted on
 * the SQL.
 */
describe('public prosecution office list of acquittals', () => {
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

  const membershipSql = async () => {
    const whereOptions =
      caseTableWhereOptions[
        CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_ACQUITTED
      ](officeUser)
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

  const appealVerdictInEffect = `EXISTS ( SELECT 1 FROM "appeal_case" ac JOIN "appeal_event_log" appealed ON appealed."appeal_case_id" = ac."id" WHERE ac."case_id" = "defendants"."case_id" AND ac."appeal_type" = 'VERDICT' AND ac."appeal_state" = 'COMPLETED' AND appealed."defendant_id" = "defendants"."id" AND appealed."event_type" = 'APPEALED' AND NOT EXISTS ( SELECT 1 FROM "appeal_event_log" later WHERE later."appeal_case_id" = ac."id" AND later."defendant_id" = appealed."defendant_id" AND later."event_type" IN ('APPEALED', 'APPEAL_WITHDRAWN') AND (later."user_role" IN ('PROSECUTOR', 'PROSECUTOR_REPRESENTATIVE')) = (appealed."user_role" IN ('PROSECUTOR', 'PROSECUTOR_REPRESENTATIVE')) AND ( later."created" > appealed."created" OR ( later."created" = appealed."created" AND later."event_type" = 'APPEAL_WITHDRAWN' ) ) ) )`

  const districtAcquittal = `EXISTS ( SELECT 1 FROM verdict WHERE verdict.defendant_id = defendants.id AND verdict.is_acquitted_by_public_prosecution_office = TRUE AND verdict.appeal_date IS NULL AND verdict.created = ( SELECT MAX(v2.created) FROM verdict v2 WHERE v2.defendant_id = defendants.id ) )`

  const appealAcquittal = `EXISTS ( SELECT 1 FROM appeal_verdict WHERE appeal_verdict.defendant_id = defendants.id AND appeal_verdict.is_acquitted_by_public_prosecution_office = TRUE )`

  it('keeps out defendants closed without enforcement', async () => {
    expect(await membershipSql()).toContain(
      '"defendants"."is_closed_without_enforcement" IS NOT true',
    )
  })

  it('reads the district court acquittal while the court of appeals verdict does not count', async () => {
    expect(await membershipSql()).toContain(
      `(("defendants"."indictment_review_decision" = 'ACCEPT' AND ${districtAcquittal} AND NOT ${appealVerdictInEffect} )`,
    )
  })

  it('reads the court of appeals acquittal once that verdict counts', async () => {
    expect(await membershipSql()).toContain(
      `OR ( ${appealVerdictInEffect} AND ${appealAcquittal}))`,
    )
  })

  it('still asks for a reviewer at the case level', async () => {
    expect(await membershipSql()).toContain(
      '"Case"."indictment_reviewer_id" IS NOT NULL',
    )
  })

  // The tag column reads the verdict that counts from the row, so the rows of
  // this list have to carry a completed verdict appeal like the review list's.
  describe('rows', () => {
    const rowsOf = (verdictAppealCase: Record<string, unknown>) => {
      const json = {
        id: 'case_id',
        defendants: [{ id: 'defendant_1', eventLogs: [] }],
        verdictAppealCase,
      }

      return toDisplayCases(
        [{ ...json, toJSON: () => json } as unknown as repository.Case],
        caseTableWhereOptions[
          CaseTableType.PUBLIC_PROSECUTION_OFFICE_INDICTMENTS_ACQUITTED
        ](officeUser).displayCases,
      )
    }

    it('carries a completed verdict appeal', () => {
      const appeal = { appealState: AppealCaseState.COMPLETED }

      expect(rowsOf(appeal)[0].completedVerdictAppeal).toBe(appeal)
    })

    it('carries no verdict appeal that is not completed', () => {
      expect(
        rowsOf({ appealState: AppealCaseState.RECEIVED })[0]
          .completedVerdictAppeal,
      ).toBeUndefined()
    })
  })
})
