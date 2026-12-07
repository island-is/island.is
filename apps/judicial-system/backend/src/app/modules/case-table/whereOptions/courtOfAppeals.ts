import { Op } from 'sequelize'

import { AppealCaseState } from '@island.is/judicial-system/types'

import {
  CaseWhereOptions,
  expandCasesWithAppeals,
  presentVerdictAppealAsRowAppeal,
} from '../caseTable.types'
import { courtOfAppealsCasesAccessWhereOptions } from './access'
import { buildHasSentAppealSummonsCondition } from './conditions'

// Court of appeals cases

export const courtOfAppealsCasesInProgressWhereOptions =
  (): CaseWhereOptions => ({
    includes: {
      appealCase: {
        attributes: [],
        required: false,
        where: {
          appeal_state: [AppealCaseState.RECEIVED, AppealCaseState.WITHDRAWN],
        },
      },
      rulingOrderAppealCases: {
        attributes: [],
        required: false,
        where: {
          appeal_state: [AppealCaseState.RECEIVED, AppealCaseState.WITHDRAWN],
        },
      },
    },
    where: {
      [Op.and]: [
        courtOfAppealsCasesAccessWhereOptions().where,
        {
          [Op.or]: [
            {
              '$appealCase.appeal_state$': [
                AppealCaseState.RECEIVED,
                AppealCaseState.WITHDRAWN,
              ],
            },
            {
              '$rulingOrderAppealCases.appeal_state$': [
                AppealCaseState.RECEIVED,
                AppealCaseState.WITHDRAWN,
              ],
            },
          ],
        },
      ],
    },
    displayCases: expandCasesWithAppeals,
  })

export const courtOfAppealsCasesCompletedWhereOptions =
  (): CaseWhereOptions => ({
    includes: {
      appealCase: {
        attributes: [],
        required: false,
        where: { appeal_state: AppealCaseState.COMPLETED },
      },
      rulingOrderAppealCases: {
        attributes: [],
        required: false,
        where: { appeal_state: AppealCaseState.COMPLETED },
      },
    },
    where: {
      [Op.and]: [
        courtOfAppealsCasesAccessWhereOptions().where,
        {
          [Op.or]: [
            { '$appealCase.appeal_state$': AppealCaseState.COMPLETED },
            {
              '$rulingOrderAppealCases.appeal_state$':
                AppealCaseState.COMPLETED,
            },
          ],
        },
      ],
    },
    displayCases: expandCasesWithAppeals,
  })

// Appealed verdicts

// A verdict appeal enters these lists only once an appeal summons has been
// sent to the court. The access options cannot be relied on for that: they
// admit a case, and a case the court reaches through a ruling appeal passes
// them while its verdict appeal is still being prepared. So all three lists ask
// for the sent summons themselves.
//
// In progress from the court's point of view means the appeal has not been
// disposed of: sent to the court and waiting to be received, or received and
// being worked on. A withdrawn appeal is finished, not in progress - which is
// where this parts company with the ruling-appeal list above, on the design's
// word (the withdrawn tag appears under Niðurstaða in "Afgreidd mál"). So is an
// appeal the court has confirmed, though its outcome is not yet released.
export const courtOfAppealsVerdictAppealsInProgressWhereOptions =
  (): CaseWhereOptions => ({
    includes: {
      // The access options reference the ruling appeal by alias, so it has to
      // be joined even though these lists say nothing about it.
      appealCase: { attributes: [], required: false },
      verdictAppealCase: {
        attributes: [],
        required: true,
        where: {
          appeal_state: [AppealCaseState.APPEALED, AppealCaseState.RECEIVED],
        },
      },
    },
    where: {
      [Op.and]: [
        courtOfAppealsCasesAccessWhereOptions().where,
        {
          '$verdictAppealCase.appeal_state$': [
            AppealCaseState.APPEALED,
            AppealCaseState.RECEIVED,
          ],
        },
        buildHasSentAppealSummonsCondition(),
      ],
    },
    displayCases: presentVerdictAppealAsRowAppeal,
  })

// Appeals the court has confirmed and has still to complete. The court
// completes them from this list in bulk, so each row carries its appeal case
// id. These appeals stay on the completed list as well.
export const courtOfAppealsVerdictAppealsReadyToCompleteWhereOptions =
  (): CaseWhereOptions => ({
    includes: {
      appealCase: { attributes: [], required: false },
      verdictAppealCase: {
        attributes: [],
        required: true,
        where: { appeal_state: AppealCaseState.READY_TO_COMPLETE },
      },
    },
    where: {
      [Op.and]: [
        courtOfAppealsCasesAccessWhereOptions().where,
        {
          '$verdictAppealCase.appeal_state$': AppealCaseState.READY_TO_COMPLETE,
        },
        buildHasSentAppealSummonsCondition(),
      ],
    },
    displayCases: presentVerdictAppealAsRowAppeal,
  })

export const courtOfAppealsVerdictAppealsCompletedWhereOptions =
  (): CaseWhereOptions => ({
    includes: {
      appealCase: { attributes: [], required: false },
      verdictAppealCase: {
        attributes: [],
        required: true,
        where: {
          appeal_state: [
            AppealCaseState.READY_TO_COMPLETE,
            AppealCaseState.COMPLETED,
            AppealCaseState.WITHDRAWN,
          ],
        },
      },
    },
    where: {
      [Op.and]: [
        courtOfAppealsCasesAccessWhereOptions().where,
        {
          '$verdictAppealCase.appeal_state$': [
            AppealCaseState.READY_TO_COMPLETE,
            AppealCaseState.COMPLETED,
            AppealCaseState.WITHDRAWN,
          ],
        },
        buildHasSentAppealSummonsCondition(),
      ],
    },
    displayCases: presentVerdictAppealAsRowAppeal,
  })
