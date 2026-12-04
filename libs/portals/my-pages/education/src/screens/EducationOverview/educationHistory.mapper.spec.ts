import { UniversityCareersUniversityId } from '@island.is/api/schema'
import {
  EducationHistoryState,
  isHistoryEmpty,
  isHistoryLoading,
  mapDrivingSchool,
  mapPrimarySchool,
  mapSecondarySchool,
  mapUniversity,
  mapUniversityFailures,
} from './educationHistory.mapper'

const transcript = (
  overrides: Partial<{
    trackNumber: number
    graduationDate: string
    degree: string | null
    studyProgram: string | null
    faculty: string
  }> = {},
) => ({
  trackNumber: 4,
  graduationDate: '2021-11-24T00:00:00.000Z',
  institution: {
    id: UniversityCareersUniversityId.UNIVERSITY_OF_ICELAND,
    displayName: 'Háskóli Íslands',
  },
  school: 'Félagsvísindasvið',
  faculty: 'Lagadeild',
  studyProgram: 'Lögfræði',
  degree: 'BA',
  level: 'Grunnstig',
  ...overrides,
})

describe('mapPrimarySchool', () => {
  it('keeps only the user’s own entry', () => {
    const items = mapPrimarySchool({
      educationExamFamilyOverviews: [
        {
          isChild: true,
          organizationType: 'Menntamálastofnun',
          organizationName: 'Samræmd könnunarpróf',
          yearInterval: '2023',
          familyIndex: 1,
        },
        {
          isChild: false,
          organizationType: 'Menntamálastofnun',
          organizationName: 'Samræmd könnunarpróf',
          yearInterval: '2019 - 2022',
          familyIndex: 0,
        },
      ],
    })

    expect(items).toEqual([
      {
        id: 'primarySchool-0',
        level: 'primarySchool',
        title: 'Samræmd könnunarpróf',
        institution: 'Menntamálastofnun',
        period: '2019 - 2022',
        link: '/menntun/grunnskoli',
      },
    ])
  })

  it('returns nothing without data', () => {
    expect(mapPrimarySchool(undefined)).toEqual([])
  })
})

describe('mapSecondarySchool', () => {
  it('sorts newest first and links each diploma', () => {
    const items = mapSecondarySchool({
      innaDiplomas: {
        items: [
          {
            diplomaId: 101,
            diplomaDate: '2016-05-27',
            diplomaName: 'Stúdentspróf',
            organisation: 'Menntaskólinn í Reykjavík',
          },
          {
            diplomaId: 102,
            diplomaDate: '2019-06-14',
            diplomaName: 'Sveinspróf',
            organisation: 'Tækniskólinn',
          },
        ],
      },
    })

    expect(items.map((item) => item.title)).toEqual([
      'Sveinspróf',
      'Stúdentspróf',
    ])
    expect(items[0].link).toBe('/menntun/framhaldsskoli/utskrift/102')
  })

  it('falls back to the long name, and to the overview without an id', () => {
    const [item] = mapSecondarySchool({
      innaDiplomas: {
        items: [{ diplomaLongName: 'Stúdentspróf af málabraut' }],
      },
    })

    expect(item.title).toBe('Stúdentspróf af málabraut')
    expect(item.link).toBe('/menntun/framhaldsskoli/utskrift')
    expect(item.date).toBeUndefined()
  })

  it('puts diplomas without a valid date last', () => {
    const items = mapSecondarySchool({
      innaDiplomas: {
        items: [
          { diplomaId: 1, diplomaName: 'A', diplomaDate: null },
          { diplomaId: 2, diplomaName: 'B', diplomaDate: 'not a date' },
          { diplomaId: 3, diplomaName: 'C', diplomaDate: '2010-01-01' },
        ],
      },
    })

    expect(items[0].title).toBe('C')
  })
})

