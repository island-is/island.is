import { ApolloError } from '@apollo/client'
import { AlertMessage, Box, Stack, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { CardLoader, m as coreMessages } from '@island.is/portals/my-pages/core'
import { isDefined } from '@island.is/shared/utils'
import { ReactNode } from 'react'
import { useEducationHistory } from './useEducationHistory'

interface SectionProps {
  title: string
  loading: boolean
  error?: ApolloError
  empty: boolean
  children: ReactNode
}

const Section = ({ title, loading, error, empty, children }: SectionProps) => (
  <Box>
    <Text variant="h4" marginBottom={1}>
      {title}
    </Text>
    {loading ? (
      <CardLoader />
    ) : error ? (
      <Text color="red600">Error: {error.message}</Text>
    ) : empty ? (
      <Text>No data</Text>
    ) : (
      <Stack space={1}>{children}</Stack>
    )}
  </Box>
)

export const EducationHistory = () => {
  const { formatMessage } = useLocale()
  const {
    primarySchool,
    secondarySchool,
    university,
    drivingSchool,
  } = useEducationHistory()

  const failedInstitutions = university.institutionErrors
    .map((item) => item.institution.displayName)
    .filter(isDefined)
    .join(', ')

  return (
    <Box marginTop={8}>
      <Stack space={4}>
        <Section
          title="Grunnskóli"
          loading={primarySchool.loading}
          error={primarySchool.error}
          empty={primarySchool.items.length === 0}
        >
          {primarySchool.items.map((item) => (
            <Text key={item.familyIndex}>
              {item.organizationName} · {item.organizationType} ·{' '}
              {item.yearInterval}
            </Text>
          ))}
        </Section>
        <Section
          title="Framhaldsskóli"
          loading={secondarySchool.loading}
          error={secondarySchool.error}
          empty={secondarySchool.items.length === 0}
        >
          {secondarySchool.items.map((item) => (
            <Text key={item.diplomaId}>
              {item.organisation} · {item.diplomaName} · {item.diplomaDate}
            </Text>
          ))}
        </Section>
        <Section
          title="Háskóli"
          loading={university.loading}
          error={university.error}
          empty={
            university.items.length === 0 &&
            university.institutionErrors.length === 0
          }
        >
          {university.institutionErrors.length > 0 && (
            <AlertMessage
              type="warning"
              title={formatMessage(coreMessages.couldNotFetchAllItems)}
              message={formatMessage(coreMessages.couldNotFetchAllItemsDetail, {
                arg: failedInstitutions,
              })}
            />
          )}
          {university.items.map((item) => (
            <Text key={`${item.institution.id}-${item.trackNumber}`}>
              {item.institution.displayName} · {item.degree} ·{' '}
              {item.studyProgram} · {item.graduationDate}
            </Text>
          ))}
        </Section>
        <Section
          title="Ökuskóli"
          loading={drivingSchool.loading}
          error={drivingSchool.error}
          empty={!drivingSchool.book}
        >
          <Text>
            {drivingSchool.book?.licenseCategory} ·{' '}
            {drivingSchool.book?.statusName} · {drivingSchool.book?.createdOn}
          </Text>
          {drivingSchool.book?.drivingSchoolExams?.map((exam, index) => (
            <Text key={index}>
              {exam.schoolName} · {exam.schoolTypeName} · {exam.status} ·{' '}
              {exam.examDate}
            </Text>
          ))}
        </Section>
      </Stack>
    </Box>
  )
}
