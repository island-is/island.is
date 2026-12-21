import type { FormSystemField, FormSystemForm } from '@island.is/api/schema'
import {
  FieldTypesEnum,
  isRealEstateField,
  isVehicleField,
  usesTransientPopulationOptions,
} from '@island.is/form-system/shared'
import { getPreviewPopulationOptions } from '@island.is/form-system/ui'
import {
  AccordionItem,
  Blockquote,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useState } from 'react'
import {
  getExampleConnectedFields,
  getExampleNotification,
} from '../../requestExamples'
import { supportsFieldTooltip } from './FieldTextInput'
import { SettingsAccordion } from '../../SettingsAccordion'

export const getPopulationExamples = (
  field: FormSystemField,
  form: FormSystemForm,
) => {
  const fields = getExampleConnectedFields(
    field.screenId ?? '',
    field.fieldSettings?.inputFieldIds ?? [],
    form,
  )
  const options = getPreviewPopulationOptions({
    ...field,
    fieldSettings: { ...field.fieldSettings, shouldPopulate: true },
  })
  return {
    request: {
      notification: {
        command: 'POPULATE',
        ...getExampleNotification(form),
        fieldIdentifier: field.identifier ?? '',
        ...(fields.length > 0 && { fields }),
      },
    },
    response: {
      population: {
        items: (options ?? []).map((option, index) => ({
          value: option.json ?? {},
          ...(option.isSelected != null && { isSelected: option.isSelected }),
          ...(field.fieldType !== FieldTypesEnum.DROPDOWN_LIST &&
            !isRealEstateField(field) &&
            !isVehicleField(field) && {
              displayMetadata: {
                ...option.displayMetadata,
                tooltip: undefined,
                subLabel: undefined,
                ...((field.fieldType === FieldTypesEnum.RADIO_BUTTONS ||
                  field.fieldType === FieldTypesEnum.NATIONAL_ID) && {
                  label: undefined,
                }),
                ...(index === 0 && {
                  ...(field.fieldType !== FieldTypesEnum.RADIO_BUTTONS &&
                    field.fieldType !== FieldTypesEnum.NATIONAL_ID && {
                      label: { is: 'Sýniheiti', en: 'Example label' },
                    }),
                  ...(field.fieldType === FieldTypesEnum.CHECKBOX && {
                    subLabel: { is: 'Sýniundirtexti', en: 'Example sublabel' },
                  }),
                  ...((supportsFieldTooltip(field.fieldType) ||
                    field.fieldType === FieldTypesEnum.RADIO_BUTTONS) && {
                    tooltip: {
                      is: 'Nánari upplýsingar um valkostinn.',
                      en: 'More information about this item.',
                    },
                  }),
                }),
              },
            }),
        })),
      },
    },
  }
}

export const PopulationExamples = ({
  field,
  form,
}: {
  field: FormSystemField
  form: FormSystemForm
}) => {
  const [expanded, setExpanded] = useState(false)
  const { request, response } = getPopulationExamples(field, form)
  const showSimpleResponse =
    field.fieldType !== FieldTypesEnum.CHECKBOX &&
    field.fieldType !== FieldTypesEnum.FILE
  const showDetailedResponse =
    !isRealEstateField(field) && !isVehicleField(field)
  const simpleResponse = {
    population: {
      items: response.population.items.map(({ value }) => ({ value })),
    },
  }
  return (
    <SettingsAccordion nested singleExpand>
      <AccordionItem
        id={`population-examples-${field.id}`}
        label="Dæmi um beiðni og svar"
        expanded={expanded}
        onToggle={setExpanded}
      >
        {expanded && (
          <Stack space={2}>
            <Stack space={1}>
              <Text variant="small">Request body:</Text>
              <Text variant="small">
                Beiðnin er send þegar skjárinn opnast. fieldIdentifier auðkennir
                reitinn sem á að sækja gögn fyrir. fields inniheldur svör úr
                reitunum sem valdir eru með "Velja reiti af fyrri skjám til að
                senda svör með beiðni", ef einhverjir eru valdir.
              </Text>
              <Blockquote>
                <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                  <code>{JSON.stringify(request, null, 2)}</code>
                </Text>
              </Blockquote>
            </Stack>
            {showSimpleResponse && (
              <Stack space={1}>
                <Text variant="small">
                  {showDetailedResponse
                    ? 'Response body: Einfalt svar'
                    : 'Response body'}
                </Text>
                <Text variant="small">
                  {usesTransientPopulationOptions(field)
                    ? 'Atriði í svarinu verða valkostir. Aðeins valið svar er vistað. Þetta dæmi sýnir valkostina án sjálfgefins vals eða viðbótarupplýsinga.'
                    : 'Hvert atriði í svarinu fyllir gildi í þessum reit. Mörg atriði geta birt mörg inntök eða efnisblokkir af sömu tegund.'}{' '}
                  Tómur items listi er einnig gilt svar.
                  {isRealEstateField(field) &&
                    ' Heiti fasteigna eru mynduð úr value.propertyNumber og value.address. Svarið þarf ekki displayMetadata fyrir fasteignir.'}
                  {isVehicleField(field) &&
                    ' Svarið þarf ekki displayMetadata fyrir ökutæki.'}
                </Text>
                <Blockquote>
                  <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                    <code>{JSON.stringify(simpleResponse, null, 2)}</code>
                  </Text>
                </Blockquote>
              </Stack>
            )}
            {showDetailedResponse && (
              <Stack space={1}>
                <Text variant="small">
                  {showSimpleResponse
                    ? 'Response body: Ítarlegra svar'
                    : 'Response body'}
                </Text>
                <Text variant="small">
                  {field.fieldType === FieldTypesEnum.DROPDOWN_LIST
                    ? 'Heiti valkosta eru í value.label. isSelected getur merkt sjálfgefið val. Vistað val hefur forgang yfir sjálfgefið val.'
                    : field.fieldType === FieldTypesEnum.RADIO_BUTTONS
                    ? 'Heiti valkosta eru í value.label. displayMetadata.tooltip bætir við upplýsingabólu. Einn valkostur má hafa isSelected: true sem sjálfgefið val. Vistað val hefur forgang.'
                    : field.fieldType === FieldTypesEnum.CHECKBOX
                    ? 'displayMetadata inniheldur heiti hakboxs (label), undirtexta (subLabel) og hjálpartexta (tooltip) á íslensku og ensku. Ef isRequired er true þarf að velja hakboxið.'
                    : field.fieldType === FieldTypesEnum.FILE
                    ? 'displayMetadata.label inniheldur heiti upphleðslureits á íslensku og ensku. value.value auðkennir upphleðslureitinn; þjónustan má ekki senda s3Key.'
                    : field.fieldType === FieldTypesEnum.NATIONAL_ID
                    ? 'displayMetadata bætir við hjálpartexta (tooltip) á íslensku og ensku.'
                    : supportsFieldTooltip(field.fieldType)
                    ? 'displayMetadata bætir við heiti (label) og hjálpartexta (tooltip) á íslensku og ensku.'
                    : 'displayMetadata bætir við heiti (label) á íslensku og ensku.'}{' '}
                  Viðbótarupplýsingarnar eru valfrjálsar.
                </Text>
                <Blockquote>
                  <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                    <code>{JSON.stringify(response, null, 2)}</code>
                  </Text>
                </Blockquote>
              </Stack>
            )}
          </Stack>
        )}
      </AccordionItem>
    </SettingsAccordion>
  )
}
