import { UniversityCareersUniversityId } from '@island.is/api/schema'
import { EducationPaths } from '../../lib/paths'
import {
  EducationHistoryState,
  isHistoryEmpty,
  isHistoryLoading,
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
    school: string
    faculty: string
    level: string | null
  }> = {},
) => ({
  trackNumber: 4,
  graduationDate: '2021-11-24T00:00:00.000Z',
  institution: {
    id: UniversityCareersUniversityId.UNIVERSITY_OF_ICELAND,
    displayName: 'Háskóli Íslands',
    logoUrl: 'https://images.example/hi.png',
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
        to: EducationPaths.EducationPrimarySchool,
        institution: 'Menntamálastofnun',
        period: '2019 - 2022',
      },
    ])
  })

  it('returns nothing without data', () => {
    expect(mapPrimarySchool(undefined)).toEqual([])
  })
})

describe('mapSecondarySchool', () => {
  it('sorts newest first and keys each diploma by its id', () => {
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
    expect(items[0].id).toBe('secondarySchool-102')
  })

  it('prefers the long name and links to the diploma', () => {
    const [item] = mapSecondarySchool({
      innaDiplomas: {
        items: [
          {
            diplomaId: 101,
            diplomaName: 'Stúdentspróf',
            diplomaLongName: 'Stúdentspróf af málabraut',
          },
        ],
      },
    })

    expect(item.title).toBe('Stúdentspróf af málabraut')
    expect(item.to).toBe('/menntun/framhaldsskoli/utskrift/101')
    expect(item.date).toBeUndefined()
  })

  it('links to all diplomas when a diploma has no id', () => {
    const [item] = mapSecondarySchool({
      innaDiplomas: { items: [{ diplomaName: 'Stúdentspróf' }] },
    })

    expect(item.title).toBe('Stúdentspróf')
    expect(item.to).toBe(EducationPaths.EducationFramhskoliGraduationOverview)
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
  it('maps a transcript', () => {
    const [item] = mapUniversity({
      universityCareersStudentTrackHistory: { transcripts: [transcript()] },
    })

    expect(item).toEqual({
      id: 'university-UNIVERSITY_OF_ICELAND-4',
      level: 'university',
      title: 'BA – Lögfræði',
      to: '/menntun/haskoli/brautskraning/hi/4',
      institution: 'Háskóli Íslands',
      logoUrl: 'https://images.example/hi.png',
      unit: 'Félagsvísindasvið · Lagadeild',
      date: '2021-11-24T00:00:00.000Z',
      tag: 'Grunnstig',
    })
  })

  it('leaves out an empty school, level and logo', () => {
    const [item] = mapUniversity({
      universityCareersStudentTrackHistory: {
        transcripts: [
          {
            ...transcript({ school: '', level: null }),
            institution: {
              id: UniversityCareersUniversityId.UNIVERSITY_OF_ICELAND,
              displayName: 'Háskóli Íslands',
              logoUrl: null,
            },
          },
        ],
      },
    })

    expect(item.unit).toBe('Lagadeild')
    expect(item.tag).toBeUndefined()
    expect(item.logoUrl).toBeUndefined()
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

describe('isHistoryEmpty and isHistoryLoading', () => {
  const emptyLevel = { items: [], loading: false }
  const state = (
    overrides: Partial<EducationHistoryState> = {},
  ): EducationHistoryState => ({
    primarySchool: emptyLevel,
    secondarySchool: emptyLevel,
    university: { ...emptyLevel, failedInstitutions: [] },
    ...overrides,
  })

  it('is empty when every level has loaded with nothing', () => {
    expect(isHistoryEmpty(state())).toBe(true)
    expect(isHistoryLoading(state())).toBe(false)
  })

  it('is not empty while a level is still loading', () => {
    const loading = state({ primarySchool: { items: [], loading: true } })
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
          primarySchool: {
            items: [
              {
                id: 'primarySchool-0',
                level: 'primarySchool',
                title: 'Samræmd könnunarpróf',
                to: EducationPaths.EducationPrimarySchool,
              },
            ],
            loading: false,
          },
        }),
      ),
    ).toBe(false)
  })
})