describe('mapUniversity', () => {
  it('maps a transcript and links to its detail page', () => {
    const [item] = mapUniversity({
      universityCareersStudentTrackHistory: { transcripts: [transcript()] },
    })

    expect(item).toEqual({
      id: 'university-UNIVERSITY_OF_ICELAND-4',
      level: 'university',
      title: 'BA Lögfræði',
      institution: 'Háskóli Íslands',
      date: '2021-11-24T00:00:00.000Z',
      link: '/menntun/haskoli/brautskraning/hi/4',
    })
  })

  it('uses the faculty when degree and study program are missing', () => {
    const [item] = mapUniversity({
      universityCareersStudentTrackHistory: {
        transcripts: [transcript({ degree: null, studyProgram: null })],
      },
    })

    expect(item.title).toBe('Lagadeild')
  })

  it('sorts newest first', () => {
    const items = mapUniversity({
      universityCareersStudentTrackHistory: {
        transcripts: [
          transcript({ trackNumber: 1, graduationDate: '2015-06-20' }),
          transcript({ trackNumber: 2, graduationDate: '2021-06-20' }),
        ],
      },
    })

    expect(items.map((item) => item.id)).toEqual([
      'university-UNIVERSITY_OF_ICELAND-2',
      'university-UNIVERSITY_OF_ICELAND-1',
    ])
  })
})

describe('mapUniversityFailures', () => {
  it('lists the names of the universities that failed', () => {
    expect(
      mapUniversityFailures({
        universityCareersStudentTrackHistory: {
          transcripts: [],
          errors: [
            {
              institution: {
                id: UniversityCareersUniversityId.HOLAR_UNIVERSITY,
                displayName: 'Háskólinn á Hólum',
              },
              error: 'timeout',
            },
            {
              institution: {
                id: UniversityCareersUniversityId.BIFROST_UNIVERSITY,
                displayName: null,
              },
            },
          ],
        },
      }),
    ).toEqual(['Háskólinn á Hólum'])
  })
})

describe('mapDrivingSchool', () => {
  it('maps the driving book to one item', () => {
    expect(
      mapDrivingSchool({
        drivingLicenseBookUserBook: {
          book: {
            licenseCategory: 'B',
            createdOn: '2025-03-10',
            statusName: 'Í vinnslu',
            drivingSchoolExams: [],
          },
        },
      }),
    ).toEqual([
      {
        id: 'drivingSchool',
        level: 'drivingSchool',
        title: 'B',
        status: 'Í vinnslu',
        date: '2025-03-10',
        link: '/menntun/okunam',
      },
    ])
  })

  it('returns nothing without a book', () => {
    expect(mapDrivingSchool({ drivingLicenseBookUserBook: null })).toEqual([])
    expect(mapDrivingSchool(undefined)).toEqual([])
  })
})

describe('isHistoryEmpty and isHistoryLoading', () => {
  const emptyLevel = { items: [], loading: false }
  const state = (
    overrides: Partial<EducationHistoryState> = {},
  ): EducationHistoryState => ({
    primarySchool: emptyLevel,
    secondarySchool: emptyLevel,
    university: { ...emptyLevel, failedInstitutions: [] },
    drivingSchool: emptyLevel,
    ...overrides,
  })

  it('is empty when every level has loaded with nothing', () => {
    expect(isHistoryEmpty(state())).toBe(true)
    expect(isHistoryLoading(state())).toBe(false)
  })

  it('is not empty while a level is still loading', () => {
    const loading = state({ drivingSchool: { items: [], loading: true } })
    expect(isHistoryEmpty(loading)).toBe(false)
    expect(isHistoryLoading(loading)).toBe(true)
  })

  it('is not empty when a level failed', () => {
    expect(
      isHistoryEmpty(
        state({ secondarySchool: { items: [], loading: false, error: 'x' } }),
      ),
    ).toBe(false)
  })

  it('is not empty when some universities failed', () => {
    expect(
      isHistoryEmpty(
        state({
          university: {
            items: [],
            loading: false,
            failedInstitutions: ['Háskólinn á Hólum'],
          },
        }),
      ),
    ).toBe(false)
  })

  it('is not empty when a level has items', () => {
    expect(
      isHistoryEmpty(
        state({
          drivingSchool: {
            items: mapDrivingSchool({
              drivingLicenseBookUserBook: {
                book: {
                  licenseCategory: 'B',
                  createdOn: '2025-03-10',
                  statusName: 'Í vinnslu',
                  drivingSchoolExams: [],
                },
              },
            }),
            loading: false,
          },
        }),
      ),
    ).toBe(false)
  })
})
