import type { FC } from 'react'
import { useContext } from 'react'
import { useRouter } from 'next/router'

import { PUBLIC_PROSECUTOR_STAFF_INDICTMENT_CASE_SEND_TO_PRISON_ADMIN_ROUTE } from '@island.is/judicial-system/consts'
import ContextMenuCard from '@island.is/judicial-system-web/src/components/Cards/ContextMenuCard/ContextMenuCard'
import type { ContextMenuItem } from '@island.is/judicial-system-web/src/components/ContextMenu/ContextMenu'
import { FormContext } from '@island.is/judicial-system-web/src/components/FormProvider/FormProvider'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'

import DefendantVerdictCardTitle from './DefendantVerdictCardTitle'
import {
  getPublicProsecutorCourtOfAppealsVerdictItems,
  isCourtOfAppealsVerdictReadyForEnforcement,
} from './PublicProsecutorCourtOfAppealsVerdictCard.logic'
import useVerdictEnforcementActions from './useVerdictEnforcementActions'
import VerdictTimelineBody from './VerdictTimelineBody'
import { isAcquittedByPublicProsecutionOffice } from './VerdictTimelineCard.logic'

interface Props {
  defendant: Defendant
  // The last day the prosecution can appeal the Court of Appeals' verdict to
  // the Supreme Court.
  prosecutionAppealDeadline?: Date
  // Whether the office has confirmed its decision on serving the verdict, as
  // opposed to having only picked one.
  isServiceDecisionConfirmed: boolean
}

/**
 * The public prosecution office's card for the Court of Appeals' verdict on a
 * defendant who appealed, or was appealed against. The verdict is the one in
 * force, so this is where the office keeps track of its enforcement.
 */
const PublicProsecutorCourtOfAppealsVerdictCard: FC<Props> = (props) => {
  const { defendant, prosecutionAppealDeadline, isServiceDecisionConfirmed } =
    props
  const router = useRouter()
  const { workingCase } = useContext(FormContext)
  const enforcementActions = useVerdictEnforcementActions(defendant)

  const sendToPrisonAdmin: ContextMenuItem | undefined =
    isCourtOfAppealsVerdictReadyForEnforcement(
      defendant,
      isServiceDecisionConfirmed,
    ) &&
    !isAcquittedByPublicProsecutionOffice(workingCase, defendant) &&
    !defendant.verdict?.defendantHasRequestedAppeal &&
    !defendant.isSentToPrisonAdmin &&
    !defendant.isClosedWithoutEnforcement
      ? {
          title: 'Senda til fullnustu',
          onClick: () => {
            router.push(
              `${PUBLIC_PROSECUTOR_STAFF_INDICTMENT_CASE_SEND_TO_PRISON_ADMIN_ROUTE}/${workingCase.id}/${defendant.id}`,
            )
          },
        }
      : undefined

  const contextMenuItems = [
    enforcementActions.registerInPoliceSystem,
    sendToPrisonAdmin,
    enforcementActions.revokeSendToPrisonAdmin,
    enforcementActions.closeWithoutEnforcement,
    enforcementActions.acquittal,
    enforcementActions.appealPermission,
  ].filter((item): item is ContextMenuItem => Boolean(item))

  return (
    <>
      <ContextMenuCard
        title={<DefendantVerdictCardTitle defendant={defendant} />}
        menuLabel={`Valmynd fyrir ${defendant.name}`}
        contextMenuItems={contextMenuItems}
      >
        <VerdictTimelineBody
          eyebrow="Dómur Landsréttar"
          items={getPublicProsecutorCourtOfAppealsVerdictItems(
            defendant,
            prosecutionAppealDeadline,
          )}
        />
      </ContextMenuCard>
      {enforcementActions.modal}
    </>
  )
}

export default PublicProsecutorCourtOfAppealsVerdictCard
