import type { FC } from 'react'
import { useContext } from 'react'

import {
  isPublicProsecutionOfficeUser,
  isPublicProsecutionUser,
} from '@island.is/judicial-system/types'
import ContextMenuCard from '@island.is/judicial-system-web/src/components/Cards/ContextMenuCard/ContextMenuCard'
import type { ContextMenuItem } from '@island.is/judicial-system-web/src/components/ContextMenu/ContextMenu'
import { UserContext } from '@island.is/judicial-system-web/src/components/UserProvider/UserProvider'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'

import DefendantVerdictCardTitle from './DefendantVerdictCardTitle'
import { getPublicProsecutorCourtOfAppealsVerdictItems } from './PublicProsecutorCourtOfAppealsVerdictCard.logic'
import useVerdictEnforcementActions from './useVerdictEnforcementActions'
import VerdictTimelineBody from './VerdictTimelineBody'

interface Props {
  defendant: Defendant
  // The last day the prosecution can appeal the Court of Appeals' verdict to
  // the Supreme Court.
  prosecutionAppealDeadline?: Date
}

/**
 * The public prosecution office's card for the Court of Appeals' verdict on a
 * defendant who appealed, or was appealed against. The verdict is the one in
 * force, so this is where the office keeps track of its enforcement.
 */
const PublicProsecutorCourtOfAppealsVerdictCard: FC<Props> = (props) => {
  const { defendant, prosecutionAppealDeadline } = props
  const { user } = useContext(UserContext)
  const enforcementActions = useVerdictEnforcementActions(defendant)

  const contextMenuItems = [
    enforcementActions.registerInPoliceSystem,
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
            isPublicProsecutionOfficeUser(user) ||
              isPublicProsecutionUser(user),
          )}
        />
      </ContextMenuCard>
      {enforcementActions.modal}
    </>
  )
}

export default PublicProsecutorCourtOfAppealsVerdictCard
