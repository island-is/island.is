import { FormSystemField } from '@island.is/api/schema'
import { m } from '@island.is/form-system/ui'
import {
  Box,
  Button,
  ModalBase,
  RadioButton,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useContext, useEffect, useState } from 'react'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../../../../lib/utils/interfaces'
import { ToggleConnection } from './ToggleConnection'

export const CheckboxModeSettings = () => {
  const { control, controlDispatch, updateActiveItem, setSelectStatus } =
    useContext(ControlContext)
  const { activeItem, isReadOnly } = control
  const currentItem = activeItem.data as FormSystemField
  const { fieldSettings } = currentItem
  const isGroup = fieldSettings?.isCheckboxGroup ?? false
  const radioName = `checkbox-mode-${currentItem.id}`
  const { formatMessage } = useLocale()
  const [pendingModeChange, setPendingModeChange] = useState<{
    fieldId: string
    isGroup: boolean
  }>()

  useEffect(() => {
    setPendingModeChange(undefined)
  }, [currentItem.id])

  const setGroupMode = (value: boolean) => {
    setSelectStatus(NavbarSelectStatus.OFF)
    controlDispatch({
      type: 'SET_FIELD_SETTINGS',
      payload: {
        property: 'isCheckboxGroup',
        value,
        update: updateActiveItem,
      },
    })
  }

  const selectSingleCheckbox = () => {
    if (isReadOnly) return
    if (isGroup && currentItem.list?.some((item) => item != null)) {
      setPendingModeChange({ fieldId: currentItem.id, isGroup: false })
      return
    }
    setGroupMode(false)
  }

  const selectCheckboxGroup = () => {
    if (isReadOnly || fieldSettings?.shouldPopulate) return
    if (
      !isGroup &&
      control.form.dependencies?.some(
        (dependency) => dependency?.parentProp === currentItem.id,
      )
    ) {
      setPendingModeChange({ fieldId: currentItem.id, isGroup: true })
      return
    }
    setGroupMode(true)
  }

  return (
    <Stack space={2}>
      <Stack space={2}>
        <RadioButton
          id={`${radioName}-single`}
          name={radioName}
          label={formatMessage(m.singleCheckbox)}
          checked={!isGroup}
          disabled={isReadOnly}
          onChange={selectSingleCheckbox}
        />
        <RadioButton
          id={`${radioName}-group`}
          name={radioName}
          label={formatMessage(m.checkboxGroup)}
          checked={isGroup}
          disabled={isReadOnly || Boolean(fieldSettings?.shouldPopulate)}
          tooltip={
            fieldSettings?.shouldPopulate
              ? formatMessage(m.checkboxGroupPopulation)
              : undefined
          }
          onChange={selectCheckboxGroup}
        />
      </Stack>
      <ModalBase
        baseId={`clear-checkbox-group-${currentItem.id}`}
        isVisible={
          pendingModeChange != null &&
          pendingModeChange.fieldId === currentItem.id &&
          pendingModeChange.isGroup !== isGroup
        }
        onVisibilityChange={(visible) => {
          if (!visible) setPendingModeChange(undefined)
        }}
        modalLabel={formatMessage(m.areYouSure)}
        removeOnClose
      >
        {({ closeModal }: { closeModal: () => void }) => (
          <Box
            background="white"
            borderRadius="large"
            padding={[3, 6]}
            style={{
              maxWidth: 480,
              margin: '80px auto',
              boxShadow: '0px 4px 70px rgba(0, 97, 255, 0.1)',
            }}
          >
            <Text variant="h3" marginBottom={2}>
              {formatMessage(m.areYouSure)}
            </Text>
            <Text marginBottom={4}>
              {formatMessage(
                pendingModeChange?.isGroup
                  ? m.clearCheckboxDependenciesConfirm
                  : m.clearCheckboxGroupConfirm,
              )}
            </Text>
            <Box display="flex" justifyContent="spaceBetween">
              <Button variant="ghost" onClick={closeModal}>
                {formatMessage(m.cancel)}
              </Button>
              <Button
                disabled={
                  isReadOnly ||
                  Boolean(
                    pendingModeChange?.isGroup && fieldSettings?.shouldPopulate,
                  )
                }
                onClick={() => {
                  if (
                    !isReadOnly &&
                    pendingModeChange?.fieldId === currentItem.id &&
                    pendingModeChange.isGroup !== isGroup &&
                    (!pendingModeChange.isGroup ||
                      !fieldSettings?.shouldPopulate)
                  ) {
                    setGroupMode(pendingModeChange.isGroup)
                  }
                  closeModal()
                }}
              >
                {formatMessage(m.confirm)}
              </Button>
            </Box>
          </Box>
        )}
      </ModalBase>
    </Stack>
  )
}

export const CheckboxSettings = () => {
  const { control, setInListBuilder } = useContext(ControlContext)
  const currentItem = control.activeItem.data as FormSystemField
  const { formatMessage } = useLocale()

  if (currentItem.fieldSettings?.shouldPopulate) return null

  return currentItem.fieldSettings?.isCheckboxGroup ? (
    <Button variant="ghost" onClick={() => setInListBuilder(true)}>
      {formatMessage(m.listBuilder)}
    </Button>
  ) : (
    <ToggleConnection />
  )
}
