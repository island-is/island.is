import type {
  FormSystemField,
  FormSystemForm,
  FormSystemValue,
} from '@island.is/api/schema'
import {
  FieldTypesEnum,
  getEarlierScreens,
  usesTransientPopulationOptions,
} from '@island.is/form-system/shared'
import { getPreviewPopulationOptions } from '@island.is/form-system/ui'
import {
  Accordion,
  AccordionItem,
  Blockquote,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useState } from 'react'
import { supportsFieldTooltip } from './FieldTextInput'

const samplePerson = { nationalId: '0101302399', name: 'Dæmi Dæmason' }

const sampleAnswer = (field: FormSystemField): FormSystemValue => {
  if (field.fieldType === FieldTypesEnum.FILE) {
    return { s3Key: ['example/document.pdf'] }
  }
  const option = getPreviewPopulationOptions({
    ...field,
    fieldSettings: { ...field.fieldSettings, shouldPopulate: true },
  })?.[0]
  if (option?.json) return option.json
  switch (field.fieldType) {
    case FieldTypesEnum.DATE_PICKER:
      return { date: '2026-01-15' }
    case FieldTypesEnum.TIME_INPUT:
      return { time: '12:30' }
    case FieldTypesEnum.BANK_ACCOUNT:
      return { bankAccount: '0000-00-000000' }
    case FieldTypesEnum.ISK_SUMBOX:
      return { iskNumber: '125.000' }
    case FieldTypesEnum.PAYMENT_QUANTITY:
      return { number: 2 }
    case FieldTypesEnum.PAYMENT:
      return { paymentCode: 'example-payment' }
    case FieldTypesEnum.PROPERTY_NUMBER:
    case FieldTypesEnum.REAL_ESTATE:
      return { propertyNumber: '1234567', address: 'Dæmigata 1' }
    case FieldTypesEnum.VEHICLE:
      return { registrationNumber: 'AB123', model: 'Toyota Corolla' }
    case FieldTypesEnum.HOMESTAY_NUMBER:
      return { homestayNumber: 'HG-000000' }
    case FieldTypesEnum.HOMESTAY_OVERVIEW:
      return { year: 2026, isNullReport: true, months: [] }
    case FieldTypesEnum.CANDIDATE:
      return { ...samplePerson, jobTitle: 'Sýnistarfsheiti' }
    case FieldTypesEnum.APPLICANT:
    case FieldTypesEnum.APPLICANT_INFO:
      return {
        ...samplePerson,
        email: 'demo@example.com',
        phoneNumber: '+3545812345',
      }
    case FieldTypesEnum.PAYER:
    case FieldTypesEnum.NATIONAL_ID_ALL:
    case FieldTypesEnum.NATIONAL_ID_WITH_ADDRESS:
    case FieldTypesEnum.NATIONAL_ID_ESTATE:
    case FieldTypesEnum.FAMILY:
    case FieldTypesEnum.CHILD:
    case FieldTypesEnum.SPOUSE:
      return samplePerson
    default:
      return {}
  }
}

