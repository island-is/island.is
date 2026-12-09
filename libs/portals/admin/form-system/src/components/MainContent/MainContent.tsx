import {
  FormSystemField,
  FormSystemScreen,
  FormSystemSection,
} from '@island.is/api/schema'
import { SectionTypes } from '@island.is/form-system/enums'
import { m } from '@island.is/form-system/ui'
import {
  AccordionItem,
  Box,
  Checkbox,
  GridColumn as Column,
  Input,
  GridRow as Row,
  Select,
  Stack,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import { Dispatch, SetStateAction, useContext, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'
import { ControlContext } from '../../context/ControlContext'
import { partiesStep } from '../../lib/utils/customSections'
import { NavbarSelectStatus } from '../../lib/utils/interfaces'
import { ApplicantLoginTabs } from './components/ApplicantLoginTabs/ApplicantLoginTabs'
import { BaseSettings } from './components/BaseSettings/BaseSettings'
import { Completed } from './components/Completed/Completed'
import { FieldContent } from './components/FieldContent/FieldContent'
import { InitiallyExpandedAccordionItem } from './components/InitiallyExpandedAccordionItem'
import { ValidationExamples } from './components/ValidationExamples'
import { SettingsAccordion } from './components/SettingsAccordion'
import { ToggleConnection } from './components/FieldContent/components/FieldSettings/components/ToggleConnection'
import { Lifetime } from './components/Lifetime/Lifetime'
import { Payment } from './components/Payment/Payment'
import { Premises } from './components/Premises/Premises'
import { PreviewStepOrGroup } from './components/PreviewStepOrGroup/PreviewStepOrGroup'
import { RelevantParties } from './components/RelevantParties/RelevantParties'
import { Urls } from './components/Urls/Urls'
import { Deadline } from './components/Deadline/Deadline'
import * as styles from './MainContent.css'

interface Props {
  onPreviewScreen: () => void
  openPreview: boolean
  setOpenPreview: Dispatch<SetStateAction<boolean>>
  enforcePreviewRestrictions?: boolean
}

export const MainContent = ({
  onPreviewScreen,
  openPreview,
  setOpenPreview,
  enforcePreviewRestrictions,
}: Props) => {
  const {
    control,
    controlDispatch,
    updateActiveItem,
    setFocus,
    focus,
    getTranslation,
  } = useContext(ControlContext)
  const { activeItem, form, isReadOnly } = control
  const { formatMessage } = useIntl()
  const [identifierEditingEnabled, setIdentifierEditingEnabled] =
    useState(false)
  const [fieldPreviewEnabled, setFieldPreviewEnabled] = useState(false)
  const [identifierExpanded, setIdentifierExpanded] = useState(false)

  const showIdentifier =
    form.submissionServiceUrl !== 'zendesk' && activeItem.type === 'Screen'

  const activeScreen =
    activeItem.type === 'Screen'
      ? (activeItem.data as FormSystemScreen)
      : undefined

  const screenHasMultisetFields = useMemo(() => {
    if (!activeScreen?.id) return false

    return (
      form.fields?.some(
        (field) =>
          field?.screenId === activeScreen.id &&
          (field as FormSystemField)?.isPartOfMultiset === true,
      ) ?? false
    )
  }, [form.fields, activeScreen?.id])

  // 3) Disable only when checkbox is checked AND there are multiset fields
  const disableAllowMultiple =
    (activeScreen?.isMulti ?? false) && screenHasMultisetFields

  if (!activeItem.data) {
    return null
  }

  return (
    <Box style={{ display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
      {activeItem.type === 'Field' ? (
        <FieldContent
          identifierEditingEnabled={identifierEditingEnabled}
          setIdentifierEditingEnabled={setIdentifierEditingEnabled}
          fieldPreviewEnabled={fieldPreviewEnabled}
          setFieldPreviewEnabled={setFieldPreviewEnabled}
          identifierExpanded={identifierExpanded}
          setIdentifierExpanded={setIdentifierExpanded}
        />
      ) : activeItem.type === 'Section' &&
        (activeItem.data as FormSystemSection).id === 'BaseSettings' ? (
        <BaseSettings />
      ) : activeItem.type === 'Section' &&
        (activeItem.data as FormSystemSection).sectionType ===
          SectionTypes.PREMISES ? (
        <Premises onPreview={onPreviewScreen} />
      ) : activeItem.type === 'Section' &&
        activeItem.data.id === partiesStep.id ? (
        <ApplicantLoginTabs form={form} isReadOnly={isReadOnly} />
      ) : activeItem.type === 'Section' &&
        (activeItem.data as FormSystemSection).sectionType ===
          SectionTypes.PARTIES ? (
        <RelevantParties onPreview={onPreviewScreen} />
      ) : (activeItem.data as FormSystemSection).sectionType ===
        SectionTypes.COMPLETED ? (
        <Completed onPreview={onPreviewScreen} />
      ) : activeItem.type === 'Section' &&
        (activeItem.data as FormSystemSection).id === 'Urls' ? (
        <Urls />
      ) : activeItem.type === 'Section' &&
        (activeItem.data as FormSystemSection).id === 'Lifetime' ? (
        <Lifetime />
      ) : activeItem.type === 'Section' &&
        (activeItem.data as FormSystemSection).id === 'Deadline' ? (
        <Deadline />
      ) : (activeItem.data as FormSystemSection).sectionType ===
        SectionTypes.PAYMENT ? (
        <Payment />
      ) : (
        <Stack space={2}>
          <Row>
            <Column span="10/10">
              <Input
                label={formatMessage(m.name)}
                name="name"
                value={activeItem?.data?.name?.is ?? ''}
                backgroundColor="blue"
                readOnly={isReadOnly}
                onChange={(e) =>
                  controlDispatch({
                    type: 'CHANGE_NAME',
                    payload: {
                      lang: 'is',
                      newValue: e.target.value,
                    },
                  })
                }
                onFocus={(e) => setFocus(e.target.value)}
                onBlur={(e) => e.target.value !== focus && updateActiveItem()}
              />
            </Column>
          </Row>
          <Row>
            <Column span="10/10">
              <Input
                label={formatMessage(m.nameEnglish)}
                name="nameEn"
                value={activeItem?.data?.name?.en ?? ''}
                backgroundColor="blue"
                readOnly={isReadOnly}
                onChange={(e) =>
                  controlDispatch({
                    type: 'CHANGE_NAME',
                    payload: {
                      lang: 'en',
                      newValue: e.target.value,
                    },
                  })
                }
                onFocus={async (e) => {
                  if (
                    !activeItem?.data?.name?.en &&
                    activeItem?.data?.name?.is !== ''
                  ) {
                    const translation = await getTranslation(
                      activeItem?.data?.name?.is ?? '',
                    )
                    controlDispatch({
                      type: 'CHANGE_NAME',
                      payload: {
                        lang: 'en',
                        newValue: translation.translation,
                      },
                    })
                  }
                  setFocus(e.target.value)
                }}
                onBlur={(e) => e.target.value !== focus && updateActiveItem()}
              />
            </Column>
          </Row>
          {activeItem.type === 'Screen' && (
            <>
              <Row>
                <Column span="3/12">
                  <Checkbox
                    name="multi"
                    disabled={isReadOnly || disableAllowMultiple}
                    tooltip={
                      disableAllowMultiple
                        ? 'Ekki er hægt að afmerkja skjá sem fjölval ef hann hefur reit sem er merktur sem hluti af fjölmenginu'
                        : undefined
                    }
                    label={formatMessage(m.allowMultiple)}
                    checked={
                      (activeItem.data as FormSystemScreen).isMulti ?? false
                    }
                    onChange={(e) => {
                      controlDispatch({
                        type: 'TOGGLE_IS_MULTI',
                        payload: {
                          checked: e.target.checked,
                          update: () => undefined,
                        },
                      })
                      const val = e.target.checked ? 2 : 0
                      controlDispatch({
                        type: 'CHANGE_MULTI_MAX',
                        payload: {
                          value: val,
                          update: updateActiveItem,
                        },
                      })
                    }}
                  />
                </Column>
              </Row>
              <Row>
                <Column span="7/12">
                  {(activeItem.data as FormSystemScreen).isMulti && (
                    <Box marginTop={2}>
                      <Select
                        name="multiMax"
                        label={formatMessage(m.multiMax)}
                        isDisabled={isReadOnly}
                        backgroundColor="blue"
                        options={Array.from({ length: 35 - 2 + 1 }, (_, i) => {
                          const n = i + 2
                          return { label: String(n), value: String(n) }
                        })}
                        value={{
                          label: String(
                            (activeItem.data as FormSystemScreen).multiMax ?? 2,
                          ),
                          value: String(
                            (activeItem.data as FormSystemScreen).multiMax ?? 2,
                          ),
                        }}
                        onChange={(
                          e: { label: string; value: string } | null,
                        ) => {
                          controlDispatch({
                            type: 'CHANGE_MULTI_MAX',
                            payload: {
                              value: Number(e?.value),
                              update: updateActiveItem,
                            },
                          })
                        }}
                      />
                    </Box>
                  )}
                </Column>
              </Row>
              <Row>
                <Column span="12/12">
                  {form.submissionServiceUrl !== 'zendesk' && (
                    <Box marginTop={2}>
                      <Stack space={0}>
                        {form.useValidate && (
                          <SettingsAccordion key={activeItem.data.id}>
                            <InitiallyExpandedAccordionItem
                              id={`screen-validate-${activeItem.data.id}`}
                              label="Validate"
                              startExpanded={
                                activeScreen?.shouldValidate ?? false
                              }
                            >
                              <Checkbox
                                name="validate"
                                disabled={isReadOnly}
                                label={formatMessage(m.screenValidate)}
                                checked={
                                  (activeItem.data as FormSystemScreen)
                                    .shouldValidate ?? false
                                }
                                onChange={(e) =>
                                  controlDispatch({
                                    type: 'TOGGLE_SHOULD_VALIDATE',
                                    payload: {
                                      checked: e.target.checked,
                                      update: updateActiveItem,
                                    },
                                  })
                                }
                              />
                              {activeScreen && (
                                <Box marginTop={2}>
                                  <Stack space={2}>
                                    {activeScreen.shouldValidate && (
                                      <ToggleConnection
                                        status={
                                          NavbarSelectStatus.REQUEST_FIELDS
                                        }
                                      />
                                    )}
                                    <ValidationExamples
                                      screen={activeScreen}
                                      form={form}
                                    />
                                  </Stack>
                                </Box>
                              )}
                            </InitiallyExpandedAccordionItem>
                          </SettingsAccordion>
                        )}
                        {showIdentifier && (
                          <SettingsAccordion>
                            <AccordionItem
                              id={`screen-identifier-${activeItem.data.id}`}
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
                                  disabled={isReadOnly}
                                  onChange={setIdentifierEditingEnabled}
                                />
                              </Box>
                              <Input
                                label="identifier"
                                name="identifier"
                                value={
                                  (activeItem.data as FormSystemScreen)
                                    .identifier ?? ''
                                }
                                backgroundColor="blue"
                                onChange={(e) =>
                                  controlDispatch({
                                    type: 'CHANGE_IDENTIFIER',
                                    payload: { newValue: e.target.value },
                                  })
                                }
                                onFocus={(e) => setFocus(e.target.value)}
                                onBlur={(e) =>
                                  e.target.value !== focus && updateActiveItem()
                                }
                                readOnly={
                                  isReadOnly || !identifierEditingEnabled
                                }
                              />
                            </AccordionItem>
                          </SettingsAccordion>
                        )}
                      </Stack>
                    </Box>
                  )}
                </Column>
              </Row>
            </>
          )}
        </Stack>
      )}
      {openPreview && (
        <PreviewStepOrGroup
          setOpenPreview={setOpenPreview}
          enforceRestrictions={enforcePreviewRestrictions}
        />
      )}
    </Box>
  )
}
