import { SectionTypes } from '@island.is/form-system/enums'
import { m } from '@island.is/form-system/ui'
import { Box, Tabs } from '@island.is/island-ui/core'
import { useContext } from 'react'
import { useIntl } from 'react-intl'
import { Outlet } from 'react-router-dom'
import { ControlContext } from '../../context/ControlContext'
import { baseSettingsStep } from '../../lib/utils/getBaseSettingsSection'
import { NavbarSelectStatus } from '../../lib/utils/interfaces'
import * as styles from './FormHeader.css'

type FormTabType = {
  id: 'settings' | 'step'
  label: string
}

const FORM_TABS: FormTabType[] = [
  {
    id: 'settings',
    label: 'GrunnStillingar',
  },
  {
    id: 'step',
    label: 'Skref',
  },
]

export const FormHeader = () => {
  const { formatMessage } = useIntl()
  const {
    control,
    controlDispatch,
    setInSettings,
    inSettings,
    selectStatus,
    applicantDependencyParent,
  } = useContext(ControlContext)
  const { sections } = control.form

  const tabsLocked =
    !!applicantDependencyParent || selectStatus !== NavbarSelectStatus.OFF

  const onTabChange = (tabId: string) => {
    if (tabsLocked) return
    if (tabId === 'settings') {
      controlDispatch({
        type: 'SET_ACTIVE_ITEM',
        payload: {
          activeItem: {
            type: 'Section',
            data: baseSettingsStep,
          },
        },
      })
      setInSettings(true)
    } else {
      const section = sections?.find(
        (s) => s?.sectionType === SectionTypes.INPUT,
      )
      controlDispatch({
        type: 'SET_ACTIVE_ITEM',
        payload: {
          activeItem: {
            type: 'Section',
            data: section,
          },
        },
      })
      setInSettings(false)
    }
  }
  return (
    <Box>
      <Box className={styles.tabWrapper}>
        <Tabs
          label="formTabs"
          tabs={FORM_TABS.map((tab) => ({
            id: tab.id,
            disabled: tabsLocked,
            label: formatMessage(m[tab.id as keyof typeof m]),
            content: <Outlet />,
          }))}
          onChange={onTabChange}
          variant="default"
          selected={inSettings ? 'settings' : 'step'}
        />
      </Box>
    </Box>
  )
}
