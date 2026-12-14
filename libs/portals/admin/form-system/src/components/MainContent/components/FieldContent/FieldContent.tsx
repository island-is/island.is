import { FormSystemField } from '@island.is/api/schema'
import { FieldTypesEnum, ListTypesEnum } from '@island.is/form-system/enums'
import { m } from '@island.is/form-system/ui'
import { useLocale } from '@island.is/localization'
import {
  isRealEstateField,
  isVehicleField,
  supportsMultisetPopulation,
  supportsPopulation,
  supportsReadonlyPopulation,
} from '@island.is/form-system/shared'
import {
  AccordionItem,
  Box,
  Button,
  Checkbox,
  Input,
  ModalBase,
  Stack,
  Text,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { useContext, useEffect, useState } from 'react'
import { ControlContext } from '../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../lib/utils/interfaces'
import * as styles from '../../MainContent.css'
import { Preview } from '../Preview/Preview'
import { InitiallyExpandedAccordionItem } from '../InitiallyExpandedAccordionItem'
import { BaseInput } from './components/BaseInput'
import { SettingsAccordion } from '../SettingsAccordion'
import { PopulationExamples } from './components/PopulationExamples'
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
  identifierExpanded: boolean
  setIdentifierExpanded: (expanded: boolean) => void
}

const populateLabel = 'Sækja gögn þegar skjár opnast (POPULATE)'

