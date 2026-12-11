import { FormSystemField } from '@island.is/api/schema'
import { m } from '@island.is/form-system/ui'
import { Checkbox, Stack } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useContext } from 'react'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { ToggleConnection } from './ToggleConnection'

export const CheckboxSettings = () => {
  const { control, controlDispatch, updateActiveItem } =
    useContext(ControlContext)
  const { activeItem, isReadOnly } = control
  const currentItem = activeItem.data as FormSystemField
  const { fieldSettings } = currentItem
  const { formatMessage } = useLocale()

  return (
    <Stack space={2}>
      <Checkbox
        checked={fieldSettings?.isLarge ?? false}
        label={formatMessage(m.largeCheckbox)}
        disabled={isReadOnly}
        onChange={(event) =>
          controlDispatch({
            type: 'SET_FIELD_SETTINGS',
            payload: {
              property: 'isLarge',
              value: event.target.checked,
              update: updateActiveItem,
            },
          })
        }
      />
      <ToggleConnection />
    </Stack>
  )
}
