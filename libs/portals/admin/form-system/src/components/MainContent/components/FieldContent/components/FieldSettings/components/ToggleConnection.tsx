import { m } from '@island.is/form-system/ui'
import {
  Box,
  GridColumn as Column,
  GridRow as Row,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { useContext, useEffect } from 'react'
import { useIntl } from 'react-intl'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../../../../lib/utils/interfaces'
import * as styles from '../../../../../MainContent.css'

interface Props {
  status?: NavbarSelectStatus
}

export const ToggleConnection = ({
  status = NavbarSelectStatus.NORMAL,
}: Props) => {
  const { selectStatus, setSelectStatus, control } = useContext(ControlContext)
  const { isReadOnly } = control
  const isRequestConnection = status === NavbarSelectStatus.REQUEST_FIELDS

  const { formatMessage } = useIntl()
  useEffect(() => {
    if (status !== NavbarSelectStatus.REQUEST_FIELDS) return
    return () => setSelectStatus(NavbarSelectStatus.OFF)
  }, [control.activeItem.data?.id, status, setSelectStatus])
  if (
    !isRequestConnection &&
    control.activeItem.type === 'Field' &&
    (control.activeItem.data as FormSystemField)?.fieldSettings?.shouldPopulate
  ) {
    return null
  }
  return (
    <Row>
      <Column>
        <Box paddingLeft={isRequestConnection ? 3 : 0}>
          <ToggleSwitchCheckbox
            className={
              isRequestConnection ? styles.identifierToggle : undefined
            }
            name={isRequestConnection ? 'connectInputFields' : 'connect'}
            label={formatMessage(
              isRequestConnection ? m.connectRequestInputs : m.connect,
            )}
            checked={selectStatus === status}
            disabled={isReadOnly}
            onChange={(e) =>
              setSelectStatus(e ? status : NavbarSelectStatus.OFF)
            }
          />
        </Box>
      </Column>
    </Row>
  )
}
import { FormSystemField } from '@island.is/api/schema'
