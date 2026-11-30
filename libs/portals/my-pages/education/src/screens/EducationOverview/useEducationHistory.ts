import { LocaleEnum, UniversityCareersStudyType } from '@island.is/api/schema'
import { useLocale } from '@island.is/localization'
import {
  useEducationHistoryDrivingSchoolQuery,
  useEducationHistoryPrimarySchoolQuery,
  useEducationHistorySecondarySchoolQuery,
  useEducationHistoryUniversityQuery,
} from './EducationHistory.generated'

export const useEducationHistory = () => {
  const { lang } = useLocale()

  const primary = useEducationHistoryPrimarySchoolQuery()
  const secondary = useEducationHistorySecondarySchoolQuery()
  const university = useEducationHistoryUniversityQuery({
    variables: {
      input: {
        locale: lang === 'is' ? LocaleEnum.Is : LocaleEnum.En,
        studyType: UniversityCareersStudyType.UNIVERSITY_STUDIES,
      },
    },
  })
  const driving = useEducationHistoryDrivingSchoolQuery()

  const trackHistory = university.data?.universityCareersStudentTrackHistory

  return {
    primarySchool: {
      items: (primary.data?.educationExamFamilyOverviews ?? []).filter(
        (item) => !item.isChild,
      ),
      loading: primary.loading,
      error: primary.error,
    },
    secondarySchool: {
      items: secondary.data?.innaDiplomas?.items ?? [],
      loading: secondary.loading,
      error: secondary.error,
    },
    university: {
      items: trackHistory?.transcripts ?? [],
      institutionErrors: trackHistory?.errors ?? [],
      loading: university.loading,
      error: university.error,
    },
    drivingSchool: {
      book: driving.data?.drivingLicenseBookUserBook?.book ?? null,
      loading: driving.loading,
      error: driving.error,
    },
  }
}