export const FieldContent = ({
  identifierEditingEnabled,
  setIdentifierEditingEnabled,
  fieldPreviewEnabled,
  setFieldPreviewEnabled,
  identifierExpanded,
  setIdentifierExpanded,
}: Props) => {
  const {
    control,
    controlDispatch,
    inListBuilder,
    setFocus,
    focus,
    updateActiveItem,
    setSelectStatus,
  } = useContext(ControlContext)
  const { formatMessage } = useLocale()
  const currentItem = control.activeItem.data as FormSystemField
  const { fieldType } = currentItem
  const [pendingPredeterminedListId, setPendingPredeterminedListId] =
    useState<string>()
  const [pendingPopulateFieldId, setPendingPopulateFieldId] = useState<string>()
  useEffect(() => {
    setPendingPredeterminedListId(undefined)
    setPendingPopulateFieldId(undefined)
  }, [currentItem.id])

  const listType = currentItem.fieldSettings?.listType
  const isPredeterminedDropdown =
    fieldType === FieldTypesEnum.DROPDOWN_LIST &&
    (pendingPredeterminedListId === currentItem.id ||
      Boolean(listType && listType !== ListTypesEnum.CUSTOM))
  const hasZendeskSettings = control.form.submissionServiceUrl === 'zendesk'
  const showIdentifier = control.form.submissionServiceUrl !== 'zendesk'
  const screen = control.form.screens?.find(
    (screen) => screen?.id === currentItem.screenId,
  )
  const hasService = Boolean(control.form.submissionServiceUrl?.trim())
  const showPopulate =
    !hasZendeskSettings &&
    !isPredeterminedDropdown &&
    supportsPopulation(currentItem)
  const populationBlockedByMultiset = Boolean(
    screen?.isMulti &&
      currentItem.isPartOfMultiset &&
      !supportsMultisetPopulation(currentItem),
  )
  const populationEnabled = showPopulate && !populationBlockedByMultiset
  const setShouldPopulate = (value: boolean) => {
    if (value) setSelectStatus(NavbarSelectStatus.OFF)
    controlDispatch({
      type: 'SET_ANY_FIELD_SETTING',
      payload: {
        property: 'shouldPopulate',
        value,
        update: updateActiveItem,
      },
    })
  }

  if (inListBuilder) {
    return <ListBuilder />
  } else if (fieldType === FieldTypesEnum.PAYMENT) {
    return <PaymentField />
  } else {
    return (
      <Stack space={2}>
        <BaseInput />
        <FieldSettings
          isPredeterminedDropdown={isPredeterminedDropdown}
          onDropdownModeChange={(isPredetermined) =>
            setPendingPredeterminedListId(
              isPredetermined ? currentItem.id : undefined,
            )
          }
        />
        <Stack key={currentItem.id} space={0}>
          {showPopulate && (
            <SettingsAccordion>
              <InitiallyExpandedAccordionItem
                id={`field-populate-${currentItem.id}`}
                label="Populate"
                startExpanded={
                  currentItem.fieldSettings?.shouldPopulate ?? false
                }
              >
                <Stack space={2}>
                  {populationBlockedByMultiset && (
                    <Text variant="small">
                      Ekki er hægt að nota Populate fyrir reiti í fjölmengi.
                      Afveldu Hluti af fjölmengi til að virkja þennan valkost.
                    </Text>
                  )}
                  <Checkbox
                    large
                    name="shouldPopulate"
                    label={populateLabel}
                    subLabel={
                      fieldType === FieldTypesEnum.DROPDOWN_LIST ||
                      fieldType === FieldTypesEnum.RADIO_BUTTONS
                        ? 'Ef populate er valið kemur það í stað listans'
                        : isRealEstateField(currentItem) &&
                          currentItem.fieldSettings?.isDropdown
                        ? 'Ef populate er valið þá kemur það í stað listans af eigin fasteignum og sá listi er ekki sóttur'
                        : isVehicleField(currentItem) &&
                          currentItem.fieldSettings?.isDropdown
                        ? 'Ef populate er valið þá kemur það í stað listans af eigin ökutækjum og sá listi er ekki sóttur'
                        : undefined
                    }
                    checked={currentItem.fieldSettings?.shouldPopulate ?? false}
                    disabled={
                      control.isReadOnly ||
                      populationBlockedByMultiset ||
                      (!hasService &&
                        !currentItem.fieldSettings?.shouldPopulate)
                    }
                    onChange={(event) => {
                      if (
                        control.isReadOnly ||
                        populationBlockedByMultiset ||
                        (event.target.checked && !hasService)
                      )
                        return
                      if (
                        event.target.checked &&
                        ((fieldType === FieldTypesEnum.CHECKBOX &&
                          currentItem.fieldSettings?.isCheckboxGroup &&
                          currentItem.list?.some((item) => item != null)) ||
                          control.form.dependencies?.some(
                            (dependency) =>
                              dependency?.parentProp === currentItem.id,
                          ))
                      ) {
                        setPendingPopulateFieldId(currentItem.id)
                        return
                      }
                      setShouldPopulate(event.target.checked)
                    }}
                  />
                  {supportsReadonlyPopulation(fieldType) &&
                    currentItem.fieldSettings?.shouldPopulate && (
                      <Box display="flex" paddingLeft={3}>
                        <Checkbox
                          name="isReadonly"
                          label="Ekki hægt að breyta gildi reits (readonly)"
                          checked={
                            currentItem.fieldSettings.isReadonly ?? false
                          }
                          disabled={control.isReadOnly}
                          onChange={(event) =>
                            controlDispatch({
                              type: 'SET_FIELD_SETTINGS',
                              payload: {
                                property: 'isReadonly',
                                value: event.target.checked,
                                update: updateActiveItem,
                              },
                            })
                          }
                        />
                      </Box>
                    )}
                  {populationEnabled &&
                    currentItem.fieldSettings?.shouldPopulate && (
                      <ToggleConnection
                        status={NavbarSelectStatus.REQUEST_FIELDS}
                      />
                    )}
                  <PopulationExamples field={currentItem} form={control.form} />
                </Stack>
              </InitiallyExpandedAccordionItem>
            </SettingsAccordion>
          )}
          <SettingsAccordion>
            <AccordionItem
              id={`field-preview-${currentItem.id}`}
              label="Sýnishorn"
              expanded={fieldPreviewEnabled}
              onToggle={setFieldPreviewEnabled}
            >
              {fieldPreviewEnabled && (
                <Preview
                  key={currentItem.id}
                  data={currentItem}
                  populationEnabled={populationEnabled}
                />
              )}
            </AccordionItem>
          </SettingsAccordion>
          {showIdentifier && (
            <SettingsAccordion>
              <AccordionItem
                id={`field-identifier-${currentItem.id}`}
                label="Identifier"
                expanded={identifierExpanded}
                onToggle={setIdentifierExpanded}
              >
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
              </AccordionItem>
            </SettingsAccordion>
          )}
          {hasZendeskSettings && currentItem.fieldSettings && (
            <SettingsAccordion>
              <InitiallyExpandedAccordionItem
                id={`field-zendesk-${currentItem.id}`}
                label="Zendesk"
                startExpanded={
                  currentItem.fieldSettings.zendeskIsCustomField ?? false
                }
              >
                <ZendeskSettings fieldSettings={currentItem.fieldSettings} />
              </InitiallyExpandedAccordionItem>
            </SettingsAccordion>
          )}
        </Stack>
        <ModalBase
          baseId={`clear-populate-dependencies-${currentItem.id}`}
          isVisible={
            pendingPopulateFieldId === currentItem.id &&
            !currentItem.fieldSettings?.shouldPopulate
          }
          onVisibilityChange={(visible) => {
            if (!visible) setPendingPopulateFieldId(undefined)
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
                  fieldType === FieldTypesEnum.CHECKBOX &&
                    currentItem.fieldSettings?.isCheckboxGroup &&
                    currentItem.list?.some((item) => item != null)
                    ? m.clearCheckboxListPopulationConfirm
                    : m.clearPopulationDependenciesConfirm,
                )}
              </Text>
              <Box display="flex" justifyContent="spaceBetween">
                <Button variant="ghost" onClick={closeModal}>
                  {formatMessage(m.cancel)}
                </Button>
                <Button
                  disabled={
                    control.isReadOnly || !populationEnabled || !hasService
                  }
                  onClick={() => {
                    if (
                      !control.isReadOnly &&
                      populationEnabled &&
                      hasService &&
                      pendingPopulateFieldId === currentItem.id &&
                      !currentItem.fieldSettings?.shouldPopulate
                    ) {
                      setShouldPopulate(true)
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
}
