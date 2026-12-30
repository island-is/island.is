import {
  FormSystemDependency,
  FormSystemField,
  FormSystemForm,
  FormSystemScreen,
  FormSystemSection,
} from '@island.is/api/schema'
import { partyScreenName } from '@island.is/form-system/shared'
import {
  Action,
  ApplicantTypesEnum,
  ExternalDataAgreement,
  FieldTypesEnum,
  hasFieldValueError,
  isFieldRequired,
  IndividualApplicant,
  LegalEntity,
  m,
  PremiseDescription,
  SectionTypes,
  SummaryExternalData,
  SummaryScreenAnswers,
  SummaryScreenHeading,
  SummarySectionHeading,
} from '@island.is/form-system/ui'
import { Box, Icon, Stack, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Markdown } from '@island.is/shared/components'
import { Dispatch } from 'react'

export const PreviewPremises = ({
  form,
  externalDataAgreement = false,
  onExternalDataAgreementChange,
}: {
  form: FormSystemForm
  externalDataAgreement?: boolean
  onExternalDataAgreementChange?: (checked: boolean) => void
}) => {
  const { lang, formatMessage } = useLocale()
  return (
    <Box>
      <Box marginTop={2} marginBottom={5}>
        <Box marginBottom={5}>
          <Text variant="h2">{formatMessage(m.externalDataHeader)}</Text>
        </Box>
        <Box display="flex" alignItems="center">
          <Box marginRight={1}>
            <Icon
              icon="fileTrayFull"
              size="medium"
              color="blue400"
              type="outline"
            />
          </Box>
          <Text variant="h4">{formatMessage(m.externalDataTitle)}</Text>
        </Box>
      </Box>
      <Box marginBottom={5}>
        <Stack space={2}>
          <div>
            <Text variant="h4" color="blue400">
              {formatMessage(m.icelandicRegistryTitle)}
            </Text>
            <Markdown>{formatMessage(m.icelandicRegistryDescription)}</Markdown>
          </div>
          <div>
            <Text variant="h4" color="blue400">
              {formatMessage(m.myPagesTitle)}
            </Text>
            <Markdown>{formatMessage(m.myPagesDescription)}</Markdown>
          </div>
          {form.certificationTypes?.map((certification) => (
            <div key={certification?.id}>
              <Text variant="h4" color="blue400">
                {certification?.certificationTypeId}
              </Text>
              <Markdown>{certification?.id ?? ''}</Markdown>
            </div>
          ))}
          {form.sectionInfo?.additionalPremises?.map((premise, index) => (
            <div key={index}>
              <Text variant="h4" color="blue400">
                {premise.title?.[lang]}
              </Text>
              <PremiseDescription>
                {premise.description?.[lang] ?? ''}
              </PremiseDescription>
            </div>
          ))}
        </Stack>
      </Box>
      <ExternalDataAgreement
        name="previewExternalDataAgreement"
        defaultChecked={externalDataAgreement}
        onChange={onExternalDataAgreementChange}
      />
    </Box>
  )
}

export const PreviewApplicant = ({
  item,
  dispatch,
}: {
  item: FormSystemField
  dispatch: Dispatch<Action>
}) => {
  const applicantType = item.fieldSettings?.applicantType
  const nationalId = item.values?.[0]?.json?.nationalId ?? ''
  return applicantType === ApplicantTypesEnum.LEGAL_ENTITY ||
    applicantType === ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER ? (
    <LegalEntity applicant={item} nationalId={nationalId} />
  ) : (
    <IndividualApplicant
      applicant={item}
      nationalId={nationalId}
      dispatch={dispatch}
    />
  )
}

// Mirrors the backend, which flags these applicants as the signed-in user
// when an application is created; preview values never carry that flag.
const loggedInApplicantTypes = new Set<string>([
  ApplicantTypesEnum.INDIVIDUAL,
  ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
  ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY,
  ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION,
  ApplicantTypesEnum.LEGAL_GUARDIAN,
])

