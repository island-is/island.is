import {
  AssetTypes,
  FamilyTypes,
  FieldTypesEnum,
  formatFormNumber,
  formatMessageLinkUrl,
  getApplicationValueDisplayMetadata,
  parseInformationText,
  SectionTypes,
  RegistrationParticipantStatus,
} from '@island.is/form-system/shared'
import { logger } from '@island.is/logging'
import type { Locale } from '@island.is/shared/types'
import { format as formatNationalId } from 'kennitala'
import { parsePhoneNumberFromString } from 'libphonenumber-js'
import sanitizeHtml from 'sanitize-html'
import { ValueTypeFactory } from '../app/dataTypes/valueTypes/valueType.factory'
import { getLanguageTypeForValueTypeAttribute } from '../app/dataTypes/valueTypes/valueType.helper'
import { ApplicationDto } from '../app/modules/applications/models/dto/application.dto'
import { FieldDto } from '../app/modules/fields/models/dto/field.dto'
import { ScreenDto } from '../app/modules/screens/models/dto/screen.dto'
import {
  getApplicationFieldGroups,
  getApplicationFieldItems,
} from './applicationFieldGroups'
export const colors = {
  ink: '#00003C',
  muted: '#33335A',
  accent: '#0061FF',
  title: '#374151',
  sectionHeader: '#DCE7F4',
  accentSoft: '#CCDFFF',
  accentMinimal: '#F2F7FF',
  surface: '#FFFFFF',
  border: '#CCDFFF',
}

const registrationStatusLabels = {
  [RegistrationParticipantStatus.RESERVED]: { is: 'Frátekið', en: 'Reserved' },
  [RegistrationParticipantStatus.REGISTERED]: { is: 'Skráð', en: 'Registered' },
  [RegistrationParticipantStatus.WAITING_LIST]: {
    is: 'Á biðlista',
    en: 'On waiting list',
  },
  [RegistrationParticipantStatus.CANCELLED]: {
    is: 'Hætt við',
    en: 'Cancelled',
  },
}

export const translations = {
  application: { is: 'Umsókn', en: 'Application' },
  applicationNumber: { is: 'Númer', en: 'number' },
  received: { is: 'Móttekin', en: 'Received' },
  page: { is: 'Bls.', en: 'Page' },
  selected: { is: 'Hakað við', en: 'checked' },
  notSelected: { is: 'Ekki hakað við', en: 'Not checked' },
  noAnswer: { is: 'Ekkert svar skráð', en: 'No answer provided' },
  premises: { is: 'Gagnaöflun', en: 'Data collection' },
  premisesIntroduction: {
    is: 'Eftirfarandi upplýsingar verða sóttar rafrænt.',
    en: 'The following information will be retrieved electronically.',
  },
  nationalRegistryInformation: {
    is: 'Upplýsingar frá Þjóðskrá',
    en: 'Information from Registers Iceland',
  },
  nationalRegistryDescription: {
    is: 'Upplýsingar um nafn, kennitölu og lögheimili',
    en: 'Information about name, national ID and legal domicile',
  },
  islandIsInformation: {
    is: 'Upplýsingar frá Ísland.is',
    en: 'Information from Ísland.is',
  },
  islandIsDescription: {
    is: 'Upplýsingar um símanúmer og netfang.',
    en: 'Information about phone number and email address.',
  },
  premisesAgreement: {
    is: 'Ég skil að ofangreindra upplýsinga verði aflað',
    en: 'I understand that the above-mentioned information will be collected',
  },
  checked: { is: 'Hakað við', en: 'Checked' },
}

export const textFor = (
  value: { is?: string; en?: string } | undefined,
  locale: Locale,
) => (locale === 'en' ? value?.en || value?.is : value?.is || value?.en) ?? ''

