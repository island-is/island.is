import type { FC } from 'react'
import { useContext, useEffect, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/router'

import { Box, Button, Icon, Text } from '@island.is/island-ui/core'
import {
  PUBLIC_PROSECUTOR_STAFF_INDICTMENT_CASE_APPEAL_ROUTE,
  PUBLIC_PROSECUTOR_STAFF_INDICTMENT_CASE_SEND_TO_PRISON_ADMIN_ROUTE,
} from '@island.is/judicial-system/consts'
import {
  formatDate,
  getServiceRequirementText,
} from '@island.is/judicial-system/formatters'
import {
  Feature,
  getIndictmentAppealDeadline,
  isPublicProsecutionOfficeUser,
  isPublicProsecutionUser,
} from '@island.is/judicial-system/types'
import { core, errors } from '@island.is/judicial-system-web/messages'
import ContextMenuCard from '@island.is/judicial-system-web/src/components/Cards/ContextMenuCard/ContextMenuCard'
import * as styles from '@island.is/judicial-system-web/src/components/Cards/IconCard/IconCard.css'
import DateTime from '@island.is/judicial-system-web/src/components/DateTime/DateTime'
import { FeatureContext } from '@island.is/judicial-system-web/src/components/FeatureProvider/FeatureProvider'
import { FormContext } from '@island.is/judicial-system-web/src/components/FormProvider/FormProvider'
import { getAppealExpirationInfo } from '@island.is/judicial-system-web/src/components/InfoCard/DefendantInfo/DefendantInfo.logic'
import Modal from '@island.is/judicial-system-web/src/components/Modals/Modal/Modal'
import SectionHeading from '@island.is/judicial-system-web/src/components/SectionHeading/SectionHeading'
import { UserContext } from '@island.is/judicial-system-web/src/components/UserProvider/UserProvider'
import VerdictAppealDecisionChoice from '@island.is/judicial-system-web/src/components/VerdictAppealDecisionChoice/VerdictAppealDecisionChoice'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'
import {
  AppealCaseTransition,
  CaseIndictmentRulingDecision,
  ServiceRequirement,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  formatDateForServer,
  useAppealCase,
  useAppealVerdict,
  useDefendants,
} from '@island.is/judicial-system-web/src/utils/hooks'
import useVerdict from '@island.is/judicial-system-web/src/utils/hooks/useVerdict'
import { stack } from '@island.is/judicial-system-web/src/utils/styles/recipes.css'
import { toast } from '@island.is/judicial-system-web/src/utils/toast'

import { getOpenAppealStatementDeadlineItem } from './appealStatementDeadlineItem.logic'
import {
  defendantHasStandingVerdictAppeal,
  getProsecutionVerdictAppealItem,
} from './prosecutionVerdictAppeal.logic'
import type { VerdictTimelineItem } from './VerdictTimelineBody'
import VerdictTimelineBody from './VerdictTimelineBody'
import {
  canRegisterVerdictAppeal,
  canWithdrawVerdictAppeal,
  isAcquittedByPublicProsecutionOffice,
  isAfterVerdictAppealDeadline,
  isAppealVerdictInEffectForDefendant,
  withAppealDefender,
} from './VerdictTimelineCard.logic'
import { strings } from './VerdictTimelineCard.strings'

interface Props {
  defendant: Defendant
  canDefendantAppealVerdict: boolean
}

type VisibleModal =
  | {
      type: 'REVOKE_SEND_TO_PRISON_ADMIN'
      defendant: Defendant
    }
  | {
      type: 'CLOSE_WITHOUT_ENFORCEMENT'
      defendant: Defendant
    }
  | {
      type: 'CONFIRM_APPEAL_AFTER_DEADLINE'
      appealDate: Date
    }
  | {
      type: 'WITHDRAW_VERDICT_APPEAL'
      appealCaseId: string
    }

const VerdictTimelineCard: FC<Props> = (props) => {
  const router = useRouter()
  const { defendant, canDefendantAppealVerdict } = props
  const { verdict } = defendant
  const { formatMessage } = useIntl()
  const { workingCase, setWorkingCase, refreshCase } = useContext(FormContext)
  const { user } = useContext(UserContext)
  const { features } = useContext(FeatureContext)
  const { setAndSendDefendantToServer, updateDefendant, isUpdatingDefendant } =
    useDefendants()
  const { setAndSendVerdictToServer } = useVerdict()
  const { setAndSendAppealVerdictAcquittalToServer } = useAppealVerdict()
  const { transitionAppealCase, isTransitioningAppealCase } = useAppealCase()

  const [modalVisible, setModalVisible] = useState<VisibleModal>()
  const [pendingServiceDate, setPendingServiceDate] = useState<Date>()
  const [pendingAppealDate, setPendingAppealDate] = useState<Date>()
  const [isServiceDatePickerClosing, setIsServiceDatePickerClosing] =
    useState<boolean>(false)
  const [isAppealDatePickerClosing, setIsAppealDatePickerClosing] =
    useState<boolean>(false)
  const [dates, setDates] = useState<{
    serviceDate?: Date
    appealDate?: Date
  }>({
    serviceDate: undefined,
    appealDate: undefined,
  })

  const isFine =
    workingCase.indictmentRulingDecision === CaseIndictmentRulingDecision.FINE

  const isAcquitted = isAcquittedByPublicProsecutionOffice(
    workingCase,
    defendant,
  )

  const isServiceRequired =
    verdict?.serviceRequirement === ServiceRequirement.REQUIRED

  const showDatePickers =
    !defendant.isSentToPrisonAdmin &&
    !defendant.isClosedWithoutEnforcement &&
    !isFine

  // With verdict appeals on, an appeal that arrives by letter or email is
  // registered on its own page, from the menu, and becomes an appeal case; the
  // date picker, which only stamped the verdict, goes away. Off, the card is as
  // it was.
  const isVerdictAppealRegistrationEnabled = features.includes(
    Feature.INDICTMENT_APPEAL,
  )

  // The appeal date records when an appeal actually happened, which the public
  // prosecution office may well need to register after the deadline has run out
  // - either late bookkeeping for a timely appeal, or a genuinely late appeal.
  // The latter is confirmed in a modal, see handleSetDate.
  const showAppealDatePicker =
    !isVerdictAppealRegistrationEnabled &&
    canDefendantAppealVerdict &&
    !verdict?.appealDate
  const shouldShowAppealDatePicker =
    showAppealDatePicker && !isAppealDatePickerClosing

  const showServiceDateDatePicker = isServiceRequired && !verdict?.serviceDate
  const shouldShowServiceDatePicker =
    showServiceDateDatePicker && !isServiceDatePickerClosing

  const collapsibleRowVariants = {
    visible: { opacity: 1, height: 'auto' },
    exit: { opacity: 0, height: 0 },
  }

  const appealExpirationInfo = useMemo(() => {
    const { verdictAppealDeadline, isVerdictAppealDeadlineExpired } = defendant
    const appealDeadlineResult = verdictAppealDeadline
      ? {
          deadlineDate: verdictAppealDeadline,
          isDeadlineExpired: !!isVerdictAppealDeadlineExpired,
        }
      : dates.serviceDate
      ? getIndictmentAppealDeadline({
          baseDate: dates.serviceDate,
          isFine: false,
        })
      : undefined

    return getAppealExpirationInfo({
      verdictAppealDeadline: appealDeadlineResult?.deadlineDate,
      isVerdictAppealDeadlineExpired:
        appealDeadlineResult?.isDeadlineExpired ?? false,
    })
  }, [dates.serviceDate, defendant])

  const serviceRequirementText = useMemo(
    () =>
      verdict?.serviceRequirement
        ? getServiceRequirementText(verdict.serviceRequirement)
        : null,
    [verdict?.serviceRequirement],
  )

  // Landsréttur birtingarákvörðun on the same top card once staff have
  // confirmed it. Same audience as the service banners: PPO staff and
  // public-prosecutor office prosecutors. Defenders and Landsréttur also load
  // appealVerdicts, but are not shown this line. Draft radio choices must not
  // show here. Appended, never replaces the district-court verdict line.
  const appealVerdict = defendant.appealVerdicts?.[0]
  const canSeeAppealVerdictServiceDecision =
    isPublicProsecutionOfficeUser(user) || isPublicProsecutionUser(user)
  const appealVerdictServiceRequirementText = useMemo(() => {
    if (!canSeeAppealVerdictServiceDecision) {
      return null
    }

    const requirement = appealVerdict?.serviceRequirement
    if (!appealVerdict?.serviceDecisionConfirmedDate || !requirement) {
      return null
    }

    const text = getServiceRequirementText(requirement)
    return text ? `Dómur Landsréttar: ${text}` : null
  }, [
    appealVerdict?.serviceDecisionConfirmedDate,
    appealVerdict?.serviceRequirement,
    canSeeAppealVerdictServiceDecision,
  ])

  const textItems = useMemo(() => {
    const items: VerdictTimelineItem[] = []

    const pushIf = (condition: boolean, message: string | null) => {
      if (condition && message) {
        items.push({ text: message })
      }
    }

    pushIf(!!serviceRequirementText, serviceRequirementText)
    pushIf(
      !!appealVerdictServiceRequirementText,
      appealVerdictServiceRequirementText,
    )

    if (isFine) {
      items.push({
        text: formatMessage(
          {
            id: strings.fineAppealDeadline,
            defaultMessage: strings.fineAppealDeadline,
          },
          {
            appealDeadlineIsInThePast: defendant.isVerdictAppealDeadlineExpired,
            appealDeadline: formatDate(defendant.verdictAppealDeadline),
          },
        ),
      })
    } else if (verdict?.serviceDate) {
      pushIf(
        !!isServiceRequired,
        formatMessage(
          {
            id: strings.defendantVerdictViewedDate,
            defaultMessage: strings.defendantVerdictViewedDate,
          },
          {
            date: formatDate(verdict?.serviceDate),
          },
        ),
      )

      items.push({
        text: formatMessage(appealExpirationInfo.message, {
          appealExpirationDate: appealExpirationInfo.date,
          deadlineType: verdict?.isDefaultJudgement
            ? 'Endurupptökufrestur'
            : 'Áfrýjunarfrestur',
        }),
      })

      // Same wording as the defence card (design, 2026-09-10).
      pushIf(
        !!verdict?.appealDate,
        withAppealDefender(
          `Dómfelldi áfrýjaði ${formatDate(verdict?.appealDate)}`,
          defendant.appealDefenderName,
        ),
      )
    }

    // The prosecution's own appeal, which does not depend on the verdict having
    // been served on the defendant, so it sits outside the service branch.
    const prosecutionAppealItem = getProsecutionVerdictAppealItem(
      workingCase.verdictAppealCase,
      defendant.id,
    )

    if (prosecutionAppealItem) {
      items.push(prosecutionAppealItem)
    }

    // Prosecution statement deadlines are case-level (no party ids). Only show
    // them on cards for defendants who are part of the standing appeal.
    const defendantIsInAppeal =
      defendantHasStandingVerdictAppeal(
        workingCase.verdictAppealCase,
        defendant.id,
      ) || Boolean(defendant.verdict?.appealDate)

    if (defendantIsInAppeal) {
      const statementDeadlineItem = getOpenAppealStatementDeadlineItem(
        workingCase.verdictAppealCase,
        {},
      )

      if (statementDeadlineItem) {
        items.push(statementDeadlineItem)
      }
    }

    if (defendant.sentToPrisonAdminDate && defendant.isSentToPrisonAdmin) {
      items.push({
        text: formatMessage(
          {
            id: strings.sendToPrisonAdminDate,
            defaultMessage: strings.sendToPrisonAdminDate,
          },
          {
            date: formatDate(defendant.sentToPrisonAdminDate),
          },
        ),
      })
    }

    if (
      defendant.isClosedWithoutEnforcement &&
      defendant.closedWithoutEnforcementDate
    ) {
      items.push({
        text: `Máli lokið án fullnustu ${formatDate(
          defendant.closedWithoutEnforcementDate,
        )}`,
      })
    }

    return items
  }, [
    appealExpirationInfo.date,
    appealExpirationInfo.message,
    defendant,
    formatMessage,
    isFine,
    isServiceRequired,
    appealVerdictServiceRequirementText,
    serviceRequirementText,
    verdict,
    workingCase.verdictAppealCase,
  ])

  const handleDateChange = (
    date: Date | undefined,
    valid: boolean,
    type: keyof typeof dates,
  ) => {
    if (!date) {
      // Do nothing
      return
    }

    if (!valid) {
      toast.error(errors.invalidDate)
      return
    }

    setDates((prev) => ({ ...prev, [type]: date }))
  }

  const handleSetDate = (type: keyof typeof dates) => {
    const date = dates[type]

    if (!date) {
      toast.error(errors.invalidDate)
      return
    }

    // Service date: hide picker first, then submit on exit complete
    if (type === 'serviceDate') {
      setPendingServiceDate(date)
      setIsServiceDatePickerClosing(true)
      return
    }

    // Appeal date: hide picker first, then submit on exit complete
    if (type === 'appealDate') {
      // Registering an appeal that happened after the deadline ran out is
      // allowed, but confirmed first. Note that the picker only reaches back to
      // today, so this can only ever trigger once the deadline has passed -
      // registering a timely appeal late goes through without a prompt.
      if (isAfterVerdictAppealDeadline(defendant, date)) {
        setModalVisible({
          type: 'CONFIRM_APPEAL_AFTER_DEADLINE',
          appealDate: date,
        })
        return
      }

      submitAppealDate(date)
    }
  }

  const submitAppealDate = (date: Date) => {
    setPendingAppealDate(date)
    setIsAppealDatePickerClosing(true)
  }

  const sendVerdictDate = (type: keyof typeof dates, date: Date) => {
    setAndSendVerdictToServer(
      {
        caseId: workingCase.id,
        defendantId: defendant.id,
        [type]: formatDateForServer(date),
      },
      setWorkingCase,
    )
  }

  useEffect(() => {
    if (isServiceDatePickerClosing && verdict?.serviceDate) {
      setIsServiceDatePickerClosing(false)
      setPendingServiceDate(undefined)
    }
  }, [isServiceDatePickerClosing, verdict?.serviceDate])

  useEffect(() => {
    if (isAppealDatePickerClosing && verdict?.appealDate) {
      setIsAppealDatePickerClosing(false)
      setPendingAppealDate(undefined)
    }
  }, [isAppealDatePickerClosing, verdict?.appealDate])

  // An appeal that exists as an appeal case - filed by the defender in the
  // system, or registered by the office on a letter - is withdrawn on that
  // appeal case, for this defendant, and the verdict's mirror follows. Only an
  // appeal date stamped before appeal cases existed is cleared on the verdict
  // alone.
  const withdrawVerdictAppeal = async (appealCaseId: string) => {
    const withdrawn = await transitionAppealCase(
      workingCase.id,
      appealCaseId,
      AppealCaseTransition.WITHDRAW_APPEAL,
      undefined,
      defendant.id,
    )

    if (!withdrawn) {
      return
    }

    setModalVisible(undefined)
    refreshCase()
  }

  return (
    <>
      <ContextMenuCard
        title={
          <Box display="flex" alignItems="center" columnGap={1}>
            <SectionHeading
              title={defendant.name || ''}
              heading="h4"
              marginBottom={0}
            />
            <AnimatePresence>
              {defendant.publicProsecutorIsRegisteredInPoliceSystem && (
                <motion.span
                  style={{ display: 'flex' }}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                >
                  <Icon icon="checkmark" color="blue400" size="medium" />
                </motion.span>
              )}
            </AnimatePresence>
          </Box>
        }
        menuLabel={`Valmynd fyrir ${defendant.name}`}
        contextMenuItems={[
          {
            title: defendant.publicProsecutorIsRegisteredInPoliceSystem
              ? 'Afskrá í LÖKE'
              : 'Skráð í LÖKE',
            onClick: () => {
              setAndSendDefendantToServer(
                {
                  caseId: workingCase.id,
                  defendantId: defendant.id,
                  publicProsecutorIsRegisteredInPoliceSystem:
                    !defendant.publicProsecutorIsRegisteredInPoliceSystem,
                },
                setWorkingCase,
              )
            },
          },
          ...(canWithdrawVerdictAppeal(
            workingCase,
            defendant,
            user,
            isVerdictAppealRegistrationEnabled,
          )
            ? [
                {
                  title: 'Afturkalla áfrýjun',
                  onClick: () => {
                    const appealCaseId = workingCase.verdictAppealCase?.id

                    if (appealCaseId) {
                      setModalVisible({
                        type: 'WITHDRAW_VERDICT_APPEAL',
                        appealCaseId,
                      })
                      return
                    }

                    setAndSendVerdictToServer(
                      {
                        caseId: workingCase.id,
                        defendantId: defendant.id,
                        appealDate: null,
                      },
                      setWorkingCase,
                    )
                  },
                },
              ]
            : []),
          ...(!isAcquitted &&
          !verdict?.defendantHasRequestedAppeal &&
          !defendant.isSentToPrisonAdmin &&
          !defendant.isClosedWithoutEnforcement &&
          (defendant.indictmentReviewDecision ||
            (!isFine && verdict?.serviceDate && isServiceRequired))
            ? [
                {
                  title: 'Senda til fullnustu',

                  onClick: () => {
                    router.push(
                      `${PUBLIC_PROSECUTOR_STAFF_INDICTMENT_CASE_SEND_TO_PRISON_ADMIN_ROUTE}/${workingCase.id}/${defendant.id}`,
                    )
                  },
                },
              ]
            : []),
          ...(defendant.isSentToPrisonAdmin
            ? [
                {
                  title: 'Afturkalla úr fullnustu',
                  onClick: () => {
                    setModalVisible({
                      type: 'REVOKE_SEND_TO_PRISON_ADMIN',
                      defendant,
                    })
                  },
                },
              ]
            : []),
          ...(!defendant.isSentToPrisonAdmin &&
          !defendant.isClosedWithoutEnforcement
            ? [
                {
                  title: 'Ljúka máli án fullnustu',
                  onClick: () => {
                    setModalVisible({
                      type: 'CLOSE_WITHOUT_ENFORCEMENT',
                      defendant,
                    })
                  },
                },
              ]
            : []),
          ...(Boolean(verdict) &&
          !isFine &&
          !defendant.isSentToPrisonAdmin &&
          !defendant.isClosedWithoutEnforcement &&
          !verdict?.defendantHasRequestedAppeal
            ? [
                {
                  title: `${isAcquitted ? 'Afskrá' : 'Skrá'} sýknudóm`,
                  onClick: () => {
                    const update = {
                      caseId: workingCase.id,
                      defendantId: defendant.id,
                      isAcquittedByPublicProsecutionOffice: !isAcquitted,
                    }

                    if (
                      isAppealVerdictInEffectForDefendant(
                        workingCase,
                        defendant,
                      )
                    ) {
                      setAndSendAppealVerdictAcquittalToServer(
                        update,
                        setWorkingCase,
                      )
                      return
                    }

                    setAndSendVerdictToServer(update, setWorkingCase)
                  },
                },
              ]
            : []),
          ...(Boolean(verdict) &&
          !isAcquitted &&
          !defendant.isClosedWithoutEnforcement
            ? [
                {
                  title: `${
                    verdict?.defendantHasRequestedAppeal ? 'Afskrá' : 'Skrá'
                  } áfrýjunarleyfi`,
                  onClick: () => {
                    setAndSendVerdictToServer(
                      {
                        caseId: workingCase.id,
                        defendantId: defendant.id,
                        defendantHasRequestedAppeal:
                          !verdict?.defendantHasRequestedAppeal,
                      },
                      setWorkingCase,
                    )
                  },
                },
              ]
            : []),
          ...(isVerdictAppealRegistrationEnabled &&
          canRegisterVerdictAppeal(workingCase, defendant, user)
            ? [
                {
                  title: 'Skrá áfrýjun dómfellda',
                  onClick: () => {
                    router.push(
                      `${PUBLIC_PROSECUTOR_STAFF_INDICTMENT_CASE_APPEAL_ROUTE}/${workingCase.id}/${defendant.id}`,
                    )
                  },
                },
              ]
            : []),
        ]}
      >
        <VerdictTimelineBody
          eyebrow={isFine ? 'Viðurlagaákvörðun' : 'Dómur'}
          items={textItems}
        >
          {showDatePickers && (
            <AnimatePresence
              onExitComplete={() => {
                if (isServiceDatePickerClosing && pendingServiceDate) {
                  sendVerdictDate('serviceDate', pendingServiceDate)
                  setPendingServiceDate(undefined)
                }

                if (isAppealDatePickerClosing && pendingAppealDate) {
                  sendVerdictDate('appealDate', pendingAppealDate)
                  setPendingAppealDate(undefined)
                }
              }}
            >
              {shouldShowAppealDatePicker && (
                <motion.div
                  key="defendantAppealDate"
                  variants={{
                    visible: {
                      ...collapsibleRowVariants.visible,
                      transition: { opacity: { delay: 0.3 } },
                    },
                    exit: collapsibleRowVariants.exit,
                  }}
                  initial="exit"
                  animate="visible"
                  exit="exit"
                >
                  <Box className={styles.dataContainer}>
                    <DateTime
                      name="defendantAppealDate"
                      datepickerLabel={strings.defendantAppealDateLabel}
                      datepickerPlaceholder={
                        strings.defendantAppealDatePlaceholder
                      }
                      size="sm"
                      onChange={(date, valid) =>
                        handleDateChange(date, valid, 'appealDate')
                      }
                      maxDate={new Date()}
                      blueBox={false}
                      dateOnly
                    />
                    <Button
                      onClick={() => handleSetDate('appealDate')}
                      disabled={!dates.appealDate}
                    >
                      {strings.defendantAppealDateButtonText}
                    </Button>
                  </Box>
                </motion.div>
              )}
              {shouldShowServiceDatePicker && (
                <motion.div
                  key="defendantServiceDate"
                  variants={{
                    visible: collapsibleRowVariants.visible,
                    exit: {
                      ...collapsibleRowVariants.exit,
                      transition: { height: { delay: 0.2 } },
                    },
                  }}
                  initial={false}
                  animate="visible"
                  exit="exit"
                >
                  <Box className={styles.dataContainer}>
                    <DateTime
                      name="defendantServiceDate"
                      datepickerLabel={strings.defendantVerdictServiceDateLabel}
                      datepickerPlaceholder={
                        strings.defendantVerdictServiceDatePlaceholder
                      }
                      size="sm"
                      selectedDate={dates.serviceDate}
                      onChange={(date, valid) =>
                        handleDateChange(date, valid, 'serviceDate')
                      }
                      blueBox={false}
                      maxDate={new Date()}
                      dateOnly
                    />
                    <Button
                      dataTestId="button-defendant-service-date"
                      onClick={() => handleSetDate('serviceDate')}
                      disabled={!dates.serviceDate}
                    >
                      {strings.defendantVerdictServiceDateButtonText}
                    </Button>
                  </Box>
                </motion.div>
              )}
            </AnimatePresence>
          )}
          {canDefendantAppealVerdict && verdict && (
            <motion.div
              key="defendantVerdictAppealDecisionChoice"
              variants={collapsibleRowVariants}
              initial={false}
              animate="visible"
              transition={{ duration: 0.2, ease: 'easeInOut', delay: 0.4 }}
              className={stack({ gap: 2, marginTop: 1 })}
            >
              <Text variant="eyebrow">Afstaða dómfellda til dóms</Text>
              <VerdictAppealDecisionChoice
                defendant={defendant}
                verdict={verdict}
                disabled={
                  !!defendant.isSentToPrisonAdmin ||
                  !!defendant.isClosedWithoutEnforcement
                }
              />
            </motion.div>
          )}
        </VerdictTimelineBody>
      </ContextMenuCard>
      {modalVisible?.type === 'REVOKE_SEND_TO_PRISON_ADMIN' && (
        <Modal
          title="Afturkalla úr fullnustu"
          text={`Mál ${workingCase.courtCaseNumber} verður afturkallað.\nÁkærði: ${modalVisible.defendant.name}.`}
          buttons={[
            {
              text: core.cancel,
              onClick: () => setModalVisible(undefined),
              variant: 'ghost',
            },
            {
              text: 'Afturkalla',
              onClick: () => {
                setAndSendDefendantToServer(
                  {
                    caseId: workingCase.id,
                    defendantId: defendant.id,
                    isSentToPrisonAdmin: false,
                  },
                  setWorkingCase,
                )

                setModalVisible(undefined)
              },
              isLoading: isUpdatingDefendant,
            },
          ]}
        />
      )}
      {modalVisible?.type === 'CLOSE_WITHOUT_ENFORCEMENT' && (
        <Modal
          title="Ljúka máli án fullnustu"
          text={`Máli ${workingCase.courtCaseNumber} verður lokið án fullnustu gagnvart ákærða ${modalVisible.defendant.name}.\nAthugið að ekki er hægt að afturkalla þessa aðgerð.`}
          buttons={[
            {
              text: core.cancel,
              onClick: () => setModalVisible(undefined),
              variant: 'ghost',
            },
            {
              text: 'Ljúka máli',
              onClick: async () => {
                const updated = await updateDefendant({
                  caseId: workingCase.id,
                  defendantId: defendant.id,
                  isClosedWithoutEnforcement: true,
                })

                if (!updated) {
                  return
                }

                // The closed date is derived from an event log created on the
                // server, so it only arrives with a case refetch. Set it
                // optimistically for immediate display - the server records
                // the same moment.
                setWorkingCase((prevWorkingCase) => ({
                  ...prevWorkingCase,
                  defendants: prevWorkingCase.defendants?.map((d) =>
                    d.id === defendant.id
                      ? {
                          ...d,
                          isClosedWithoutEnforcement: true,
                          closedWithoutEnforcementDate:
                            new Date().toISOString(),
                        }
                      : d,
                  ),
                }))

                setModalVisible(undefined)
              },
              isLoading: isUpdatingDefendant,
            },
          ]}
        />
      )}
      {modalVisible?.type === 'WITHDRAW_VERDICT_APPEAL' && (
        <Modal
          title="Afturkalla áfrýjun"
          text={`Áfrýjun dóms fyrir ${
            defendant.name ?? 'dómfellda'
          } verður afturkölluð.`}
          buttons={[
            {
              text: core.cancel,
              onClick: () => setModalVisible(undefined),
              variant: 'ghost',
            },
            {
              text: 'Afturkalla',
              onClick: () => withdrawVerdictAppeal(modalVisible.appealCaseId),
              colorScheme: 'destructive',
              isLoading: isTransitioningAppealCase,
            },
          ]}
        />
      )}
      {modalVisible?.type === 'CONFIRM_APPEAL_AFTER_DEADLINE' && (
        <Modal
          title="Áfrýjun eftir að fresti lauk"
          text={`Áfrýjunarfrestur rann út ${formatDate(
            defendant.verdictAppealDeadline,
          )} en skráð áfrýjun er ${formatDate(
            modalVisible.appealDate,
          )}.\nViltu skrá áfrýjunina?`}
          buttons={[
            {
              text: core.cancel,
              onClick: () => setModalVisible(undefined),
              variant: 'ghost',
            },
            {
              text: 'Skrá áfrýjun',
              onClick: () => {
                submitAppealDate(modalVisible.appealDate)
                setModalVisible(undefined)
              },
            },
          ]}
        />
      )}
    </>
  )
}

export default VerdictTimelineCard
