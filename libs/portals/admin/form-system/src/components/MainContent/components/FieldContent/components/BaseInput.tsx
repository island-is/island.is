import { FormSystemField } from '@island.is/api/schema'
import { FamilyTypes, FieldTypesEnum } from '@island.is/form-system/enums'
import {
  supportsMultisetPopulation,
  supportsPopulation,
} from '@island.is/form-system/shared'
import { m } from '@island.is/form-system/ui'
import {
  AccordionItem,
  Box,
  Bullet,
  BulletList,
  Checkbox,
  GridColumn as Column,
  DatePicker,
  Input,
  Option,
  GridRow as Row,
  RadioButton,
  Select,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import format from 'date-fns/format'
import parseISO from 'date-fns/parseISO'
import { useContext } from 'react'
import { useIntl } from 'react-intl'
import { SingleValue } from 'react-select'
import { ControlContext } from '../../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../../lib/utils/interfaces'
import { FieldTextInput } from './FieldTextInput'
import { SettingsAccordion } from '../../SettingsAccordion'
import { CheckboxModeSettings } from './FieldSettings/components/CheckboxSettings'

export const BaseInput = () => {
  const {
    control,
    controlDispatch,
    setFocus,
    focus,
    fieldTypes,
    updateActiveItem,
    getTranslation,
    selectStatus,
  } = useContext(ControlContext)
  const { activeItem, form, isReadOnly } = control
  const currentItem = activeItem.data as FormSystemField
  const isChildFamilyField =
    currentItem.fieldType === FieldTypesEnum.FAMILY &&
    currentItem.fieldSettings?.familyType === FamilyTypes.CHILD
  const defaultValue = fieldTypes?.find(
    (fieldType) => fieldType?.id === currentItem.fieldType,
  )
  const defaultOption: Option<string> | undefined = defaultValue
    ? { value: defaultValue.id ?? '', label: defaultValue.name?.is ?? '' }
    : undefined
  const { formatMessage } = useIntl()
  const screen = control.form.screens?.find(
    (s) => s && s.id === currentItem.screenId,
  )
  const populationBlocksMultiset = Boolean(
    form.submissionServiceUrl !== 'zendesk' &&
      supportsPopulation(currentItem) &&
      !supportsMultisetPopulation(currentItem) &&
      currentItem.fieldSettings?.shouldPopulate &&
      !currentItem.isPartOfMultiset,
  )

  const hasAssetLookupPermission = fieldTypes?.some(
    (fieldType) =>
      fieldType?.id === FieldTypesEnum.REAL_ESTATE ||
      fieldType?.id === FieldTypesEnum.VEHICLE,
  )

  const excludedFieldTypes = [
    FieldTypesEnum.NATIONAL_ID_WITH_ADDRESS,
    FieldTypesEnum.NATIONAL_ID_ESTATE,
    FieldTypesEnum.VEHICLE,
    FieldTypesEnum.REAL_ESTATE,
    FieldTypesEnum.CHILD,
    FieldTypesEnum.SPOUSE,
    ...(!hasAssetLookupPermission ? [FieldTypesEnum.ASSETS] : []),
  ]

  const selectList =
    fieldTypes
      ?.filter((fieldType): fieldType is NonNullable<typeof fieldType> =>
        Boolean(fieldType?.id),
      )
      .filter(
        (fieldType) =>
          form.hasPayment || fieldType.id !== FieldTypesEnum.PAYMENT_QUANTITY,
      )
      .filter(
        (fieldType) =>
          fieldType.id !== FieldTypesEnum.NATIONAL_ID_WITH_ADDRESS &&
          fieldType.id !== FieldTypesEnum.PAYMENT,
      )
      .filter((fieldType) => !excludedFieldTypes.includes(fieldType.id))
      .map((fieldType) => ({
        value: fieldType.id ?? '',
        label: fieldType.name?.is ?? fieldType.id ?? '',
      }))
      .sort((a, b) =>
        a.label.localeCompare(b.label, 'is', { sensitivity: 'base' }),
      ) ?? []

  return (
    <Stack space={2}>
      <Row>
        <Column span={['10/10', '5/10']}>
          <Select
            label={formatMessage(m.type)}
            name="fieldTypeSelect"
            options={selectList}
            placeholder={formatMessage(m.chooseType)}
            backgroundColor="blue"
            isSearchable
            value={defaultOption}
            isDisabled={
              selectStatus === NavbarSelectStatus.NORMAL ||
              selectStatus === NavbarSelectStatus.SUM_FIELDS ||
              selectStatus === NavbarSelectStatus.REQUEST_FIELDS ||
              isReadOnly
            }
            onChange={(e: SingleValue<Option<string>>) => {
              controlDispatch({
                type: 'CHANGE_FIELD_TYPE',
                payload: {
                  newValue: e?.value ?? '',
                  fieldSettings:
                    fieldTypes?.find((i) => i?.id === e?.value)
                      ?.fieldSettings ?? {},
                  update: updateActiveItem,
                },
              })
            }}
          />
        </Column>
      </Row>
      <Row>
        <Column span="10/10">
          <Input
            label={formatMessage(m.name)}
            name="name"
            value={currentItem?.name?.is ?? ''}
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
            value={currentItem?.name?.en ?? ''}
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
              if (!currentItem?.name?.en && currentItem?.name?.is !== '') {
                const translation = await getTranslation(
                  currentItem?.name?.is ?? '',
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
      {currentItem.fieldType !== FieldTypesEnum.APPLICANT && (
        <FieldTextInput
          key={`${currentItem.id}-informationText`}
          property="informationText"
          label={formatMessage(m.informationText)}
          englishLabel={formatMessage(m.informationTextEnglish)}
          withToggle={currentItem.fieldType !== FieldTypesEnum.MESSAGE}
        />
      )}
      {currentItem.fieldType === FieldTypesEnum.CHECKBOX &&
        !currentItem.fieldSettings?.shouldPopulate && <CheckboxModeSettings />}
      {!currentItem.fieldSettings?.isCheckboxGroup &&
        !currentItem.fieldSettings?.shouldPopulate && (
          <FieldTextInput
            key={`${currentItem.id}-tooltip`}
            property="tooltip"
            label={formatMessage(m.tooltip)}
            englishLabel={formatMessage(m.tooltipEnglish)}
            withToggle
          />
        )}
      {currentItem.fieldType === FieldTypesEnum.CHECKBOX &&
        !currentItem.fieldSettings?.isCheckboxGroup &&
        !currentItem.fieldSettings?.shouldPopulate && (
          <FieldTextInput
            key={`${currentItem.id}-subLabel`}
            property="subLabel"
            label={formatMessage(m.subLabel)}
            englishLabel={formatMessage(m.subLabelEnglish)}
            withToggle
          />
        )}
      {/* Required checkbox */}
      {screen?.isMulti &&
        currentItem.fieldType !== FieldTypesEnum.FILE &&
        currentItem.fieldType !== FieldTypesEnum.PAYMENT_QUANTITY &&
        !(
          currentItem.fieldType === FieldTypesEnum.FAMILY &&
          currentItem.fieldSettings?.familyType === FamilyTypes.CHILD
        ) && (
          <Row>
            <Column span="5/10">
              <Checkbox
                label={formatMessage(m.isPartOfMulti)}
                checked={currentItem.isPartOfMultiset ?? false}
                disabled={
                  isReadOnly ||
                  populationBlocksMultiset ||
                  Boolean(currentItem.fieldSettings?.isCheckboxGroup)
                }
                onChange={() =>
                  controlDispatch({
                    type: 'CHANGE_IS_PART_OF_MULTI',
                    payload: {
                      update: updateActiveItem,
                    },
                  })
                }
              />
              {populationBlocksMultiset && (
                <Text variant="small" marginTop={1}>
                  Ekki er hægt að nota Populate fyrir reiti í fjölmengi. Slökktu
                  á Populate til að virkja þennan valkost.
                </Text>
              )}
              {currentItem.fieldSettings?.isCheckboxGroup && (
                <Text variant="small" marginTop={1}>
                  Listi af hakboxum er ekki hluti af fjölmengi.
                </Text>
              )}
            </Column>
          </Row>
        )}
      {currentItem.fieldType === FieldTypesEnum.BANK_ACCOUNT && (
        <Row>
          <Column span="10/10">
            <Checkbox
              large
              label="Sækja bankareikning af Mínum síðum"
              subLabel="ATH. Bankareikningsnúmer getur aðeins verið sótt af Mínum síðum
              innskráðs einstaklings."
              checked={
                currentItem.fieldSettings?.fetchBankAccountFromMyPages ?? true
              }
              disabled={isReadOnly}
              onChange={(e) =>
                controlDispatch({
                  type: 'SET_FIELD_SETTINGS',
                  payload: {
                    property: 'fetchBankAccountFromMyPages',
                    value: e.target.checked,
                    update: updateActiveItem,
                  },
                })
              }
            />
          </Column>
        </Row>
      )}
      {currentItem.fieldType !== FieldTypesEnum.ISK_SUMBOX &&
        !(
          currentItem.fieldType === FieldTypesEnum.FAMILY &&
          !currentItem.isRequired &&
          (currentItem.fieldSettings?.familyType ===
            FamilyTypes.APPLICANT_INFO ||
            currentItem.fieldSettings?.familyType === FamilyTypes.SPOUSE)
        ) && (
          <Row>
            <Column span={isChildFamilyField ? '10/10' : '5/10'}>
              <Checkbox
                label={
                  isChildFamilyField
                    ? 'Krafist (Merkir að a.m.k. eitt barn þarf að vera valið)'
                    : formatMessage(m.required)
                }
                checked={currentItem.isRequired ?? false}
                disabled={isReadOnly}
                onChange={() =>
                  controlDispatch({
                    type: 'CHANGE_IS_REQUIRED',
                    payload: {
                      update: updateActiveItem,
                    },
                  })
                }
              />
            </Column>
          </Row>
        )}
      {currentItem.fieldType === FieldTypesEnum.CHECKBOX &&
        currentItem.isRequired &&
        (currentItem.fieldSettings?.isCheckboxGroup ||
          currentItem.fieldSettings?.shouldPopulate) && (
          <Row>
            <Column span="10/10">
              <Box paddingLeft={3}>
                <Stack space={2}>
                  <RadioButton
                    id={`checkbox-required-${currentItem.id}-any`}
                    name={`checkbox-required-${currentItem.id}`}
                    label={formatMessage(m.checkboxRequireAtLeastOne)}
                    checked={!currentItem.fieldSettings?.requireAllCheckboxes}
                    disabled={isReadOnly}
                    onChange={() =>
                      controlDispatch({
                        type: 'SET_FIELD_SETTINGS',
                        payload: {
                          property: 'requireAllCheckboxes',
                          value: false,
                          update: updateActiveItem,
                        },
                      })
                    }
                  />
                  <RadioButton
                    id={`checkbox-required-${currentItem.id}-all`}
                    name={`checkbox-required-${currentItem.id}`}
                    label={formatMessage(m.checkboxRequireAll)}
                    checked={
                      currentItem.fieldSettings?.requireAllCheckboxes ?? false
                    }
                    disabled={isReadOnly}
                    onChange={() =>
                      controlDispatch({
                        type: 'SET_FIELD_SETTINGS',
                        payload: {
                          property: 'requireAllCheckboxes',
                          value: true,
                          update: updateActiveItem,
                        },
                      })
                    }
                  />
                </Stack>
              </Box>
            </Column>
          </Row>
        )}
      {currentItem.fieldType === FieldTypesEnum.CHECKBOX && (
        <Row>
          <Column span="5/10">
            <Checkbox
              checked={currentItem.fieldSettings?.isLarge ?? false}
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
          </Column>
        </Row>
      )}
      {currentItem.fieldType === FieldTypesEnum.DATE_PICKER && (
        <Stack space={2}>
          <SettingsAccordion singleExpand>
            <AccordionItem
              key={currentItem.id}
              id={`date-settings-${currentItem.id}`}
              label="Ítarlegar stillingar"
            >
              <Row>
                <Column span="10/10">
                  <Stack space={2}>
                    <Text>
                      Eftirfarandi stillingar eru valfrjálsar og hægt er að nota
                      þær saman eða í sitthvoru lagi.
                    </Text>
                    <BulletList color="dark400" space={0}>
                      <Bullet>
                        <strong>Fastar dagsetningar:</strong> Veldu fyrstu
                        og/eða síðustu leyfilegu dagsetningu.
                      </Bullet>
                      <Bullet>
                        <strong>Fjöldi daga:</strong> Tilgreindu fjölda daga sem
                        bætist við dagsetninguna þegar umsækjandi fyllir út
                        umsóknina.
                        <BulletList color="dark400" space={0}>
                          <Bullet>
                            <code>0</code> merkir daginn í dag.
                          </Bullet>
                          <Bullet>
                            <code>7</code> merkir eftir sjö daga.
                          </Bullet>
                          <Bullet>
                            <code>-7</code> merkir fyrir sjö dögum.
                          </Bullet>
                        </BulletList>
                      </Bullet>
                      <Bullet>
                        <strong>Samspil stillinga:</strong> Ef bæði föst
                        dagsetning og dagafjöldi eru tilgreind gilda
                        eftirfarandi takmarkanir:
                        <BulletList color="dark400" space={0}>
                          <Bullet>
                            Fyrsta leyfilega dagsetning getur aldrei verið fyrr
                            en föst upphafsdagsetning.
                          </Bullet>
                          <Bullet>
                            Síðasta leyfilega dagsetning getur aldrei verið
                            síðar en föst lokadagsetning.
                          </Bullet>
                        </BulletList>
                      </Bullet>
                    </BulletList>
                  </Stack>
                </Column>
              </Row>
            </AccordionItem>
          </SettingsAccordion>
          <Row>
            {(['minDate', 'maxDate'] as const).map((property) => (
              <Column key={property} span={['10/10', '5/10']}>
                <DatePicker
                  name={property}
                  label={
                    property === 'minDate'
                      ? 'Fyrsta leyfilega dagsetning'
                      : 'Síðasta leyfilega dagsetning'
                  }
                  placeholderText={formatMessage(m.chooseDate)}
                  locale="is"
                  backgroundColor="blue"
                  disabled={isReadOnly}
                  selected={
                    currentItem.fieldSettings?.[property]
                      ? parseISO(currentItem.fieldSettings[property])
                      : null
                  }
                  handleChange={(date) =>
                    controlDispatch({
                      type: 'SET_ANY_FIELD_SETTING',
                      payload: {
                        property,
                        value: date ? format(date, 'yyyy-MM-dd') : null,
                        update: updateActiveItem,
                      },
                    })
                  }
                  handleClear={() =>
                    controlDispatch({
                      type: 'SET_ANY_FIELD_SETTING',
                      payload: {
                        property,
                        value: null,
                        update: updateActiveItem,
                      },
                    })
                  }
                  isClearable
                />
              </Column>
            ))}
          </Row>
          <Row>
            {(['minDateDaysFromToday', 'maxDateDaysFromToday'] as const).map(
              (property) => (
                <Column key={property} span={['10/10', '5/10']}>
                  <Input
                    name={property}
                    label={
                      property === 'minDateDaysFromToday'
                        ? 'Fyrsta leyfilega dagsetning: dagar frá deginum í dag'
                        : 'Síðasta leyfilega dagsetning: dagar frá deginum í dag'
                    }
                    type="number"
                    step="1"
                    backgroundColor="blue"
                    readOnly={isReadOnly}
                    value={currentItem.fieldSettings?.[property] ?? ''}
                    onChange={(e) =>
                      controlDispatch({
                        type: 'SET_ANY_FIELD_SETTING',
                        payload: {
                          property,
                          value:
                            e.target.value === ''
                              ? null
                              : Number(e.target.value),
                        },
                      })
                    }
                    onFocus={(e) => setFocus(e.target.value)}
                    onBlur={(e) =>
                      e.target.value !== focus && updateActiveItem()
                    }
                  />
                </Column>
              ),
            )}
          </Row>
        </Stack>
      )}
    </Stack>
  )
}
