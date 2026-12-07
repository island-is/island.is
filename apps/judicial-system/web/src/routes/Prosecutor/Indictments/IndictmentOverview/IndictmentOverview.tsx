import type { FC } from 'react'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { useRouter } from 'next/router'

import { Accordion, AccordionItem, Box, Text } from '@island.is/island-ui/core'
import { getStandardUserDashboardRoute } from '@island.is/judicial-system/consts'
import { formatDate } from '@island.is/judicial-system/formatters'
import {
  Feature,
  isCompletedCase,
  isProsecutionUser,
  isRulingOrDismissalCase,
} from '@island.is/judicial-system/types'
import { titles } from '@island.is/judicial-system-web/messages'
import {
  AllIndictmentCaseFiles,
  AppealCaseFilesOverview,
  AppealCourtSessionScheduledCard,
  AppealRulingModifiedAlert,
  BlueBox,
  Conclusion,
  CourtCaseInfo,
  DuplicateIndictmentModal,
  FeatureContext,
  FormContentContainer,
  FormContext,
  FormFooter,
  IndictmentCaseScheduledCard,
  InfoCardActiveIndictment,
  InfoCardClosedIndictment,
  PageHeader,
  PageLayout,
  PageTitle,
  RulingModifiedAlert,
  SectionHeading,
  UserContext,
  VerdictAppealConclusion,
  VerdictAppealFiles,
} from '@island.is/judicial-system-web/src/components'
import { isVerdictAppealPastReview } from '@island.is/judicial-system-web/src/components/Cards/VerdictTimelineCard/prosecutionVerdictAppeal.logic'
import ReviewerVerdictTimelineCard from '@island.is/judicial-system-web/src/components/Cards/VerdictTimelineCard/ReviewerVerdictTimelineCard'
import VerdictTimelineBody from '@island.is/judicial-system-web/src/components/Cards/VerdictTimelineCard/VerdictTimelineBody'
import InputPenalties from '@island.is/judicial-system-web/src/components/Inputs/InputPenalties'
import VerdictStatusAlert from '@island.is/judicial-system-web/src/components/VerdictStatusAlert/VerdictStatusAlert'
import {
  AppealCaseState,
  CaseIndictmentRulingDecision,
  CaseState,
  IndictmentDecision,
  UserRole,
} from '@island.is/judicial-system-web/src/graphql/schema'
import { ReviewDecision } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/ReviewDecision/ReviewDecision'
import type { ReviewDecisions } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/ReviewDecision/ReviewDecision.logic'
import { getChangedReviewDecisions } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/ReviewDecision/ReviewDecision.logic'
import { ReviewDecisionModal } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/ReviewDecision/ReviewDecisionModal'
import type { ModalId } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/utils'
import {
  CONFIRM_PROSECUTOR_DECISION,
  DUPLICATE_INDICTMENT,
  isConfirmProsecutorDecisionModal,
  isDuplicateIndictmentModal,
} from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/utils'
import { useAppealCaseBanner } from '@island.is/judicial-system-web/src/utils/hooks'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'

import type { AppealVerdictReviewDecisions } from './AppealVerdictReview.logic'
import {
  getAppealVerdictReviewDecisions,
  getAppealVerdictReviewItems,
  getChangedAppealVerdictReviewDecisions,
  getDefendantsRequiringAppealVerdictReview,
  isAppealVerdictReviewer,
  isAppealVerdictReviewMissing,
  wasAppealVerdictReviewed,
} from './AppealVerdictReview.logic'
import { AppealVerdictReviewDecision } from './AppealVerdictReviewDecision'
import { AppealVerdictReviewDecisionModal } from './AppealVerdictReviewDecisionModal'
import { strings } from './IndictmentOverview.strings'

