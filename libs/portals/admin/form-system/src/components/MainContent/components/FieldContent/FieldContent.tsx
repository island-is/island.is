import { FormSystemField } from '@island.is/api/schema'
import { supportsPopulation } from '@island.is/form-system/shared'
import { FieldTypesEnum } from '@island.is/form-system/ui'
import {
  Box,
  Checkbox,
  Divider,
  Input,
  Stack,
  Text,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { useContext } from 'react'
import { ControlContext } from '../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../lib/utils/interfaces'
import * as styles from '../../MainContent.css'
import { Preview } from '../Preview/Preview'
import { BaseInput } from './components/BaseInput'
import { FieldSettings } from './components/FieldSettings/FieldSettings'
import { ToggleConnection } from './components/FieldSettings/components/ToggleConnection'
import { ListBuilder } from './components/ListBuilder/ListBuilder'
import { PaymentField } from './components/PaymentField/PaymentField'
import { ZendeskSettings } from './components/ZendeskSettings/ZendeskSettings'

interface Props {
  identifierEditingEnabled: boolean
  setIdentifierEditingEnabled: (enabled: boolean) => void
  fieldPreviewEnabled: boolean
  setFieldPreviewEnabled: (enabled: boolean) => void
}

const populateLabel = 'Sækja gögn þegar síða opnast (POPULATE)'

export const FieldContent = ({
  identifierEditingEnabled,
  setIdentifierEditingEnabled,
  fieldPreviewEnabled,
  setFieldPreviewEnabled,
}: Props) => {
  const {
    control,
    controlDispatch,
    inListBuilder,
    setFocus,
    focus,
    updateActiveItem,
  } = useContext(ControlContext)
  const currentItem = control.activeItem.data as FormSystemField
  const { fieldType } = currentItem
  const hasZendeskSettings = control.form.submissionServiceUrl === 'zendesk'
  const showIdentifier = control.form.submissionServiceUrl !== 'zendesk'
  const screen = control.form.screens?.find(
    (screen) => screen?.id === currentItem.screenId,
  )
  const hasService = Boolean(control.form.submissionServiceUrl?.trim())
  const showPopulate =
    !hasZendeskSettings &&
    supportsPopulation(currentItem) &&
    !(screen?.isMulti && currentItem.isPartOfMultiset)

  if (inListBuilder) {
    return <ListBuilder />
  } else if (fieldType === FieldTypesEnum.PAYMENT) {
    return <PaymentField />
  } else {
    return (
      <Stack space={2}>
        <BaseInput />
        <FieldSettings />
        {showPopulate && (
          <Box display="flex" alignItems="center">
            <Checkbox
              name="shouldPopulate"
              ariaLabel={populateLabel}
              checked={currentItem.fieldSettings?.shouldPopulate ?? false}
              disabled={
                control.isReadOnly ||
                (!hasService && !currentItem.fieldSettings?.shouldPopulate)
              }
              onChange={(event) =>
                controlDispatch({
                  type: 'SET_ANY_FIELD_SETTING',
                  payload: {
                    property: 'shouldPopulate',
                    value: event.target.checked,
                    update: updateActiveItem,
                  },
                })
              }
            />
            <Text as="span">{populateLabel}</Text>
          </Box>
        )}
        {showPopulate && currentItem.fieldSettings?.shouldPopulate && (
          <ToggleConnection status={NavbarSelectStatus.REQUEST_FIELDS} />
        )}
        <Divider />
        <Box display="flex" alignItems="center">
          <Checkbox
            name="enableFieldPreview"
            label="Sjá sýnishorn"
            checked={fieldPreviewEnabled}
            onChange={(event) => setFieldPreviewEnabled(event.target.checked)}
          />
        </Box>
        {fieldPreviewEnabled && (
          <Preview key={currentItem.id} data={currentItem} />
        )}
        {hasZendeskSettings && currentItem.fieldSettings && (
          <ZendeskSettings fieldSettings={currentItem.fieldSettings} />
        )}
        {showIdentifier && (
          <Box marginTop={2}>
            <Box marginBottom={2}>
              <ToggleSwitchCheckbox
                className={styles.identifierToggle}
                name="enableIdentifierEditing"
                label="Gera breytingu á identifier (má vera textastrengur)"
                checked={identifierEditingEnabled}
                disabled={control.isReadOnly}
                onChange={setIdentifierEditingEnabled}
              />
            </Box>
            <Input
              label="identifier"
              name="identifier"
              value={currentItem.identifier ?? ''}
              backgroundColor="blue"
              onChange={(e) =>
                controlDispatch({
                  type: 'CHANGE_IDENTIFIER',
                  payload: { newValue: e.target.value },
                })
              }
              onFocus={(e) => setFocus(e.target.value)}
              onBlur={(e) => e.target.value !== focus && updateActiveItem()}
              readOnly={control.isReadOnly || !identifierEditingEnabled}
            />
          </Box>
        )}
      </Stack>
    )
  }
}