export const informationTextFor = (
  value: { is?: string; en?: string } | undefined,
  locale: Locale,
) =>
  sanitizeHtml(value?.[locale] ?? '', {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const formatDate = (
  value: Date | string | null | undefined,
  locale: Locale,
) => {
  if (!value) return ''

  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString(locale === 'en' ? 'en-GB' : 'is-IS')
}

const formatValue = (
  value: unknown,
  fieldType: string,
  locale: Locale,
  key?: string,
): string => {
  if (
    key === 'phoneNumber' &&
    typeof value === 'string' &&
    value.startsWith('+')
  ) {
    const phone = parsePhoneNumberFromString(value)
    if (phone) {
      const prefix = `+${phone.countryCallingCode}`
      const rest = value.slice(prefix.length)
      if (value.startsWith(prefix) && /^\d/.test(rest))
        return `${prefix} ${rest}`
    }
  }

  if (
    key === 'nationalId' &&
    typeof value === 'string' &&
    /^\d{10}$/.test(value)
  ) {
    return formatNationalId(value)
  }

  if (
    fieldType === FieldTypesEnum.REGISTRATION &&
    key === 'status' &&
    typeof value === 'string'
  ) {
    const label =
      registrationStatusLabels[value as keyof typeof registrationStatusLabels]
    return label ? textFor(label, locale) : value
  }

  if (fieldType === FieldTypesEnum.CHECKBOX) {
    return value === true
      ? textFor(translations.selected, locale)
      : textFor(translations.notSelected, locale)
  }

  if (fieldType === FieldTypesEnum.BANK_ACCOUNT && value === '--') return ''

  if (fieldType === FieldTypesEnum.NUMBERBOX && typeof value === 'number') {
    return formatFormNumber(value, locale, { useGrouping: false })
  }

  if (
    fieldType === FieldTypesEnum.DROPDOWN_LIST ||
    fieldType === FieldTypesEnum.RADIO_BUTTONS ||
    fieldType === FieldTypesEnum.ASSETS
  ) {
    if (typeof value === 'object' && value !== null && 'is' in value) {
      return textFor(value as { is?: string; en?: string }, locale)
    }
  }

  if (fieldType === FieldTypesEnum.DATE_PICKER && typeof value === 'string') {
    const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
    if (isoDate) return `${isoDate[3]}.${isoDate[2]}.${isoDate[1]}`
  }

  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const fileNames = (value: unknown): string[] => {
  if (typeof value !== 'object' || value === null || !('s3Key' in value)) {
    return []
  }

  const keys = Array.isArray(value.s3Key) ? value.s3Key : [value.s3Key]
  return keys
    .filter((key): key is string => typeof key === 'string' && key.length > 0)
    .map((key) => {
      const storedName = key.split('/').pop() ?? key
      const separator = storedName.indexOf('_')
      return separator >= 0 ? storedName.slice(separator + 1) : storedName
    })
}

export type ValueLine = { prefix: string; text: string }

export const fieldLines = (
  field: FieldDto,
  locale: Locale,
  allowedKeys?: string[],
): ValueLine[] => {
  const values = field.values ?? []
  const vehicleKeys =
    field.fieldType === FieldTypesEnum.ASSETS &&
    field.fieldSettings?.assetType === AssetTypes.VEHICLE
      ? ValueTypeFactory.getKeys(FieldTypesEnum.VEHICLE)
      : undefined
  const isChild =
    field.fieldType === FieldTypesEnum.CHILD ||
    (field.fieldType === FieldTypesEnum.FAMILY &&
      field.fieldSettings?.familyType === FamilyTypes.CHILD)

  const valueLines = values.map((value, index): ValueLine[] => {
    const prefix = !isChild && values.length > 1 ? `${index + 1}. ` : ''
    const json = value?.json
    if (field.fieldType === FieldTypesEnum.FILE) {
      return fileNames(json).map((fileName, lineIndex) => ({
        prefix: lineIndex === 0 ? prefix : '',
        text: fileName,
      }))
    }

    if (typeof json !== 'object' || json === null) {
      const formatted = formatValue(json, field.fieldType, locale)
      return formatted ? [{ prefix, text: formatted }] : []
    }

    const attributes = vehicleKeys
      ? vehicleKeys.map((key) => [key, json[key]] as const)
      : Object.entries(json)
    const entries = attributes.filter(([key]) => {
      if (allowedKeys && !allowedKeys.includes(key)) return false
      if (field.fieldType === FieldTypesEnum.CHECKBOX) {
        return key === 'checkboxValue'
      }
      if (
        [
          'delegationType',
          'isLoggedInUser',
          'applicantType',
          'participantId',
        ].includes(key)
      ) {
        return false
      }

      if (
        field.fieldType === FieldTypesEnum.APPLICANT &&
        (key === 'municipality' ||
          ((key === 'address' || key === 'postalCode') &&
            field.fieldSettings?.isAddressRequired !== true))
      ) {
        return false
      }

      return !(
        (field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
          field.fieldType === FieldTypesEnum.RADIO_BUTTONS) &&
        key === 'value'
      )
    })
    const isMultiAttribute = entries.length > 1

    return entries.flatMap(([key, entry], entryIndex) => {
      const formatted =
        field.fieldType === FieldTypesEnum.DATE_PICKER && key === 'date'
          ? formatDate(entry as Date | string | null | undefined, locale)
          : formatValue(entry, field.fieldType, locale, key)
      if (!formatted) return []

      const itemPrefix = entryIndex === 0 ? prefix : ''
      const property = isMultiAttribute
        ? `${textFor(getLanguageTypeForValueTypeAttribute(key), locale)}: `
        : ''
      return [{ prefix: itemPrefix + property, text: formatted }]
    })
  })

  const lines = valueLines
    .filter((lines) => lines.length > 0)
    .flatMap((lines, index) =>
      isChild && index > 0 ? [{ prefix: '', text: '' }, ...lines] : lines,
    )
  if (field.fieldType === FieldTypesEnum.CHECKBOX && !lines.length) {
    return [{ prefix: '', text: textFor(translations.notSelected, locale) }]
  }
  return lines
}

export const applicationHeader = (
  application: ApplicationDto,
  locale: Locale,
) => {
  const title =
    textFor(application.formName, locale) ||
    textFor(translations.application, locale)
  return {
    title,
    organizationName: textFor(application.organizationName, locale),
    receivedAt: application.submittedAt
      ? new Date(application.submittedAt).toLocaleString(
          locale === 'en' ? 'en-GB' : 'is-IS',
        )
      : undefined,
  }
}

export const applicationPremises = (
  application: ApplicationDto,
  locale: Locale,
) => {
  const premises = application.sections?.find(
    (section) => section.sectionType === SectionTypes.PREMISES,
  )
  if (!application.sectionInfo || premises?.isHidden) return
  return {
    agreement: textFor(
      premises?.isCompleted ? translations.checked : translations.notSelected,
      locale,
    ),
    name:
      textFor(premises?.name, locale) || textFor(translations.premises, locale),
    values: [
      {
        title: translations.nationalRegistryInformation,
        description: translations.nationalRegistryDescription,
      },
      {
        title: translations.islandIsInformation,
        description: translations.islandIsDescription,
      },
      ...(application.sectionInfo.additionalPremises ?? []),
    ],
  }
}

export const applicationSections = (application: ApplicationDto) =>
  application.sections?.filter(
    (section) =>
      !section.isHidden &&
      section.sectionType !== SectionTypes.PREMISES &&
      section.sectionType !== SectionTypes.SUMMARY &&
      section.sectionType !== SectionTypes.COMPLETED,
  ) ?? []

export const displayGroups = (
  screen: ScreenDto,
  application: ApplicationDto,
  locale: Locale,
) => {
  const groups = getApplicationFieldGroups(screen, application.dependencies)
  const multiple =
    groups.filter((group) => group.number !== undefined).length > 1
  return groups.map(({ fields, number }) => ({
    number: multiple ? number : undefined,
    fields: fields.flatMap((field) => {
      const checkbox = field.fieldType === FieldTypesEnum.CHECKBOX
      const configuredOptions =
        field.fieldSettings?.isCheckboxGroup && !!field.list?.length
      const populatedOptions =
        field.values?.some((value) => value.displayMetadata != null) ?? false
      const list = checkbox && (configuredOptions || populatedOptions)
      const items = getApplicationFieldItems(field)
      const title = list ? textFor(field.name, locale).trim() : ''
      const required =
        list && field.isRequired && !items.some((item) => item.isRequired)
      const info = informationTextFor(field.informationText, locale)
      const informationText =
        required && !title && info.trim() ? `${info.trimEnd()} *` : info
      return items.map((item, index) => ({
        item,
        populatedCheckbox: checkbox && !configuredOptions && populatedOptions,
        informationText: checkbox && index > 0 ? '' : informationText,
        listTitle:
          index === 0 && title ? `${title}${required ? ' *' : ''}` : '',
      }))
    }),
  }))
}

export const fieldLabel = (
  field: FieldDto,
  locale: Locale,
  populatedCheckbox: boolean,
) => {
  const label = `${textFor(field.name, locale)}${field.isRequired ? ' *' : ''}`
  if (field.fieldType !== FieldTypesEnum.CHECKBOX) return label

  const metadata = populatedCheckbox
    ? field.values?.[0]?.displayMetadata
    : undefined
  const providerLabel = getApplicationValueDisplayMetadata(
    field.fieldType,
    metadata,
  )
  const providerSubLabel = metadata?.subLabel?.[locale]
  const parts: {
    text: string
    href?: string
  }[] = providerLabel ? [{ text: label }] : parseInformationText(label)
  if (providerSubLabel?.trim()) {
    parts.push({ text: '\n' }, { text: providerSubLabel })
  } else if (
    !providerLabel &&
    (populatedCheckbox || !field.fieldSettings?.isCheckboxGroup)
  ) {
    const subLabel = field.fieldSettings?.subLabel?.[locale]
    if (subLabel?.trim()) {
      parts.push({ text: '\n' }, ...parseInformationText(subLabel))
    }
  }
  return parts
}

export const messageLink = (field: FieldDto, locale: Locale) => {
  if (!field.fieldSettings?.hasLink) return
  const label = textFor(field.fieldSettings.buttonText, locale).trim()
  const url = field.fieldSettings.url?.trim()
  if (label && url) return { label, url: formatMessageLinkUrl(url) }
  logger.warn(
    'Omitting message link because its URL or button label is missing',
  )
}
