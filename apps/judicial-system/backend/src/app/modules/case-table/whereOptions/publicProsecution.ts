import { Op } from 'sequelize'

import {
  CaseIndictmentRulingDecision,
  type User,
} from '@island.is/judicial-system/types'

import {
  CaseWhereOptions,
  presentCasesAfterVerdictAppeal,
  presentVerdictAppealAsRowAppeal,
} from '../caseTable.types'
import { publicProsecutionIndictmentsAccessWhereOptions } from './access'
import {
  buildHasAppealedVerdictCondition,
  buildHasCompletedVerdictAppealCondition,
  buildHasDefendantWithNullAppealVerdictReviewDecisionCondition,
  buildHasDefendantWithNullReviewDecisionCondition,
} from './conditions'

// Public prosecution indictments
// Specific for prosecutors at the public prosecutor office

// These two lists are this user's own review work, so they narrow the access
// options back to the cases that are theirs to review. The access options are
// wider than that on purpose - they also carry every appealed verdict, whoever
// reviewed it - and without this restriction an appealed case the user never
// touched would surface as one of their cases to review.
//
// A case can be theirs to review twice. The district court verdict is assigned
// to a reviewer. The court of appeals verdict is not assigned: it goes to the
// prosecutor who argued the appeal, from the moment the court completes the
// verdict appeal, which is when it releases the outcome.
//
// Each asks that its column is set before comparing it. The reviewed list
// negates these, and a comparison with a column that is null is neither true
// nor false: negated it is still neither, and the case would be dropped from a
// list it belongs on. A verdict appeal with no appeal prosecutor assigned is
// enough to get there. With the null check first the comparison is false.
const isReviewedByUser = (user: User) => ({
  [Op.and]: [
    { indictment_reviewer_id: { [Op.not]: null } },
    { indictment_reviewer_id: user.id },
  ],
})

const isReturnedToUser = (user: User) => ({
  [Op.and]: [
    { appeal_prosecutor_id: { [Op.not]: null } },
    { appeal_prosecutor_id: user.id },
    buildHasCompletedVerdictAppealCondition(true),
  ],
})

// Either verdict still has a defendant this user has not decided on.
//
// A completed verdict appeal ends the district court round, also for a
// defendant it left undecided: the defence can appeal before the reviewer
// decides, and the decision is locked once the court of appeals has the
// appeal. Such a case would otherwise never leave the review list.
const isInReviewByUser = (user: User) => ({
  [Op.or]: [
    {
      [Op.and]: [
        isReviewedByUser(user),
        buildHasDefendantWithNullReviewDecisionCondition(true),
        buildHasCompletedVerdictAppealCondition(false),
      ],
    },
    {
      [Op.and]: [
        isReturnedToUser(user),
        buildHasDefendantWithNullAppealVerdictReviewDecisionCondition(true),
      ],
    },
  ],
})

export const publicProsecutionIndictmentsInReviewWhereOptions = (
  user: User,
): CaseWhereOptions => ({
  where: {
    [Op.and]: [
      publicProsecutionIndictmentsAccessWhereOptions(user),
      isInReviewByUser(user),
    ],
  },
  displayCases: presentCasesAfterVerdictAppeal,
})

// A review this user has finished, of either verdict - unless the case is back
// with them for the other one. The reviewer of the district court verdict who
// goes on to argue the appeal has the case here until the court of appeals
// completes the appeal, on the review list while they decide on its verdict,
// and here again after. Never on both at once.
export const publicProsecutionIndictmentsReviewedWhereOptions = (
  user: User,
): CaseWhereOptions => ({
  where: {
    [Op.and]: [
      publicProsecutionIndictmentsAccessWhereOptions(user),
      {
        [Op.or]: [
          {
            [Op.and]: [
              isReviewedByUser(user),
              {
                [Op.or]: [
                  buildHasDefendantWithNullReviewDecisionCondition(false),
                  buildHasCompletedVerdictAppealCondition(true),
                ],
              },
            ],
          },
          {
            [Op.and]: [
              isReturnedToUser(user),
              buildHasDefendantWithNullAppealVerdictReviewDecisionCondition(
                false,
              ),
            ],
          },
        ],
      },
      { [Op.not]: isInReviewByUser(user) },
    ],
  },
  displayCases: presentCasesAfterVerdictAppeal,
})

// Which of the cases this user can reach are the appealed ones. The access
// options already let an appealed verdict through whoever reviewed it, so this
// only has to pick them out again - a case they reviewed themselves belongs
// here too once it is appealed.
//
// Heightened security needs no mention here. Every route into the access
// options implies it: the appeal route ANDs it, and being the reviewer or the
// appeal prosecutor is one of the exemptions, so a case that is reachable at
// all already satisfies it.
//
// One row per case - unlike the office's list of the same name, which gives
// each defendant a row of their own - and that row is about the verdict appeal,
// which is what the columns read. A verdict appealed before appeal cases were
// kept has none, and its row simply has no appeal to show.
export const publicProsecutionIndictmentsAppealedWhereOptions = (
  user: User,
): CaseWhereOptions => ({
  where: {
    [Op.and]: [
      publicProsecutionIndictmentsAccessWhereOptions(user),
      { indictment_ruling_decision: CaseIndictmentRulingDecision.RULING },
      buildHasAppealedVerdictCondition(),
    ],
  },
  displayCases: presentVerdictAppealAsRowAppeal,
  // On this list a case is the user's when they argue the appeal. The office
  // brings indictments of its own, and having prosecuted one in the district
  // court does not make its appeal theirs.
  isMyCase: (theCase) => theCase.appealProsecutorId === user.id,
})
