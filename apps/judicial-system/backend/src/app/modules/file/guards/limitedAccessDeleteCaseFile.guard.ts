import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common'

import {
  CaseFileCategory,
  isCompletedCase,
  isDefenceUser,
  isIndictmentCase,
  isRequestCase,
  User,
} from '@island.is/judicial-system/types'

import { Case, CaseFile, CivilClaimant, Defendant } from '../../repository'

@Injectable()
export class LimitedAccessDeleteCaseFileGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()

    const user: User = request.user?.currentUser

    if (!user) {
      throw new InternalServerErrorException('Missing user')
    }

    const theCase: Case = request.case

    if (!theCase) {
      throw new InternalServerErrorException('Missing case')
    }

    const caseFile: CaseFile = request.caseFile

    if (!caseFile) {
      throw new InternalServerErrorException('Missing case file')
    }

    if (!isDefenceUser(user)) {
      // Only defence users can delete limited access case files
      return false
    }

    const { category, defendantId, civilClaimantId } = caseFile

    if (!category) {
      return false
    }

    if (isRequestCase(theCase.type)) {
      // The defence appeal files of a request case can be deleted by a
      // defender of a defendant on the case, once the case is completed - an
      // appeal brief is uploaded before the appeal itself is filed. The
      // defence appeals collectively, so the files are shared among the
      // defenders on the case. No civil claimants in request cases.
      return (
        isCompletedCase(theCase.state) &&
        Defendant.isDefenderOfRequestCaseDefendant(
          user.nationalId,
          theCase.defendants,
        ) &&
        [
          CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
          CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE,
          CaseFileCategory.DEFENDANT_APPEAL_STATEMENT,
          CaseFileCategory.DEFENDANT_APPEAL_STATEMENT_CASE_FILE,
          CaseFileCategory.DEFENDANT_APPEAL_CASE_FILE,
        ].includes(category)
      )
    }

    if (!isIndictmentCase(theCase.type)) {
      // Other case types not allowed
      return false
    }

    const defendant = theCase.defendants?.find((d) => d.id === defendantId)
    const civilClaimant = theCase.civilClaimants?.find(
      (c) => c.id === civilClaimantId,
    )

    const isDistrictConfirmed =
      (defendant &&
        Defendant.isConfirmedDefenderOfDefendant(user.nationalId, [
          defendant,
        ])) ||
      (civilClaimant &&
        CivilClaimant.isConfirmedSpokespersonOfCivilClaimant(user.nationalId, [
          civilClaimant,
        ]))

    // Confirmed appeal advocates may remove their own greinargerð (and its
    // attachments). Post-filing lock (and Landsréttur case-number lock) is
    // enforced by DeleteAppealCaseFileGuard with a specific message. Checked
    // before the district list so a dual-confirmed advocate is not blocked
    // from deleting a pre-filing statement by the narrower district set.
    const isAppealConfirmed =
      (defendant &&
        Defendant.isConfirmedAppealDefenderOfDefendant(user.nationalId, [
          defendant,
        ])) ||
      (civilClaimant &&
        CivilClaimant.isConfirmedAppealSpokespersonOfCivilClaimant(
          user.nationalId,
          [civilClaimant],
        ))

    if (
      isAppealConfirmed &&
      [
        CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT,
        CaseFileCategory.DEFENDANT_VERDICT_APPEAL_STATEMENT_CASE_FILE,
      ].includes(category)
    ) {
      // Allow through to DeleteAppealCaseFileGuard, which locks after filing
      // (and after Landsréttur has a case number) with a specific message.
      return true
    }

    if (
      isDistrictConfirmed &&
      [
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF,
        CaseFileCategory.DEFENDANT_APPEAL_BRIEF_CASE_FILE,
        CaseFileCategory.DEFENDANT_APPEAL_STATEMENT,
        CaseFileCategory.DEFENDANT_APPEAL_STATEMENT_CASE_FILE,
        CaseFileCategory.DEFENDANT_APPEAL_CASE_FILE,
      ].includes(category)
    ) {
      return true
    }

    return false
  }
}
