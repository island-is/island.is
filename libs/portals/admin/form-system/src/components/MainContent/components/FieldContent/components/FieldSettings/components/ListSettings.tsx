import { FormSystemField } from '@island.is/api/schema'
import { useLazyQuery, useMutation } from '@apollo/client'
import {
  GET_ORGANIZATION_ZENDESK_INSTANCE,
  UPDATE_ORGANIZATION_ZENDESK_INSTANCE,
} from '@island.is/form-system/graphql'
import { FieldTypesEnum, ListTypesEnum } from '@island.is/form-system/enums'
import { m } from '@island.is/form-system/ui'
import {
  AlertMessage,
  Box,
  Button,
  Checkbox,
  GridColumn as Column,
  GridRow as Row,
  Input,
  ModalBase,
  RadioButton,
  Select,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useContext, useEffect, useState } from 'react'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { ListFromUrl } from './ListFromUrl'

type ZendeskInstanceConfig = {
  serviceSystemInstance: string
  serviceSystemBrandID: string
}

const parseZendeskBrandIds = (brandIds?: string | null) =>
  brandIds
    ?.split(';')
    .map((brandId) => brandId.trim())
    .filter(Boolean) ?? []

const formatZendeskInstance = (zendeskInstance?: string | null) =>
  zendeskInstance ? `${zendeskInstance}.zendesk.com` : ''

const unsupportedZendeskInstanceMessage =
  'Zendesk instance er ekki gilt. Athugaðu skráningu þína í Contentful.'

interface Props {
  dropdownMode?: {
    isPredetermined: boolean
    onChange: (isPredetermined: boolean) => void
  }
}

