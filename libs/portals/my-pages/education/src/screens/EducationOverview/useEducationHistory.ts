import { LocaleEnum, UniversityCareersStudyType } from '@island.is/api/schema'
import { useLocale } from '@island.is/localization'
import {
  useEducationHistoryPrimarySchoolQuery,
  useEducationHistorySecondarySchoolQuery,
  useEducationHistoryUniversityQuery,
} from './EducationHistory.generated'
import {
  EducationHistoryState,
  mapPrimarySchool,
  mapSecondarySchool,
  mapUniversity,
  mapUniversityFailures,
} from './educationHistory.mapper'

export const useEducationHistory = (enabled = true): EducationHistoryState => {
  const { lang } = useLocale()
  const skip = !enabled

  const primary = useEducationHistoryPrimarySchoolQuery({ skip })
  const secondary = useEducationHistorySecondarySchoolQuery({ skip })
  const university = useEducationHistoryUniversityQuery({
    variables: {
      input: {
        locale: lang === 'is' ? LocaleEnum.Is : LocaleEnum.En,
        studyType: UniversityCareersStudyType.UNIVERSITY_STUDIES,
      },
    },
    skip,
  })

  return {
    primarySchool: {
      items: mapPrimarySchool(primary.data),
      loading: primary.loading,
      error: primary.error,
    },
    secondarySchool: {
      items: mapSecondarySchool(secondary.data),
      loading: secondary.loading,
      error: secondary.error,
    },
    university: {
      items: mapUniversity(university.data),
      failedInstitutions: mapUniversityFailures(university.data),
      loading: university.loading,
      error: university.error,
    },
  }
}
