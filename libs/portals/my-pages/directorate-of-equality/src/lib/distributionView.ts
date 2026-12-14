import {
  DirectorateOfEqualityDistribution,
  DirectorateOfEqualityGender,
} from '@island.is/api/schema'

/**
 * The distribution for one view of the report.
 *
 * hasNeutral: the report has kynsegin (calculation v5).
 * showNeutral: the "Með kynsegin" view.
 *
 * On a v5 report "Karlar og konur" drops the kynsegin points and uses its own
 * marks. Before v5 kynsegin were counted with women, so their points stay.
 */
export const distributionForView = (
  distribution: DirectorateOfEqualityDistribution,
  hasNeutral: boolean,
  showNeutral: boolean,
): DirectorateOfEqualityDistribution => ({
  ...distribution,
  points: distribution.points
    .filter(
      (p) =>
        !hasNeutral ||
        showNeutral ||
        p.gender !== DirectorateOfEqualityGender.NEUTRAL,
    )
    .map((p) => ({
      ...p,
      marked: showNeutral ? p.markedWithNeutral : p.marked,
    })),
  markedKind: showNeutral
    ? distribution.markedKindWithNeutral
    : distribution.markedKind,
})