export const getPopulationExamples = (
  field: FormSystemField,
  form: FormSystemForm,
) => {
  const earlierScreens = getEarlierScreens(
    field.screenId ?? '',
    (form.screens ?? []).filter((screen) => screen != null),
    (form.sections ?? []).filter((section) => section != null),
  )
  const inputIds = new Set(field.fieldSettings?.inputFieldIds ?? [])
  const fields = earlierScreens.flatMap((screen) =>
    (form.fields ?? []).flatMap((input) => {
      if (!input || input.screenId !== screen.id || !inputIds.has(input.id))
        return []
      const settings = input.fieldSettings
      const fieldSettings =
        input.fieldType === FieldTypesEnum.NUMBERBOX
          ? { isDecimal: settings?.isDecimal ?? false }
          : input.fieldType === FieldTypesEnum.APPLICANT &&
            settings?.applicantType
          ? { applicantType: settings.applicantType }
          : input.fieldType === FieldTypesEnum.ASSETS && settings?.assetType
          ? { assetType: settings.assetType }
          : input.fieldType === FieldTypesEnum.FAMILY && settings?.familyType
          ? { familyType: settings.familyType }
          : undefined
      return [
        {
          identifier: input.identifier ?? '',
          screenIdentifier: screen.identifier ?? '',
          screenTitle: screen.name,
          fieldTitle: input.name,
          fieldType: input.fieldType,
          ...(fieldSettings && { fieldSettings }),
          values: [{ order: 0, json: sampleAnswer(input) }],
        },
      ]
    }),
  )
  const options = getPreviewPopulationOptions({
    ...field,
    fieldSettings: { ...field.fieldSettings, shouldPopulate: true },
  })
  return {
    request: {
      notification: {
        command: 'POPULATE',
        applicationId: '00000000-0000-4000-8000-000000000001',
        nationalId: samplePerson.nationalId,
        actorNationalId: samplePerson.nationalId,
        organizationNationalId: form.organizationNationalId ?? '',
        slug: form.slug ?? '',
        isTest: true,
        fieldIdentifier: field.identifier ?? '',
        ...(fields.length > 0 && { fields }),
      },
    },
    response: {
      population: {
        items: (options ?? []).map((option, index) => ({
          value: option.json ?? {},
          ...(option.isSelected != null && { isSelected: option.isSelected }),
          ...(field.fieldType !== FieldTypesEnum.DROPDOWN_LIST && {
            displayMetadata: {
              ...option.displayMetadata,
              tooltip: undefined,
              subLabel: undefined,
              ...((field.fieldType === FieldTypesEnum.RADIO_BUTTONS ||
                field.fieldType === FieldTypesEnum.CHECKBOX) && {
                label: undefined,
              }),
              ...(index === 0 && {
                ...(field.fieldType !== FieldTypesEnum.RADIO_BUTTONS &&
                  field.fieldType !== FieldTypesEnum.CHECKBOX && {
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
  const simpleResponse = {
    population: {
      items: response.population.items.map(({ value }) => ({ value })),
    },
  }
  return (
    <Accordion>
      <AccordionItem
        id={`population-examples-${field.id}`}
        label="Dæmi um beiðni og svar"
        expanded={expanded}
        onToggle={setExpanded}
      >
        {expanded && (
          <Stack space={2}>
            <Text variant="small">
              Þetta eru sýnidæmi, ekki raunveruleg gögn. Tengdir reitir nota
              tilbúin svör. Í raunverulegri beiðni eru aðeins send svör úr
              sýnilegum reitum á fyrri skjám. Auðkenni umsóknar og einstaklinga
              og isTest ráðast af umsókninni.
            </Text>
            <Stack space={1}>
              <Text variant="small">Request body:</Text>
              <Text variant="small">
                Beiðnin er send þegar skjárinn opnast. fieldIdentifier auðkennir
                reitinn sem á að sækja gögn fyrir. fields inniheldur svör úr
                reitunum sem valdir eru með Tengja, ef einhverjir eru valdir.
              </Text>
              <Blockquote>
                <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                  <code>{JSON.stringify(request, null, 2)}</code>
                </Text>
              </Blockquote>
            </Stack>
            <Stack space={1}>
              <Text variant="small">Response body: Einfalt svar</Text>
              <Text variant="small">
                {usesTransientPopulationOptions(field)
                  ? 'Atriði í svarinu verða valkostir. Aðeins valið svar er vistað. Þetta dæmi sýnir valkostina án sjálfgefins vals eða viðbótarupplýsinga.'
                  : 'Hvert atriði í svarinu fyllir gildi í þessum reit. Mörg atriði geta birt mörg inntök eða efnisblokkir af sömu tegund, ekki nýjar reitaskilgreiningar. Þetta dæmi sýnir aðeins gildin.'}{' '}
                Tómur items listi er einnig gilt svar.
              </Text>
              <Blockquote>
                <Text variant="small" whiteSpace="preWrap" lineHeight="sm">
                  <code>{JSON.stringify(simpleResponse, null, 2)}</code>
                </Text>
              </Blockquote>
            </Stack>
            <Stack space={1}>
              <Text variant="small">Response body: Ítarlegra svar</Text>
              <Text variant="small">
                {field.fieldType === FieldTypesEnum.DROPDOWN_LIST
                  ? 'Heiti valkosta eru í value.label. isSelected getur merkt sjálfgefið val. Vistað val hefur forgang yfir sjálfgefið val.'
                  : field.fieldType === FieldTypesEnum.RADIO_BUTTONS
                  ? 'Heiti valkosta eru í value.label. displayMetadata.tooltip bætir við upplýsingabólu. Einn valkostur má hafa isSelected: true sem sjálfgefið val. Vistað val hefur forgang.'
                  : field.fieldType === FieldTypesEnum.CHECKBOX
                  ? 'Heiti valkosta eru í value.label. displayMetadata bætir við undirtexta (subLabel) og hjálpartexta (tooltip) á íslensku og ensku.'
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
          </Stack>
        )}
      </AccordionItem>
    </Accordion>
  )
}
