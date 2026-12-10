/**
 * @jest-environment jsdom
 */
import { ApolloError } from '@apollo/client'
import { LocaleEnum, UniversityCareersStudyType } from '@island.is/api/schema'
import { renderHook } from '@testing-library/react'
import {
  useEducationHistoryDrivingSchoolQuery,
  useEducationHistoryPrimarySchoolQuery,
  useEducationHistorySecondarySchoolQuery,
  useEducationHistoryUniversityQuery,
} from './EducationHistory.generated'
import { useEducationHistory } from './useEducationHistory'

let mockLang = 'is'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({ lang: mockLang }),
}))

jest.mock('./EducationHistory.generated', () => ({
  useEducationHistoryPrimarySchoolQuery: jest.fn(),
  useEducationHistorySecondarySchoolQuery: jest.fn(),
  useEducationHistoryUniversityQuery: jest.fn(),
  useEducationHistoryDrivingSchoolQuery: jest.fn(),
}))

type QueryResult = { data?: unknown; loading: boolean; error?: ApolloError }

const primaryQuery = jest.mocked(useEducationHistoryPrimarySchoolQuery)
const secondaryQuery = jest.mocked(useEducationHistorySecondarySchoolQuery)
const universityQuery = jest.mocked(useEducationHistoryUniversityQuery)
const drivingQuery = jest.mocked(useEducationHistoryDrivingSchoolQuery)

const idle: QueryResult = { loading: false }

const primaryData = {
  educationExamFamilyOverviews: [
    {
      isChild: false,
      organizationType: 'Grunnskóli',
      organizationName: 'Samræmd könnunarpróf',
      yearInterval: '2001-2004',
      familyIndex: 0,
    },
  ],
}

const secondaryData = {
  innaDiplomas: {
    items: [
      {
        diplomaId: 1,
        diplomaDate: '2025-05-22',
        diplomaName: 'Stúdentspróf',
        diplomaLongName: 'Stúdentspróf af náttúrufræðibraut',
        organisation: 'Fjölbrautaskóli',
      },
    ],
  },
}

const universityData = {
  universityCareersStudentTrackHistory: {
    transcripts: [
      {
        trackNumber: 1,
        graduationDate: '2024-06-15',
        institution: { id: 'BIFROST_UNIVERSITY', displayName: 'Bifröst' },
        faculty: 'Viðskiptadeild',
        studyProgram: 'Viðskiptafræði',
        degree: 'BS',
      },
    ],
    errors: [
      {
        institution: { id: 'UNIVERSITY_OF_ICELAND', displayName: 'Háskóli' },
        error: 'Timeout',
      },
    ],
  },
}

const drivingData = {
  drivingLicenseBookUserBook: {
    book: {
      licenseCategory: 'B',
      createdOn: '2025-08-13',
      statusName: 'Í vinnslu',
    },
  },
}

const loaded = (data: unknown): QueryResult => ({ data, loading: false })

const respond = ({
  primary = idle,
  secondary = idle,
  university = idle,
  driving = idle,
}: {
  primary?: QueryResult
  secondary?: QueryResult
  university?: QueryResult
  driving?: QueryResult
} = {}) => {
  primaryQuery.mockReturnValue(
    primary as ReturnType<typeof useEducationHistoryPrimarySchoolQuery>,
  )
  secondaryQuery.mockReturnValue(
    secondary as ReturnType<typeof useEducationHistorySecondarySchoolQuery>,
  )
  universityQuery.mockReturnValue(
    university as ReturnType<typeof useEducationHistoryUniversityQuery>,
  )
  drivingQuery.mockReturnValue(
    driving as ReturnType<typeof useEducationHistoryDrivingSchoolQuery>,
  )
}

const allQueries = [primaryQuery, secondaryQuery, universityQuery, drivingQuery]

describe('useEducationHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLang = 'is'
    respond()
  })

  it('sends no queries when disabled', () => {
    renderHook(() => useEducationHistory(false))

    allQueries.forEach((query) =>
      expect(query).toHaveBeenCalledWith(
        expect.objectContaining({ skip: true }),
      ),
    )
  })

  it('sends all four queries when enabled', () => {
    renderHook(() => useEducationHistory(true))

    allQueries.forEach((query) =>
      expect(query).toHaveBeenCalledWith(
        expect.objectContaining({ skip: false }),
      ),
    )
  })

  it.each([
    ['is', LocaleEnum.Is],
    ['en', LocaleEnum.En],
  ])('asks the universities in the %s locale', (lang, locale) => {
    mockLang = lang

    renderHook(() => useEducationHistory())

    expect(universityQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: {
          input: {
            locale,
            studyType: UniversityCareersStudyType.UNIVERSITY_STUDIES,
          },
        },
      }),
    )
  })

  it('maps every source to its own level', () => {
    respond({
      primary: loaded(primaryData),
      secondary: loaded(secondaryData),
      university: loaded(universityData),
      driving: loaded(drivingData),
    })

    const { result } = renderHook(() => useEducationHistory())

    expect(result.current.primarySchool.items.map((i) => i.id)).toEqual([
      'primarySchool-0',
    ])
    expect(result.current.secondarySchool.items.map((i) => i.id)).toEqual([
      'secondarySchool-1',
    ])
    expect(result.current.university.items.map((i) => i.id)).toEqual([
      'university-BIFROST_UNIVERSITY-1',
    ])
    expect(result.current.drivingSchool.items.map((i) => i.id)).toEqual([
      'drivingSchool',
    ])
  })

  it('passes on the universities that failed', () => {
    respond({ university: loaded(universityData) })

    const { result } = renderHook(() => useEducationHistory())

    expect(result.current.university.failedInstitutions).toEqual(['Háskóli'])
    expect(result.current.university.items).toHaveLength(1)
  })

  it('keeps the other levels when one source fails', () => {
    const error = new ApolloError({ errorMessage: 'Inna is down' })
    respond({
      primary: loaded(primaryData),
      secondary: { loading: false, error },
      university: loaded(universityData),
      driving: loaded(drivingData),
    })

    const { result } = renderHook(() => useEducationHistory())

    expect(result.current.secondarySchool).toEqual({
      items: [],
      loading: false,
      error,
    })
    expect(result.current.primarySchool.error).toBeUndefined()
    expect(result.current.primarySchool.items).toHaveLength(1)
    expect(result.current.university.error).toBeUndefined()
    expect(result.current.university.items).toHaveLength(1)
    expect(result.current.drivingSchool.error).toBeUndefined()
    expect(result.current.drivingSchool.items).toHaveLength(1)
  })

  it('reports loading for each level on its own', () => {
    respond({
      primary: loaded(primaryData),
      university: { loading: true },
    })

    const { result } = renderHook(() => useEducationHistory())

    expect(result.current.university.loading).toBe(true)
    expect(result.current.primarySchool.loading).toBe(false)
    expect(result.current.secondarySchool.loading).toBe(false)
    expect(result.current.drivingSchool.loading).toBe(false)
  })

  it('returns empty levels when no source has data', () => {
    const { result } = renderHook(() => useEducationHistory())

    expect(result.current).toEqual({
      primarySchool: { items: [], loading: false, error: undefined },
      secondarySchool: { items: [], loading: false, error: undefined },
      university: {
        items: [],
        failedInstitutions: [],
        loading: false,
        error: undefined,
      },
      drivingSchool: { items: [], loading: false, error: undefined },
    })
  })
})