const withLoggedInApplicants = (
  screen: FormSystemScreen,
): FormSystemScreen => ({
  ...screen,
  fields: screen.fields?.map((field) =>
    field?.fieldType === FieldTypesEnum.APPLICANT &&
    loggedInApplicantTypes.has(field.fieldSettings?.applicantType ?? '')
      ? {
          ...field,
          values: (field.values?.length ? field.values : [{}]).map((value) => ({
            ...value,
            json: { ...value?.json, isLoggedInUser: true },
          })),
        }
      : field,
  ),
})

export const PreviewSummary = ({
  form,
  sections,
  onNavigate,
  hasValidationError,
  dependencies,
  externalDataAgreement = false,
}: {
  form?: FormSystemForm
  sections: FormSystemSection[]
  onNavigate: (sectionId: string, screenId?: string) => void
  hasValidationError?: (field: FormSystemField, valueIndex: number) => boolean
  dependencies?: FormSystemDependency[]
  externalDataAgreement?: boolean
}) => {
  const { lang, formatMessage } = useLocale()
  const premises = sections.find(
    (section) => section.sectionType === SectionTypes.PREMISES,
  )
  const sources = [
    {
      title: formatMessage(m.icelandicRegistryTitle),
      description: formatMessage(m.icelandicRegistryDescription),
    },
    {
      title: formatMessage(m.myPagesTitle),
      description: formatMessage(m.myPagesDescription),
    },
    ...(form?.sectionInfo?.additionalPremises ?? []).map((source) => ({
      title: source.title?.[lang],
      description: source.description?.[lang],
    })),
  ]
  const isMissing = (field: FormSystemField, valueIndex: number) =>
    hasValidationError?.(field, valueIndex) ||
    (isFieldRequired(field) && hasFieldValueError(field, valueIndex))

  return (
    <Box marginTop={2} style={{ overflowWrap: 'anywhere' }}>
      <Text fontWeight="light">{formatMessage(m.reviewApplication2)}</Text>
      {form?.sectionInfo && premises && !premises.isHidden && (
        <SummaryExternalData
          name={premises.name?.[lang]}
          sources={sources}
          agreed={externalDataAgreement}
        />
      )}
      {sections.map((section) => {
        if (
          section.isHidden ||
          section.sectionType === SectionTypes.PREMISES ||
          section.sectionType === SectionTypes.PAYMENT ||
          section.sectionType === SectionTypes.COMPLETED ||
          section.sectionType === SectionTypes.SUMMARY ||
          !section.screens?.some((screen) => screen && !screen.isHidden)
        )
          return null
        const title = section.name?.[lang] || section.name?.is
        const isParties = section.sectionType === SectionTypes.PARTIES
        const firstScreenIndex = section.screens.findIndex(
          (screen) => screen && !screen.isHidden,
        )
        return (
          <Box key={section.id} marginTop={3}>
            {title && <SummarySectionHeading name={title} />}
            {section.screens.map((screen, screenIndex) => {
              if (!screen || screen.isHidden) return null
              const name =
                (isParties && partyScreenName(screen.fields, lang)) ||
                screen.name?.[lang] ||
                screen.name?.is
              return (
                <Box key={screen.id}>
                  <SummaryScreenHeading
                    name={name ?? ''}
                    edit={() => onNavigate(section.id, screen.id)}
                    marginTop={
                      title && screenIndex === firstScreenIndex ? 1 : 2
                    }
                  />
                  <Box marginLeft={[0, 2]}>
                    <SummaryScreenAnswers
                      screen={
                        isParties ? withLoggedInApplicants(screen) : screen
                      }
                      isParties={isParties}
                      dependencies={dependencies}
                      isMissing={isMissing}
                      applicantLabelsOnly
                    />
                  </Box>
                </Box>
              )
            })}
          </Box>
        )
      })}
    </Box>
  )
}
