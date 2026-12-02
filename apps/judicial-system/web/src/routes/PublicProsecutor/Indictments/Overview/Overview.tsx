import { type JSX, useCallback, useContext, useEffect, useState } from 'react'
import { useIntl } from 'react-intl'
import cn from 'classnames'
import { useRouter } from 'next/router'

import type { Option } from '@island.is/island-ui/core'
import { AlertMessage, Box } from '@island.is/island-ui/core'
import { getStandardUserDashboardRoute } from '@island.is/judicial-system/consts'
import {
  canDefendantAppealVerdict,
  Feature,
  isPublicProsecutionOfficeUser,
  isPublicProsecutionUser,
  isRulingOrDismissalCase,
} from '@island.is/judicial-system/types'
import { core, titles } from '@island.is/judicial-system-web/messages'
import {
  AllIndictmentCaseFiles,
  AppealCourtSessionScheduledCard,
  AppealRulingModifiedAlert,
  Conclusion,
  CourtCaseInfo,
  FeatureContext,
  FormContentContainer,
  FormContext,
  FormFooter,
  // IndictmentsLawsBrokenAccordionItem, NOTE: Temporarily hidden while list of laws broken is not complete
  InfoCardClosedIndictment,
  Modal,
  PageHeader,
  PageLayout,
  PageTitle,
  PublicProsecutorCourtOfAppealsVerdictCard,
  RulingModifiedAlert,
  UserContext,
  VerdictAppealConclusion,
  VerdictAppealFiles,
  VerdictTimelineCard,
} from '@island.is/judicial-system-web/src/components'
import type { FormFooterAction } from '@island.is/judicial-system-web/src/components/FormFooter/FormFooter'
import { getAppealSummonsServiceBanners } from '@island.is/judicial-system-web/src/components/VerdictAppealFiles/VerdictAppealFiles.logic'
import VerdictStatusAlert from '@island.is/judicial-system-web/src/components/VerdictStatusAlert/VerdictStatusAlert'
import {
  AppealCaseState,
  CaseIndictmentRulingDecision,
} from '@island.is/judicial-system-web/src/graphql/schema'
import type { ModalId } from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/utils'
import {
  APPEAL_PROSECUTOR_ASSIGNED,
  isAppealProsecutorAssignedModal,
  isReviewerAssignedModal,
  REVIEWER_ASSIGNED,
} from '@island.is/judicial-system-web/src/routes/PublicProsecutor/components/utils'
import {
  useAppealSummons,
  useAppealVerdict,
  useCase,
} from '@island.is/judicial-system-web/src/utils/hooks'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'

import { AppealProsecutorSelector } from './AppealProsecutorSelector'
import AppealVerdictServiceRequirement from './AppealVerdictServiceRequirement'
import {
  areAllAppealVerdictsDecided,
  getAppealVerdictDefendantIdsToServe,
  getAppealVerdictDefendants,
  getAppealVerdictServiceBanners,
  hasAppealVerdictAwaitingServiceStatus,
  hasAppealVerdictServiceDecisionBeenConfirmed,
  isAppealVerdictDecisionVisible,
  isAppealVerdictWithPolice,
  mergeAppealVerdict,
} from './AppealVerdictServiceRequirement.logic'
import { getProsecutionSupremeCourtAppealDeadline } from './courtOfAppealsVerdict.logic'
import { IndictmentReviewerSelector } from './IndictmentReviewerSelector'
import { getPublicProsecutorOverviewAssignMode } from './Overview.logic'
import { strings as appealVerdictStrings } from './AppealVerdictServiceRequirement.strings'
import { strings } from './Overview.strings'
import * as styles from './Overview.css'