export const ListSettings = ({ dropdownMode }: Props) => {
  const {
    control,
    setInListBuilder,
    controlDispatch,
    setFocus,
    focus,
    updateActiveItem,
  } = useContext(ControlContext)
  const { activeItem, isReadOnly, form } = control
  const currentItem = activeItem.data as FormSystemField
  const { fieldSettings } = currentItem
  const listType = fieldSettings?.listType
  const isCustom = dropdownMode
    ? !dropdownMode.isPredetermined
    : !listType || listType === ListTypesEnum.CUSTOM
  const hasCustomListItems = Boolean(currentItem.list?.length)
  const [pendingPopulationClearId, setPendingPopulationClearId] =
    useState<string>()
  const [isUnsupportedZendeskInstance, setIsUnsupportedZendeskInstance] =
    useState(false)
  const [contentfulZendeskInstance, setContentfulZendeskInstance] = useState<
    string | undefined
  >()
  const [getZendeskInstance] = useLazyQuery(GET_ORGANIZATION_ZENDESK_INSTANCE, {
    fetchPolicy: 'no-cache',
  })
  const [updateOrganizationZendeskInstance] = useMutation(
    UPDATE_ORGANIZATION_ZENDESK_INSTANCE,
  )

  const { formatMessage } = useLocale()

  const predeterminedLists = [
    { label: 'Landalisti', value: ListTypesEnum.COUNTRIES },
    { label: 'Sveitarfélög', value: ListTypesEnum.MUNICIPALITIES },
    { label: 'Póstnúmer', value: ListTypesEnum.POSTAL_CODES },
    { label: 'Gjaldmiðlar', value: ListTypesEnum.CURRENCIES },
    { label: 'Stofnanir', value: ListTypesEnum.ORGANIZATIONS },
    { label: 'Listi frá slóð', value: ListTypesEnum.LIST_FROM_URL },
    {
      label: 'Zendesk forhlaðinn listi',
      value: ListTypesEnum.ZENDESK_FIELD_OPTIONS,
    },
    {
      label: 'Zendesk sérsniðinn hlutur',
      value: ListTypesEnum.ZENDESK_CUSTOM_OBJECT,
    },
  ]

  const selectedPredetermined =
    predeterminedLists.find(
      (o) => o.value === currentItem.fieldSettings?.listType,
    ) ?? null

  const selectCustomRadio = () => {
    if (isReadOnly) return
    dropdownMode?.onChange(false)
    controlDispatch({
      type: 'SET_LIST_TYPE',
      payload: { listType: ListTypesEnum.CUSTOM, update: updateActiveItem },
    })
  }

  const selectPredeterminedRadio = () => {
    if (isReadOnly || hasCustomListItems) return
    if (
      fieldSettings?.shouldPopulate ||
      fieldSettings?.inputFieldIds?.length ||
      fieldSettings?.isReadonly != null
    ) {
      setPendingPopulationClearId(currentItem.id)
      return
    }
    dropdownMode?.onChange(true)
  }

  const confirmPredeterminedRadio = () => {
    if (isReadOnly || hasCustomListItems) return
    controlDispatch({
      type: 'CLEAR_FIELD_POPULATION',
      payload: { update: updateActiveItem },
    })
    dropdownMode?.onChange(true)
  }

  useEffect(() => {
    setPendingPopulationClearId(undefined)
  }, [currentItem.id])

  const updateZendeskInstance = async () => {
    const data = await getZendeskInstance({
      variables: {
        input: { nationalId: form.organizationNationalId },
      },
    })
    const zendeskInstanceInfo =
      data?.data?.formSystemOrganizationZendeskInstance

    if (!zendeskInstanceInfo) {
      return
    }

    let parsed: ZendeskInstanceConfig
    try {
      parsed = JSON.parse(zendeskInstanceInfo)
    } catch {
      return
    }
    setContentfulZendeskInstance(parsed.serviceSystemInstance)

    const brandIdOptions = parseZendeskBrandIds(parsed.serviceSystemBrandID)
    const nextZendeskBrandId =
      brandIdOptions.length === 1
        ? brandIdOptions[0]
        : brandIdOptions.includes(
            form.organizationZendeskInstance?.zendeskBrandId ?? '',
          )
        ? form.organizationZendeskInstance?.zendeskBrandId ?? ''
        : ''

    try {
      await updateOrganizationZendeskInstance({
        variables: {
          input: {
            zendeskInstance: parsed.serviceSystemInstance,
            zendeskBrandId: nextZendeskBrandId,
            organizationId: form.organizationId,
            formId: form.id,
          },
        },
      })
    } catch {
      setIsUnsupportedZendeskInstance(true)
      return
    }

    setIsUnsupportedZendeskInstance(false)

    if (
      parsed.serviceSystemInstance ===
        form.organizationZendeskInstance?.zendeskInstance &&
      nextZendeskBrandId === form.organizationZendeskInstance?.zendeskBrandId
    ) {
      return
    }

    controlDispatch({
      type: 'CHANGE_ORGANIZATION_ZENDESK_INSTANCE',
      payload: {
        zendeskInstance: parsed.serviceSystemInstance,
        zendeskBrandId: nextZendeskBrandId,
      },
    })
  }

  useEffect(() => {
    const listType = currentItem.fieldSettings?.listType

    if (
      listType === ListTypesEnum.ZENDESK_FIELD_OPTIONS ||
      listType === ListTypesEnum.ZENDESK_CUSTOM_OBJECT
    ) {
      updateZendeskInstance()
    }
  }, [currentItem.fieldSettings?.listType])

  const radioName = `listTypeMode-${currentItem.id}`
  const zendeskInstance = form.organizationZendeskInstance?.zendeskInstance
  const zendeskInstanceValue = formatZendeskInstance(
    contentfulZendeskInstance ?? zendeskInstance,
  )
  const zendeskInstanceError =
    isUnsupportedZendeskInstance || !zendeskInstanceValue
      ? unsupportedZendeskInstanceMessage
      : undefined

  return (
    <Stack space={2}>
      {currentItem.fieldType === FieldTypesEnum.RADIO_BUTTONS && (
        <Box display="inlineFlex">
          <Checkbox
            name="isSingleColumn"
            label="Birta einn valkost í hverri línu"
            checked={currentItem.fieldSettings?.isSingleColumn ?? false}
            disabled={isReadOnly}
            onChange={(event) => {
              if (isReadOnly) return
              controlDispatch({
                type: 'SET_FIELD_SETTINGS',
                payload: {
                  property: 'isSingleColumn',
                  value: event.target.checked,
                  update: updateActiveItem,
                },
              })
            }}
          />
        </Box>
      )}
      {currentItem.fieldType === FieldTypesEnum.DROPDOWN_LIST && (
        <>
          <Column span="3/10">
            <RadioButton
              id={`${radioName}-custom`}
              name={radioName}
              label={formatMessage(m.customList)}
              disabled={isReadOnly}
              checked={isCustom}
              onChange={selectCustomRadio}
            />
          </Column>
          <Column span="3/10">
            <RadioButton
              id={`${radioName}-predetermined`}
              name={radioName}
              label={formatMessage(m.predeterminedLists)}
              disabled={isReadOnly || hasCustomListItems}
              tooltip={
                !isReadOnly && hasCustomListItems
                  ? 'Óvirkt þar sem reiturinn er nú þegar með sérsniðinn lista. Tæmdu listann (Listasmiður) til að virkja tilbúna fellilista.'
                  : undefined
              }
              checked={!isCustom}
              onChange={selectPredeterminedRadio}
            />
          </Column>
          <ModalBase
            baseId={`clear-field-population-${currentItem.id}`}
            isVisible={pendingPopulationClearId === currentItem.id}
            onVisibilityChange={(visible) => {
              if (!visible) setPendingPopulationClearId(undefined)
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
                  {formatMessage(m.clearDropdownPopulationConfirm)}
                </Text>
                <Box display="flex" justifyContent="spaceBetween">
                  <Button variant="ghost" onClick={closeModal}>
                    {formatMessage(m.cancel)}
                  </Button>
                  <Button
                    disabled={isReadOnly || hasCustomListItems}
                    onClick={() => {
                      confirmPredeterminedRadio()
                      closeModal()
                    }}
                  >
                    {formatMessage(m.confirm)}
                  </Button>
                </Box>
              </Box>
            )}
          </ModalBase>
        </>
      )}
      {isCustom && (
        <Button variant="ghost" onClick={() => setInListBuilder(true)}>
          {formatMessage(m.listBuilder)}
        </Button>
      )}
      {!isCustom && (
        <>
          <Row>
            <Column span="5/10">
              <Select
                placeholder={formatMessage(m.chooseListType)}
                name="predeterminedLists"
                label={formatMessage(m.predeterminedLists)}
                options={predeterminedLists}
                value={selectedPredetermined}
                isDisabled={isReadOnly}
                backgroundColor="blue"
                onChange={(option) => {
                  controlDispatch({
                    type: 'SET_LIST_TYPE',
                    payload: {
                      listType: option?.value ?? ListTypesEnum.CUSTOM,
                      update: updateActiveItem,
                    },
                  })
                }}
              />
            </Column>
            {currentItem.fieldSettings?.listType ===
              ListTypesEnum.ZENDESK_FIELD_OPTIONS && (
              <Column span="5/10">
                <Input
                  label="Zendesk ticket field ID"
                  name="zendeskTicketFieldId"
                  type="text"
                  value={
                    currentItem.fieldSettings?.zendeskTicketFieldId
                      ? String(currentItem.fieldSettings.zendeskTicketFieldId)
                      : ''
                  }
                  backgroundColor="blue"
                  readOnly={isReadOnly}
                  onChange={(e) => {
                    controlDispatch({
                      type: 'SET_ANY_FIELD_SETTING',
                      payload: {
                        property: 'zendeskTicketFieldId',
                        value: e.target.value,
                      },
                    })
                  }}
                  onFocus={(e) => setFocus(e.target.value)}
                  onBlur={(e) => e.target.value !== focus && updateActiveItem()}
                />
              </Column>
            )}
            {currentItem.fieldSettings?.listType ===
              ListTypesEnum.ZENDESK_CUSTOM_OBJECT && (
              <Column span="5/10">
                <Input
                  label="Zendesk custom object key"
                  name="zendeskCustomObjectKey"
                  type="text"
                  value={
                    currentItem.fieldSettings?.zendeskCustomObjectKey
                      ? String(currentItem.fieldSettings.zendeskCustomObjectKey)
                      : ''
                  }
                  backgroundColor="blue"
                  readOnly={isReadOnly}
                  onChange={(e) => {
                    controlDispatch({
                      type: 'SET_ANY_FIELD_SETTING',
                      payload: {
                        property: 'zendeskCustomObjectKey',
                        value: e.target.value,
                      },
                    })
                  }}
                  onFocus={(e) => setFocus(e.target.value)}
                  onBlur={(e) => e.target.value !== focus && updateActiveItem()}
                />
              </Column>
            )}
          </Row>

          {currentItem.fieldType === FieldTypesEnum.DROPDOWN_LIST &&
            currentItem.fieldSettings?.listType ===
              ListTypesEnum.LIST_FROM_URL && (
              <AlertMessage
                type="warning"
                message={formatMessage(m.listFromUrlDeprecationWarning)}
              />
            )}

          {(currentItem.fieldSettings?.listType ===
            ListTypesEnum.ZENDESK_FIELD_OPTIONS ||
            currentItem.fieldSettings?.listType ===
              ListTypesEnum.ZENDESK_CUSTOM_OBJECT) && (
            <Row>
              <Column span="5/10">
                <Input
                  label="Zendesk instance"
                  name="zendeskInstance"
                  type="text"
                  value={zendeskInstanceValue}
                  backgroundColor="blue"
                  readOnly
                  errorMessage={zendeskInstanceError}
                />
              </Column>
            </Row>
          )}
          {currentItem.fieldSettings?.listType ===
            ListTypesEnum.LIST_FROM_URL && <ListFromUrl />}
        </>
      )}
    </Stack>
  )
}
