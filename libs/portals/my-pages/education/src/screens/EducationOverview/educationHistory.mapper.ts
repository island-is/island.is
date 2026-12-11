import { isDefined } from '@island.is/shared/utils'
import {
  EducationHistoryPrimarySchoolQuery,
  EducationHistorySecondarySchoolQuery,
  EducationHistoryUniversityQuery,
} from './EducationHistory.generated'

export type EducationLevel = 'primarySchool' | 'secondarySchool' | 'university'

export interface EducationHistoryItem {
  id: string
  level: EducationLevel
  title: string
  institution?: string
  date?: string
  period?: string
}

interface LevelState {
  items: EducationHistoryItem[]
  loading: boolean
  error?: unknown
}

export interface EducationHistoryState {
  primarySchool: LevelState
  secondarySchool: LevelState
  university: LevelState & { failedInstitutions: string[] }
}

const levelStates = (state: EducationHistoryState): LevelState[] => [
  state.primarySchool,
  state.secondarySchool,
  state.university,
]

export const isHistoryLoading = (state: EducationHistoryState) =>
  levelStates(state).some((level) => level.loading)

export const isHistoryEmpty = (state: EducationHistoryState) =>
  levelStates(state).every(
    (level) => !level.loading && !level.error && level.items.length === 0,
  ) && state.university.failedInstitutions.length === 0

const toTime = (date?: string) => {
  const time = date ? new Date(date).getTime() : NaN
  return Number.isNaN(time) ? 0 : time
}

export const newestFirst = (items: EducationHistoryItem[]) =>
  [...items].sort((a, b) => toTime(b.date) - toTime(a.date))

export const mapPrimarySchool = (
  data?: EducationHistoryPrimarySchoolQuery,
): EducationHistoryItem[] =>
  (data?.educationExamFamilyOverviews ?? [])
    .filter((item) => !item.isChild)
    .map((item) => ({
      id: `primarySchool-${item.familyIndex}`,
      level: 'primarySchool',
      title: item.organizationName,
      institution: item.organizationType || undefined,
      period: item.yearInterval || undefined,
    }))

export const mapSecondarySchool = (
  data?: EducationHistorySecondarySchoolQuery,
): EducationHistoryItem[] =>
  newestFirst(
    (data?.innaDiplomas?.items ?? []).map((item, index) => ({
      id: `secondarySchool-${item.diplomaId ?? index}`,
      level: 'secondarySchool',
      title: item.diplomaName || item.diplomaLongName || '',
      institution: item.organisation || undefined,
      date: item.diplomaDate || undefined,
    })),
  )

export const mapUniversity = (
  data?: EducationHistoryUniversityQuery,
): EducationHistoryItem[] =>
  newestFirst(
    (data?.universityCareersStudentTrackHistory?.transcripts ?? []).map(
      (item) => ({
        id: `university-${item.institution.id}-${item.trackNumber}`,
        level: 'university',
        title:
          [item.degree, item.studyProgram].filter(Boolean).join(' ') ||
          item.faculty,
        institution: item.institution.displayName || undefined,
        date: item.graduationDate || undefined,
      }),
    ),
  )

export const mapUniversityFailures = (
  data?: EducationHistoryUniversityQuery,
): string[] =>
  (data?.universityCareersStudentTrackHistory?.errors ?? [])
    .map((item) => item.institution.displayName)
    .filter(isDefined)