export const Overview = () => {
  const { user } = useContext(UserContext)
  const { features } = useContext(FeatureContext)
  const router = useRouter()
  const { formatMessage: fm } = useIntl()
  const { updateCase } = useCase()
  const { syncAppealSummonsServiceStatuses } = useAppealSummons()
  const {
    updateAppealVerdict,
    sendAppealVerdictToService,
    syncAppealVerdictServiceStatuses,
    confirmAppealVerdictServiceDecision,
    clearAppealVerdictServiceDecisionConfirmation,
    seedConfirmedAppealVerdict,
    getConfirmedAppealVerdict,
    isUpdatingAppealVerdict,
    isSendingAppealVerdictToService,
    isConfirmingAppealVerdictServiceDecision,
    isClearingAppealVerdictServiceDecisionConfirmation,
  } = useAppealVerdict()
  const { workingCase, setWorkingCase, isLoadingWorkingCase, caseNotFound } =
    useContext(FormContext)

  const [selectedIndictmentReviewer, setSelectedIndictmentReviewer] =
    useState<Option<string> | null>()
  const [selectedAppealProsecutor, setSelectedAppealProsecutor] =
    useState<Option<string> | null>()

  const [confirmationModal, setConfirmationModal] = useState<
    ModalId | undefined
  >()

  const [isCorrectingAppealVerdict, setIsCorrectingAppealVerdict] =
    useState(false)
  const [isAppealVerdictModalVisible, setIsAppealVerdictModalVisible] =
    useState(false)

  const assignMode = isPublicProsecutionOfficeUser(user)
    ? getPublicProsecutorOverviewAssignMode(workingCase)
    : 'none'

  useEffect(() => {
    if (isLoadingWorkingCase) {
      return
    }

    const waitingServices = (
      workingCase.verdictAppealCase?.appealSummonses ?? []
    ).flatMap((summons) =>
      (summons.services ?? []).filter(
        (service) => service.externalPoliceDocumentId && !service.serviceStatus,
      ),
    )

    if (waitingServices.length === 0) {
      return
    }

    let cancelled = false

    const sync = async () => {
      const updatedSummonses = await syncAppealSummonsServiceStatuses(
        workingCase.id,
      )

      if (cancelled || !updatedSummonses?.length) {
        return
      }

      setWorkingCase((previous) => {
        if (!previous.verdictAppealCase?.appealSummonses) {
          return previous
        }

        const byId = new Map(
          updatedSummonses.map((summons) => [summons.id, summons]),
        )

        return {
          ...previous,
          verdictAppealCase: {
            ...previous.verdictAppealCase,
            appealSummonses: previous.verdictAppealCase.appealSummonses.map(
              (summons) => {
                const updated = byId.get(summons.id)

                return updated
                  ? { ...summons, services: updated.services }
                  : summons
              },
            ),
          },
        }
      })
    }

    void sync()

    return () => {
      cancelled = true
    }
    // Sync once after the case query settles; later merges must not re-trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workingCase.id, isLoadingWorkingCase])

  // Quietly refresh the delivery status of Landsréttur verdicts the police are
  // still serving. Staff-only on the backend; skip for other viewers so we do
  // not fire a swallowed 403 on every load. The hook swallows other failures.
  useEffect(() => {
    if (
      isLoadingWorkingCase ||
      !isPublicProsecutionOfficeUser(user) ||
      !hasAppealVerdictAwaitingServiceStatus(workingCase.defendants)
    ) {
      return
    }

    let cancelled = false

    const sync = async () => {
      const syncedAppealVerdicts = await syncAppealVerdictServiceStatuses(
        workingCase.id,
      )

      if (cancelled || !syncedAppealVerdicts?.length) {
        return
      }

      setWorkingCase((previous) =>
        syncedAppealVerdicts.reduce(
          (updated, appealVerdict) =>
            mergeAppealVerdict(updated, appealVerdict),
          previous,
        ),
      )
    }

    void sync()

    return () => {
      cancelled = true
    }
    // Sync once after the case query settles; later merges must not re-trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workingCase.id, isLoadingWorkingCase])

  const assignReviewer = async () => {
    if (!selectedIndictmentReviewer) {
      return
    }
    const updatedCase = await updateCase(workingCase.id, {
      indictmentReviewerId: selectedIndictmentReviewer.value,
    })
    if (!updatedCase) {
      return
    }

    setConfirmationModal(REVIEWER_ASSIGNED)
  }

  const assignAppealProsecutor = async () => {
    if (!selectedAppealProsecutor) {
      return
    }
    const updatedCase = await updateCase(workingCase.id, {
      appealProsecutorId: selectedAppealProsecutor.value,
    })
    if (!updatedCase) {
      return
    }

    setConfirmationModal(APPEAL_PROSECUTOR_ASSIGNED)
  }

  const isStaff = isPublicProsecutionOfficeUser(user)
  const showAppealVerdictDecision =
    features.includes(Feature.INDICTMENT_APPEAL) &&
    isAppealVerdictDecisionVisible(workingCase)
  const appealVerdictDefendants = getAppealVerdictDefendants(workingCase)
  const allAppealVerdictsDecided = areAllAppealVerdictsDecided(
    appealVerdictDefendants,
  )
  // Decisions lock after staff confirm them. Confirmation is stored on each
  // appeal_verdict row so a reload stays locked. Correcting clears that stamp
  // until staff re-confirm; radios for defendants already with the police stay
  // disabled per row.
  const isAppealVerdictDecisionLocked =
    allAppealVerdictsDecided &&
    !isCorrectingAppealVerdict &&
    hasAppealVerdictServiceDecisionBeenConfirmed(appealVerdictDefendants)
  // Offer correct-decision while any defendant is still correctable. Radios for
  // defendants already with the police stay disabled per row.
  const canCorrectAppealVerdictDecision =
    isAppealVerdictDecisionLocked &&
    appealVerdictDefendants.some(
      (defendant) => !isAppealVerdictWithPolice(defendant),
    )
  const appealVerdictIdsToServe = getAppealVerdictDefendantIdsToServe(
    appealVerdictDefendants,
  )
  const isAppealVerdictConfirmBusy =
    isUpdatingAppealVerdict ||
    isSendingAppealVerdictToService ||
    isConfirmingAppealVerdictServiceDecision ||
    isClearingAppealVerdictServiceDecisionConfirmation

  const confirmAppealVerdictDecision = async () => {
    // Do not lock a stale decision while a radio save is still in flight.
    if (isAppealVerdictConfirmBusy) {
      return
    }

    if (appealVerdictIdsToServe.length > 0) {
      const sentAppealVerdicts = await sendAppealVerdictToService(
        workingCase.id,
        appealVerdictIdsToServe,
      )

      if (!sentAppealVerdicts) {
        return
      }

      setWorkingCase((previous) =>
        sentAppealVerdicts.reduce(
          (updated, appealVerdict) =>
            mergeAppealVerdict(updated, appealVerdict),
          previous,
        ),
      )
    }

    const confirmedAppealVerdicts =
      await confirmAppealVerdictServiceDecision(workingCase.id)

    if (!confirmedAppealVerdicts) {
      return
    }

    setWorkingCase((previous) =>
      confirmedAppealVerdicts.reduce(
        (updated, appealVerdict) => mergeAppealVerdict(updated, appealVerdict),
        previous,
      ),
    )
    setIsCorrectingAppealVerdict(false)
    setIsAppealVerdictModalVisible(false)
  }

  const correctAppealVerdictDecision = async () => {
    if (isAppealVerdictConfirmBusy) {
      return
    }

    const clearedAppealVerdicts =
      await clearAppealVerdictServiceDecisionConfirmation(workingCase.id)

    if (!clearedAppealVerdicts) {
      return
    }

    setWorkingCase((previous) =>
      clearedAppealVerdicts.reduce(
        (updated, appealVerdict) => mergeAppealVerdict(updated, appealVerdict),
        previous,
      ),
    )
    setIsCorrectingAppealVerdict(true)
  }

  const appealVerdictFooterActions: FormFooterAction[] = []

  if (showAppealVerdictDecision && isStaff) {
    if (canCorrectAppealVerdictDecision) {
      appealVerdictFooterActions.push({
        text: appealVerdictStrings.correctDecision,
        onClick: () => {
          void correctAppealVerdictDecision()
        },
        variant: 'ghost',
        disabled: isAppealVerdictConfirmBusy,
        testId: 'correctAppealVerdictDecisionButton',
      })
    } else if (!isAppealVerdictDecisionLocked) {
      appealVerdictFooterActions.push({
        text: appealVerdictStrings.confirmDecision,
        icon: 'checkmark',
        onClick: () => setIsAppealVerdictModalVisible(true),
        disabled: !allAppealVerdictsDecided || isAppealVerdictConfirmBusy,
        testId: 'confirmAppealVerdictDecisionButton',
      })
    }
  }

  const handleNavigationTo = useCallback(
    (destination: string) => router.push(`${destination}/${workingCase.id}`),
    [router, workingCase.id],
  )

  // Once the Court of Appeals has ruled, its verdict is the one in force for
  // the defendants it is about, and the district court verdict below it is
  // history.
  const isCourtOfAppealsVerdictShown = showAppealVerdictDecision
  const courtOfAppealsVerdictDefendantIds = new Set(
    isCourtOfAppealsVerdictShown
      ? appealVerdictDefendants.map((defendant) => defendant.id)
      : [],
  )
  const prosecutionSupremeCourtAppealDeadline =
    getProsecutionSupremeCourtAppealDeadline(
      workingCase.verdictAppealCase?.appealRulingDate,
    )

  const { verdictStatusAlerts, verdictTimelineCards } = (
    workingCase.defendants || []
  ).reduce<{
    verdictStatusAlerts: JSX.Element[]
    verdictTimelineCards: JSX.Element[]
  }>(
    (acc, defendant) => {
      // Defendants whose indictment was cancelled or dismissed (completed for
      // some) do not get a verdict, so we show nothing for them here.
      if (defendant.indictmentCancelledOrDismissedState) {
        return acc
      }

      const { verdict } = defendant

      const canAppealVerdict = canDefendantAppealVerdict(verdict)

      if (courtOfAppealsVerdictDefendantIds.has(defendant.id)) {
        acc.verdictTimelineCards.push(
          <Box
            key={`${defendant.id}_court_of_appeals_verdict_card`}
            dataTestId="courtOfAppealsVerdictCard"
          >
            <PublicProsecutorCourtOfAppealsVerdictCard
              defendant={defendant}
              prosecutionAppealDeadline={prosecutionSupremeCourtAppealDeadline}
              isServiceDecisionConfirmed={isServiceDecisionConfirmed}
            />
          </Box>,
          <Box
            key={`${defendant.id}_verdict_timeline_card`}
            dataTestId="verdictTimelineCard"
          >
            <VerdictTimelineCard
              defendant={defendant}
              canDefendantAppealVerdict={canAppealVerdict}
              variant="collapsedReadOnly"
            />
          </Box>,
        )

        return acc
      }

      // Service and appeal alerts are noise for defendants whose case was
      // closed without enforcement.
      if (verdict && !defendant.isClosedWithoutEnforcement) {
        acc.verdictStatusAlerts.push(
          <VerdictStatusAlert
            key={`${defendant.id}_verdict_status_alert`}
            verdict={verdict}
            defendant={defendant}
          />,
        )
      }

      acc.verdictTimelineCards.push(
        <Box
          key={`${defendant.id}_verdict_timeline_card`}
          dataTestId="verdictTimelineCard"
        >
          <VerdictTimelineCard
            defendant={defendant}
            canDefendantAppealVerdict={canAppealVerdict}
          />
        </Box>,
      )

      return acc
    },
    {
      verdictStatusAlerts: [],
      verdictTimelineCards: [],
    },
  )

  // The summonses to the Court of Appeals are done with once it has ruled.
  const appealSummonsServiceBanners = isCourtOfAppealsVerdictShown
    ? []
    : getAppealSummonsServiceBanners(workingCase)
  // Defenders are not shown the Landsréttur verdict service banners yet.
  const appealVerdictServiceBanners =
    isPublicProsecutionOfficeUser(user) || isPublicProsecutionUser(user)
      ? getAppealVerdictServiceBanners(appealVerdictDefendants)
      : []

  return (
    <PageLayout
      workingCase={workingCase}
      isLoading={isLoadingWorkingCase}
      notFound={caseNotFound}
      isValid={true}
      onNavigationTo={handleNavigationTo}
    >
      <PageHeader
        title={fm(
          {
            id: titles.shared.closedCaseOverview,
            defaultMessage: titles.shared.closedCaseOverview,
          },
          {
            courtCaseNumber: workingCase.courtCaseNumber,
          },
        )}
      />
      <FormContentContainer>
        <PageTitle>{strings.title}</PageTitle>
        <CourtCaseInfo workingCase={workingCase} />
        <div className={stack({ gap: 5 })}>
          <div className={cn(stack({ gap: 2 }), styles.banners)}>
            {appealSummonsServiceBanners.map((banner) => (
              <AlertMessage
                key={banner.key}
                type={banner.type}
                title={banner.title}
                message={banner.message}
              />
            ))}
            {appealVerdictServiceBanners.map((banner) => (
              <AlertMessage
                key={banner.key}
                type={banner.type}
                title={banner.title}
                message={banner.message}
              />
            ))}
            {verdictStatusAlerts}
          </div>
          {verdictTimelineCards}
          <AppealRulingModifiedAlert />
          <RulingModifiedAlert />
          <AppealCourtSessionScheduledCard
            verdictAppealCase={workingCase.verdictAppealCase}
          />
          <Box component="section">
            <InfoCardClosedIndictment displaySentToPrisonAdminDate={false} />
          </Box>
          {workingCase.courtSessions?.at(-1)?.ruling &&
            isRulingOrDismissalCase(workingCase.indictmentRulingDecision) && (
              <Box component="section">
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
              </Box>
            )}
          {workingCase.appealCase?.appealState === AppealCaseState.COMPLETED &&
            workingCase.appealCase?.appealConclusion && (
              <Conclusion
                title="Úrskurðarorð Landsréttar"
                conclusionText={workingCase.appealCase?.appealConclusion}
              />
            )}
          <VerdictAppealConclusion />
          {features.includes(Feature.INDICTMENT_APPEAL) && (
            <VerdictAppealFiles />
          )}
          <AllIndictmentCaseFiles />
          <Box component="section">
            {assignMode === 'reviewer' && (
              <IndictmentReviewerSelector
                workingCase={workingCase}
                selectedIndictmentReviewer={selectedIndictmentReviewer}
                setSelectedIndictmentReviewer={setSelectedIndictmentReviewer}
              />
            )}
            {assignMode === 'appealProsecutor' && (
              <AppealProsecutorSelector
                workingCase={workingCase}
                selectedAppealProsecutor={selectedAppealProsecutor}
                setSelectedAppealProsecutor={setSelectedAppealProsecutor}
              />
            )}
          </Box>
          {showAppealVerdictDecision && appealVerdictDefendants.length > 0 && (
            <AppealVerdictServiceRequirement
              defendants={appealVerdictDefendants}
              disabled={
                !isStaff ||
                isAppealVerdictDecisionLocked ||
                isSendingAppealVerdictToService
              }
              updateAppealVerdict={updateAppealVerdict}
              seedConfirmedAppealVerdict={seedConfirmedAppealVerdict}
              getConfirmedAppealVerdict={getConfirmedAppealVerdict}
            />
          )}
        </div>
      </FormContentContainer>
      <FormContentContainer isFooter>
        <FormFooter
          previousUrl={getStandardUserDashboardRoute(user)}
          actions={[
            ...appealVerdictFooterActions,
            ...(assignMode === 'none'
              ? []
              : [
                  {
                    text: fm({
                      id: core.continue,
                      defaultMessage: core.continue,
                    }),
                    icon: 'arrowForward' as const,
                    onClick:
                      assignMode === 'appealProsecutor'
                        ? assignAppealProsecutor
                        : assignReviewer,
                    disabled:
                      assignMode === 'appealProsecutor'
                        ? !selectedAppealProsecutor ||
                          selectedAppealProsecutor.value ===
                            workingCase.appealProsecutor?.id ||
                          isLoadingWorkingCase
                        : !selectedIndictmentReviewer ||
                          selectedIndictmentReviewer.value ===
                            workingCase.indictmentReviewer?.id ||
                          isLoadingWorkingCase,
                    loading: isLoadingWorkingCase,
                    testId: 'continueButton',
                  },
                ]),
          ]}
        />
      </FormContentContainer>
      {isAppealVerdictModalVisible && (
        <Modal
          title={appealVerdictStrings.confirmModalTitle}
          text={
            appealVerdictIdsToServe.length > 0
              ? appealVerdictStrings.confirmModalTextRequired
              : appealVerdictStrings.confirmModalTextNotRequired
          }
          buttons={[
            {
              text: appealVerdictStrings.cancel,
              onClick: () => setIsAppealVerdictModalVisible(false),
              variant: 'ghost',
            },
            {
              text: appealVerdictStrings.confirm,
              icon: 'checkmark',
              isLoading:
                isSendingAppealVerdictToService || isUpdatingAppealVerdict,
              onClick: confirmAppealVerdictDecision,
            },
          ]}
        />
      )}
      {isReviewerAssignedModal(confirmationModal) && (
        <Modal
          title={strings.reviewerAssignedModalTitle}
          text={fm(
            {
              id: strings.reviewerAssignedModalText,
              defaultMessage: strings.reviewerAssignedModalText,
            },
            {
              caseNumber: workingCase.courtCaseNumber,
            },
          )}
          buttons={[
            {
              text: fm({ id: core.back, defaultMessage: core.back }),
              onClick: () => router.push(getStandardUserDashboardRoute(user)),
              variant: 'ghost',
            },
          ]}
        />
      )}
      {isAppealProsecutorAssignedModal(confirmationModal) && (
        <Modal
          title="Úthlutun áfrýjunarmáls tókst"
          text="Áfrýjunarmáli hefur verið úthlutað á saksóknara."
          buttons={[
            {
              text: fm({ id: core.back, defaultMessage: core.back }),
              onClick: () => router.push(getStandardUserDashboardRoute(user)),
              variant: 'ghost',
            },
          ]}
        />
      )}
    </PageLayout>
  )
}

export default Overview
