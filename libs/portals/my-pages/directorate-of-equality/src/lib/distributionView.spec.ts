import {
  DirectorateOfEqualityDistribution,
  DirectorateOfEqualityGender,
  DirectorateOfEqualityMarkedKind,
} from '@island.is/api/schema'

import { distributionForView } from './distributionView'

const point = (
  gender: DirectorateOfEqualityGender,
  marked: boolean,
  markedWithNeutral: boolean,
) => ({ score: 100, wage: 5000, gender, marked, markedWithNeutral })

describe('distributionForView', () => {
  it('keeps a marked kynsegin point on a report before v5', () => {
    // v4: points come from the decomposition, kynsegin counted with women.
    const v4: DirectorateOfEqualityDistribution = {
      expectedLine: [],
      markedKind: DirectorateOfEqualityMarkedKind.MINIMUM_SET,
      markedKindWithNeutral: DirectorateOfEqualityMarkedKind.MINIMUM_SET,
      points: [
        point(DirectorateOfEqualityGender.MALE, false, false),
        point(DirectorateOfEqualityGender.NEUTRAL, true, true),
      ],
    }

    const view = distributionForView(v4, false, false)

    expect(view.points).toHaveLength(2)
    expect(view.points[1]).toMatchObject({
      gender: DirectorateOfEqualityGender.NEUTRAL,
      marked: true,
    })
    expect(view.markedKind).toBe(DirectorateOfEqualityMarkedKind.MINIMUM_SET)
  })

  describe('a v5 report with kynsegin', () => {
    const v5: DirectorateOfEqualityDistribution = {
      expectedLine: [],
      markedKind: DirectorateOfEqualityMarkedKind.PAY_DISPERSION,
      markedKindWithNeutral: DirectorateOfEqualityMarkedKind.PAY_DISPERSION,
      points: [
        point(DirectorateOfEqualityGender.MALE, true, false),
        point(DirectorateOfEqualityGender.FEMALE, false, false),
        point(DirectorateOfEqualityGender.NEUTRAL, false, true),
      ],
    }

    it('drops kynsegin and uses the men and women marks in "Karlar og konur"', () => {
      const view = distributionForView(v5, true, false)

      expect(view.points.map((p) => p.gender)).toEqual([
        DirectorateOfEqualityGender.MALE,
        DirectorateOfEqualityGender.FEMALE,
      ])
      expect(view.points.map((p) => p.marked)).toEqual([true, false])
    })

    it('keeps kynsegin and uses the with-kynsegin marks in "Með kynsegin"', () => {
      const view = distributionForView(v5, true, true)

      expect(view.points).toHaveLength(3)
      expect(view.points.map((p) => p.marked)).toEqual([false, false, true])
    })
  })
})