const IndictmentOverview: FC = () => {
  const { user } = useContext(UserContext)
  const { features, isLoading: isLoadingFeatures } = useContext(FeatureContext)
  const { workingCase, isLoadingWorkingCase, caseNotFound } =
    useContext(FormContext)

  const { formatMessage } = useIntl()
  const router = useRouter()

  const caseHasBeenReceivedByCourt = workingCase.state === CaseState.RECEIVED
  const latestDate = workingCase.courtDate ?? workingCase.arraignmentDate
  const caseIsClosed = isCompletedCase(workingCase.state)

  // The case is back from the court of appeals and this user, who argued the
  // appeal, decides on that court's verdict. The page is then about that
  // verdict: what it shows of the district court round - the service of its
  // verdict, the reviewer's card and decision, the penalties note - steps
  // aside, also when this user reviewed the district court verdict too.
  const isAppealVerdictReviewerOfClosedCase =
    caseIsClosed && isAppealVerdictReviewer(workingCase, user)

  const isReviewingAppealVerdict =
    isAppealVerdictReviewerOfClosedCase &&
    features.includes(Feature.INDICTMENT_APPEAL)

  // Until the features are known the page cannot tell which round this user
  // is here for, and "not loaded yet" reads as hidden. Rather than show the
  // district court round and then replace it, the page waits.
  const isWaitingForFeatures =
    isLoadingFeatures && isAppealVerdictReviewerOfClosedCase

  const shouldDisplayReviewDecision =
    caseIsClosed &&
    !isReviewingAppealVerdict &&
    workingCase.indictmentReviewer?.id === user?.id

  const isFine =
    workingCase.indictmentRulingDecision === CaseIndictmentRulingDecision.FINE

  const isRuling =
    workingCase.indictmentRulingDecision === CaseIndictmentRulingDecision.RULING

  const indictmentAppealDeadlineIsInThePast =
    workingCase.indictmentVerdictAppealDeadlineExpired ?? false

  // Once the appeal has moved past the reviewer - received by the court of
  // appeals, and completed after it - the decision that made it is no longer
  // theirs to change. The backend refuses it too; this keeps the page from
  // offering what would be refused.
  const isReviewDecisionLocked = isVerdictAppealPastReview(
    workingCase.verdictAppealCase,
  )

  // Defendants whose indictment was cancelled or dismissed (completed for some)
  // do not receive a verdict, so no review decision is required for them.
  const defendantsRequiringReview = useMemo(
    () =>
      workingCase.defendants?.filter(
        (defendant) => !defendant.indictmentCancelledOrDismissedState,
      ),
    [workingCase.defendants],
  )

  const isReviewMissing = defendantsRequiringReview?.some(
    (defendant) => !defendant.indictmentReviewDecision,
  )

  const defendantsRequiringAppealVerdictReview =
    getDefendantsRequiringAppealVerdictReview(workingCase.defendants)

  // The decisions the page loaded with, kept to tell which of them change.
  // Kept with the case they belong to: the page can stay mounted while the
  // case changes, and another case's decisions must not pass for this one's.
  const [
    loadedAppealVerdictReviewDecisions,
    setLoadedAppealVerdictReviewDecisions,
  ] = useState<{ caseId: string; decisions: AppealVerdictReviewDecisions }>()

  const originalAppealVerdictReviewDecisions =
    loadedAppealVerdictReviewDecisions?.caseId === workingCase.id
      ? loadedAppealVerdictReviewDecisions.decisions
      : undefined

  // Set while rendering, not in an effect: React renders again before it
  // paints, so the page never shows a comparison against no decisions at all,
  // which would offer to finish a review that is already finished.
  if (!originalAppealVerdictReviewDecisions && workingCase.defendants?.length) {
    setLoadedAppealVerdictReviewDecisions({
      caseId: workingCase.id,
      decisions: getAppealVerdictReviewDecisions(workingCase.defendants),
    })
  }

  // Confirming saves only the decisions that changed since the page loaded.
  const changedAppealVerdictReviewDecisions =
    getChangedAppealVerdictReviewDecisions(
      defendantsRequiringAppealVerdictReview,
      originalAppealVerdictReviewDecisions ?? {},
    )

  const appealVerdictReviewItems = getAppealVerdictReviewItems(
    workingCase.verdictAppealCase,
  )

  const [modalVisible, setModalVisible] = useState<ModalId | undefined>()

  // A revoked indictment (withdrawn by the prosecution or cancelled by the
  // court) can be copied into a new draft case by the prosecution
  const canDuplicateIndictment =
    isProsecutionUser(user) &&
    caseIsClosed &&
    (workingCase.indictmentRulingDecision ===
      CaseIndictmentRulingDecision.WITHDRAWAL ||
      workingCase.indictmentRulingDecision ===
        CaseIndictmentRulingDecision.CANCELLATION)

  const { appealBanner, appealModals } = useAppealCaseBanner()

  const shouldDisplayAppealBanner =
    workingCase.indictmentRulingDecision ===
      CaseIndictmentRulingDecision.DISMISSAL &&
    (workingCase.canBeAppealed ||
      workingCase.hasBeenAppealed ||
      workingCase.appealCase?.appealState === AppealCaseState.COMPLETED ||
      workingCase.appealCase?.appealState === AppealCaseState.WITHDRAWN)

  const [originalReviewDecisions, setOriginalReviewDecisions] =
    useState<ReviewDecisions>({})

  // Store original review decisions when workingCase loads to see if they change
  useEffect(() => {
    if (
      defendantsRequiringReview?.length &&
      defendantsRequiringReview.every((d) => d.id) &&
      !Object.keys(originalReviewDecisions).length
    ) {
      const decisions = defendantsRequiringReview.reduce<ReviewDecisions>(
        (acc, defendant) => {
          acc[defendant.id] = defendant.indictmentReviewDecision
          return acc
        },
        {},
      )
      setOriginalReviewDecisions(decisions)
    }
  }, [defendantsRequiringReview, originalReviewDecisions])

  // Confirming saves only the decisions that changed since the page loaded.
  const changedReviewDecisions = getChangedReviewDecisions(
    defendantsRequiringReview,
    originalReviewDecisions,
  )
  const hasReviewDecisionChanged = changedReviewDecisions.length > 0

  const handleNavigationTo = useCallback(
    (destination: string) => router.push(`${destination}/${workingCase.id}`),
    [router, workingCase.id],
  )

  return (
    <>
      {shouldDisplayAppealBanner && appealBanner}
      <PageLayout
        workingCase={workingCase}
        isLoading={isLoadingWorkingCase || isWaitingForFeatures}
        notFound={caseNotFound}
        isValid={true}
        onNavigationTo={handleNavigationTo}
      >
        <PageHeader
          title={
            caseIsClosed
              ? formatMessage(
                  {
                    id: titles.shared.closedCaseOverview,
                    defaultMessage: titles.shared.closedCaseOverview,
                  },
                  {
                    courtCaseNumber: workingCase.courtCaseNumber,
                  },
                )
              : titles.court.indictments.overview
          }
        />
        <FormContentContainer>
          <PageTitle>
            {caseIsClosed ? strings.completedTitle : strings.inProgressTitle}
          </PageTitle>
          <CourtCaseInfo workingCase={workingCase} />
          {workingCase.defendants?.map(
            (defendant) =>
              !isReviewingAppealVerdict &&
              defendant.verdict && (
                <Box
                  key={`${defendant.id}${defendant.verdict.id}`}
                  marginBottom={2}
                >
                  <VerdictStatusAlert
                    defendant={defendant}
                    verdict={defendant.verdict}
                  />
                </Box>
              ),
          )}
          <div className={stack({ gap: 5 })}>
            <AppealRulingModifiedAlert />
            <RulingModifiedAlert />
            {caseHasBeenReceivedByCourt &&
              workingCase.court &&
              latestDate?.date &&
              workingCase.indictmentDecision !==
                IndictmentDecision.COMPLETING &&
              workingCase.indictmentDecision !==
                IndictmentDecision.REDISTRIBUTING && (
                <Box component="section">
                  <IndictmentCaseScheduledCard
                    court={workingCase.court}
                    indictmentDecision={workingCase.indictmentDecision}
                    courtDate={latestDate.date}
                    courtRoom={latestDate.location}
                    postponedIndefinitelyExplanation={
                      workingCase.postponedIndefinitelyExplanation
                    }
                    courtSessionType={workingCase.courtSessionType}
                  />
                </Box>
              )}
            <AppealCourtSessionScheduledCard
              verdictAppealCase={workingCase.verdictAppealCase}
            />
            {shouldDisplayReviewDecision &&
              isRuling &&
              defendantsRequiringReview && (
                <div className={stack({ gap: 2 })}>
                  {defendantsRequiringReview.map((defendant) => (
                    <ReviewerVerdictTimelineCard
                      key={`${defendant.id}_verdict_timeline`}
                      defendant={defendant}
                      verdictAppealCase={workingCase.verdictAppealCase}
                      indictmentAppealDeadline={
                        workingCase.indictmentAppealDeadline
                      }
                    />
                  ))}
                </div>
              )}
            {isReviewingAppealVerdict && appealVerdictReviewItems.length > 0 && (
              <div className={stack({ gap: 2 })}>
                {defendantsRequiringAppealVerdictReview.map((defendant) => (
                  <BlueBox key={`${defendant.id}_appeal_verdict`}>
                    <SectionHeading
                      title={defendant.name ?? ''}
                      heading="h4"
                      variant="h4"
                      marginBottom={2}
                    />
                    <VerdictTimelineBody
                      eyebrow="Dómur Landsréttar"
                      items={appealVerdictReviewItems}
                    />
                  </BlueBox>
                ))}
              </div>
            )}
            <Box component="section">
              {caseIsClosed ? (
                <InfoCardClosedIndictment
                  // The card describes one appeal, and left to choose it takes
                  // a ruling appeal on the case before the verdict appeal. The
                  // page is about the verdict appeal while its verdict is
                  // being decided on.
                  appealCase={
                    isReviewingAppealVerdict
                      ? workingCase.verdictAppealCase
                      : undefined
                  }
                  displayAppealExpirationInfo={
                    // The defendant's deadline on the district court verdict
                    // is part of the round that steps aside.
                    !isReviewingAppealVerdict &&
                    workingCase.indictmentRulingDecision ===
                      CaseIndictmentRulingDecision.RULING &&
                    (user?.role === UserRole.DEFENDER ||
                      workingCase.indictmentReviewer?.id === user?.id)
                  }
                  displayVerdictViewDate
                />
              ) : (
                <InfoCardActiveIndictment displayVerdictViewDate />
              )}
            </Box>
            {caseIsClosed &&
              isRulingOrDismissalCase(workingCase.indictmentRulingDecision) && (
                <Conclusion
                  title={`${
                    workingCase.indictmentRulingDecision ===
                    CaseIndictmentRulingDecision.RULING
                      ? 'Dóms'
                      : 'Úrskurðar'
                  }orð héraðsdóms`}
                  conclusionText={workingCase.courtSessions?.at(-1)?.ruling}
                  judgeName={workingCase.judge?.name}
                />
              )}
            {workingCase.appealCase?.appealState ===
              AppealCaseState.COMPLETED &&
              workingCase.appealCase?.appealConclusion && (
                <Conclusion
                  title="Úrskurðarorð Landsréttar"
                  conclusionText={workingCase.appealCase?.appealConclusion}
                />
              )}
            <VerdictAppealConclusion />
            {isReviewingAppealVerdict ? (
              <>
                <VerdictAppealFiles />
                <AppealCaseFilesOverview />
                <Accordion dividerOnBottom={false} dividerOnTop={false}>
                  <AccordionItem
                    id="districtCourtCaseFiles"
                    labelVariant="h3"
                    label="Skjöl héraðsdóms"
                  >
                    <div className={stack({ gap: 5 })}>
                      <AllIndictmentCaseFiles hideAppealCaseFiles />
                    </div>
                  </AccordionItem>
                </Accordion>
                <section>
                  <SectionHeading title="Ákvörðun um áfrýjun" />
                  <div className={stack({ gap: 3 })}>
                    {defendantsRequiringAppealVerdictReview.map((defendant) => (
                      <BlueBox key={`${defendant.id}_appeal_verdict_review`}>
                        <SectionHeading
                          title={defendant.name ?? ''}
                          variant="h4"
                          marginBottom={2}
                          required
                        />
                        <AppealVerdictReviewDecision
                          caseId={workingCase.id}
                          defendant={defendant}
                        />
                      </BlueBox>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <>
                <AllIndictmentCaseFiles />
                <Box component="section">
                  <InputPenalties />
                </Box>
              </>
            )}
            {shouldDisplayReviewDecision && (
              <section>
                <SectionHeading
                  title={`Ákvörðun um ${isFine ? 'kæru' : 'áfrýjun'}`}
                  description={
                    <Text variant="eyebrow" as="span">
                      {`Frestur til að ${
                        isFine ? 'kæra viðurlagaákvörðun' : 'áfrýja dómi'
                      } ${
                        indictmentAppealDeadlineIsInThePast ? 'rann' : 'rennur'
                      } út ${formatDate(workingCase.indictmentAppealDeadline)}`}
                    </Text>
                  }
                />
                {defendantsRequiringReview && (
                  <div className={stack({ gap: 3 })}>
                    {defendantsRequiringReview.map((defendant) => (
                      <BlueBox key={`${defendant.id}_review_decision`}>
                        <SectionHeading
                          title={defendant.name ?? ''}
                          variant="h4"
                          marginBottom={2}
                          required
                        />
                        <ReviewDecision
                          caseId={workingCase.id}
                          defendant={defendant}
                          isFine={isFine}
                          disabled={isReviewDecisionLocked}
                        />
                      </BlueBox>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </FormContentContainer>
        <FormContentContainer isFooter>
          <FormFooter
            previousUrl={getStandardUserDashboardRoute(user)}
            actions={
              isReviewingAppealVerdict
                ? [
                    {
                      text: wasAppealVerdictReviewed(
                        defendantsRequiringAppealVerdictReview,
                        originalAppealVerdictReviewDecisions ?? {},
                      )
                        ? 'Breyta ákvörðun'
                        : 'Ljúka yfirlestri',
                      onClick: () =>
                        setModalVisible(CONFIRM_PROSECUTOR_DECISION),
                      disabled:
                        isAppealVerdictReviewMissing(
                          defendantsRequiringAppealVerdictReview,
                        ) || changedAppealVerdictReviewDecisions.length === 0,
                      testId: 'continueButton',
                    },
                  ]
                : !canDuplicateIndictment &&
                  (!shouldDisplayReviewDecision || isReviewDecisionLocked)
                ? []
                : [
                    {
                      text: canDuplicateIndictment
                        ? 'Afrita mál í drög'
                        : workingCase.indictmentReviewedDate
                        ? 'Breyta ákvörðun'
                        : 'Ljúka yfirlestri',
                      onClick: () =>
                        setModalVisible(
                          canDuplicateIndictment
                            ? DUPLICATE_INDICTMENT
                            : CONFIRM_PROSECUTOR_DECISION,
                        ),
                      disabled:
                        !canDuplicateIndictment &&
                        shouldDisplayReviewDecision &&
                        (isReviewMissing || !hasReviewDecisionChanged),
                      testId: 'continueButton',
                    },
                  ]
            }
          />
        </FormContentContainer>
        {appealModals}
        {isConfirmProsecutorDecisionModal(modalVisible) &&
          isReviewingAppealVerdict && (
            <AppealVerdictReviewDecisionModal
              caseId={workingCase.id}
              changedDefendants={changedAppealVerdictReviewDecisions}
              onClose={() => setModalVisible(undefined)}
              onConfirmed={() =>
                router.push(getStandardUserDashboardRoute(user))
              }
            />
          )}
        {isConfirmProsecutorDecisionModal(modalVisible) &&
          !isReviewingAppealVerdict && (
            <ReviewDecisionModal
              caseId={workingCase.id}
              changedDefendants={changedReviewDecisions}
              isFine={isFine}
              indictmentAppealDeadline={workingCase.indictmentAppealDeadline}
              onClose={() => setModalVisible(undefined)}
              onConfirmed={() =>
                router.push(getStandardUserDashboardRoute(user))
              }
            />
          )}
        {isDuplicateIndictmentModal(modalVisible) && (
          <DuplicateIndictmentModal
            onClose={() => setModalVisible(undefined)}
          />
        )}
      </PageLayout>
    </>
  )
}

export default IndictmentOverview
