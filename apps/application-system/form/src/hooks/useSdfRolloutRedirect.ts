import { useEffect } from 'react'

import {
  ApplicationCard,
  ApplicationStatus,
} from '@island.is/application/types'
import { Features, useFeatureFlag } from '@island.is/react/feature-flags'

import { replaceLocation } from '../lib/replaceLocation'

/**
 * Maps a legacy application slug to its SDF counterpart and the feature flag
 * that gates the rollout. Only one slug is ever rendered per page, so a single
 * `useFeatureFlag` call (for the current slug's flag) is enough regardless of
 * how many entries this map grows to have.
 */
const SDF_ROLLOUT: Record<string, { sdfSlug: string; flag: Features }> = {
  'endurmat-brunabotamats': {
    sdfSlug: 'endurmat-brunabotamats-sdf',
    flag: Features.fireCompensationAppraisalSdfRollout,
  },
}

// Statuses that mean the user has work in progress on the legacy application.
// We never redirect these users — they must be able to finish where they are.
const IN_PROGRESS_STATUSES: ReadonlyArray<ApplicationStatus> = [
  ApplicationStatus.DRAFT,
  ApplicationStatus.IN_PROGRESS,
]

interface UseSdfRolloutRedirectResult {
  redirecting: boolean
}

/**
 * Redirects to the SDF version of the application when the rollout is on and
 * the user has nothing in progress. It waits until `delegationsChecked` is true,
 * so that a user who may act for someone else gets the delegation screen first
 * and is not sent to start an application for themselves.
 */
export const useSdfRolloutRedirect = (
  slug: string | undefined,
  applicationCards: ApplicationCard[] | undefined,
  cardsLoading: boolean,
  delegationsChecked: boolean,
): UseSdfRolloutRedirectResult => {
  const target = slug ? SDF_ROLLOUT[slug] : undefined

  const { value: rolloutEnabled, loading: flagLoading } = useFeatureFlag(
    target?.flag ?? Features.fireCompensationAppraisalSdfRollout,
    false,
  )

  const hasInProgress = (applicationCards ?? []).some((card) =>
    IN_PROGRESS_STATUSES.includes(card.status),
  )

  const decided =
    !!target && !flagLoading && !cardsLoading && delegationsChecked
  const shouldRedirect = decided && rolloutEnabled && !hasInProgress

  useEffect(() => {
    if (shouldRedirect && target) {
      // `replace` so the back button doesn't return to the legacy slug and
      // immediately bounce the user forward again. Preserve the query string so
      // any initial query parameter the template relies on carries over.
      replaceLocation(
        `/umsoknir/sdf/${target.sdfSlug}${window.location.search}`,
      )
    }
  }, [shouldRedirect, target])

  // Block the legacy UI while the flag or the cards load, or a redirect is
  // underway. Waiting for the delegation check does not block it, since that
  // check is a screen of the legacy UI.
  const redirecting =
    !!target && (flagLoading || cardsLoading || shouldRedirect)

  return { redirecting }
}
