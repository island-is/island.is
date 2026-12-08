import type { ReactNode } from 'react'
import { useContext, useState } from 'react'

import { core } from '@island.is/judicial-system-web/messages'
import type { ContextMenuItem } from '@island.is/judicial-system-web/src/components/ContextMenu/ContextMenu'
import { FormContext } from '@island.is/judicial-system-web/src/components/FormProvider/FormProvider'
import Modal from '@island.is/judicial-system-web/src/components/Modals/Modal/Modal'
import {
  CaseIndictmentRulingDecision,
  type Defendant,
} from '@island.is/judicial-system-web/src/graphql/schema'
import {
  useAppealVerdict,
  useDefendants,
} from '@island.is/judicial-system-web/src/utils/hooks'
import useVerdict from '@island.is/judicial-system-web/src/utils/hooks/useVerdict'

import {
  isAcquittedByPublicProsecutionOffice,
  isAppealVerdictInEffectForDefendant,
} from './VerdictTimelineCard.logic'

type EnforcementModal =
  | 'REVOKE_SEND_TO_PRISON_ADMIN'
  | 'CLOSE_WITHOUT_ENFORCEMENT'

interface VerdictEnforcementActions {
  registerInPoliceSystem: ContextMenuItem
  // Each of these is undefined when it does not apply to the defendant.
  revokeSendToPrisonAdmin?: ContextMenuItem
  closeWithoutEnforcement?: ContextMenuItem
  acquittal?: ContextMenuItem
  appealPermission?: ContextMenuItem
  // The confirmation modals the items above open. Render it beside the card.
  modal: ReactNode
}

/**
 * The menu items the public prosecution office uses to keep track of a
 * defendant's verdict once it is in force, shared by the district court and
 * Court of Appeals verdict cards: registering it in LÖKE, closing the case
 * without enforcement, revoking it from the prison administration,
 * registering an acquittal and registering a request for leave to appeal.
 */
const useVerdictEnforcementActions = (
  defendant: Defendant,
): VerdictEnforcementActions => {
  const { verdict } = defendant
  const { workingCase, setWorkingCase } = useContext(FormContext)
  const { setAndSendDefendantToServer, updateDefendant, isUpdatingDefendant } =
    useDefendants()
  const { setAndSendVerdictToServer } = useVerdict()
  const { setAndSendAppealVerdictAcquittalToServer } = useAppealVerdict()

  const isFine =
    workingCase.indictmentRulingDecision === CaseIndictmentRulingDecision.FINE

  const isAcquitted = isAcquittedByPublicProsecutionOffice(
    workingCase,
    defendant,
  )

  const [modalVisible, setModalVisible] = useState<EnforcementModal>()

  const registerInPoliceSystem: ContextMenuItem = {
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
  }

  const revokeSendToPrisonAdmin: ContextMenuItem | undefined =
    defendant.isSentToPrisonAdmin
      ? {
          title: 'Afturkalla úr fullnustu',
          onClick: () => setModalVisible('REVOKE_SEND_TO_PRISON_ADMIN'),
        }
      : undefined

  const closeWithoutEnforcement: ContextMenuItem | undefined =
    !defendant.isSentToPrisonAdmin && !defendant.isClosedWithoutEnforcement
      ? {
          title: 'Ljúka máli án fullnustu',
          onClick: () => setModalVisible('CLOSE_WITHOUT_ENFORCEMENT'),
        }
      : undefined

  // The acquittal is recorded on the verdict that counts for the defendant: the
  // Court of Appeals verdict once it is in effect, else the district court one.
  const acquittal: ContextMenuItem | undefined =
    Boolean(verdict) &&
    !isFine &&
    !defendant.isSentToPrisonAdmin &&
    !defendant.isClosedWithoutEnforcement &&
    !verdict?.defendantHasRequestedAppeal
      ? {
          title: `${isAcquitted ? 'Afskrá' : 'Skrá'} sýknudóm`,
          onClick: () => {
            const update = {
              caseId: workingCase.id,
              defendantId: defendant.id,
              isAcquittedByPublicProsecutionOffice: !isAcquitted,
            }

            if (isAppealVerdictInEffectForDefendant(workingCase, defendant)) {
              setAndSendAppealVerdictAcquittalToServer(update, setWorkingCase)
              return
            }

            setAndSendVerdictToServer(update, setWorkingCase)
          },
        }
      : undefined

  const appealPermission: ContextMenuItem | undefined =
    Boolean(verdict) && !isAcquitted && !defendant.isClosedWithoutEnforcement
      ? {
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
        }
      : undefined

  const modal = (
    <>
      {modalVisible === 'REVOKE_SEND_TO_PRISON_ADMIN' && (
        <Modal
          title="Afturkalla úr fullnustu"
          text={`Mál ${workingCase.courtCaseNumber} verður afturkallað.\nÁkærði: ${defendant.name}.`}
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
      {modalVisible === 'CLOSE_WITHOUT_ENFORCEMENT' && (
        <Modal
          title="Ljúka máli án fullnustu"
          text={`Máli ${workingCase.courtCaseNumber} verður lokið án fullnustu gagnvart ákærða ${defendant.name}.\nAthugið að ekki er hægt að afturkalla þessa aðgerð.`}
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
    </>
  )

  return {
    registerInPoliceSystem,
    revokeSendToPrisonAdmin,
    closeWithoutEnforcement,
    acquittal,
    appealPermission,
    modal,
  }
}

export default useVerdictEnforcementActions
