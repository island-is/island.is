import { ApolloError } from '@apollo/client'
import { Box, Stack, Text } from '@island.is/island-ui/core'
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
      <Text>Loading…</Text>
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
  const {
    primarySchool,
    secondarySchool,
    university,
    drivingSchool,
  } = useEducationHistory()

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
          {university.items.map((item) => (
            <Text key={`${item.institution.id}-${item.trackNumber}`}>
              {item.institution.displayName} · {item.degree} ·{' '}
              {item.studyProgram} · {item.graduationDate}
            </Text>
          ))}
          {university.institutionErrors.map((item) => (
            <Text key={item.institution.id} color="red600">
              {item.institution.displayName}: {item.error}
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
