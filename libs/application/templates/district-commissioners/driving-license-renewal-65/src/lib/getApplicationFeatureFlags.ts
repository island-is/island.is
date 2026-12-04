import { FeatureFlagClient } from '@island.is/feature-flags'

// Same setup as the driving-license template's getApplicationFeatureFlags.
export enum DrivingLicenseRenewal65FeatureFlags {
  // TEMPORARY: remove with forms/prerequisites/fakeDataSubSection.ts. Shares
  // the driving-license template's flag, so fake data is on wherever it is
  // on there.
  ALLOW_FAKE = 'applicationTemplateDrivingLicenseAllowFakeData',
}

export const getApplicationFeatureFlags = async (
  client: FeatureFlagClient,
): Promise<Record<DrivingLicenseRenewal65FeatureFlags, boolean>> => {
  const featureFlags = Object.values(DrivingLicenseRenewal65FeatureFlags)

  const values = await Promise.all(
    featureFlags.map(async (key) => ({
      key,
      value: !!(await client.getValue(key, false)),
    })),
  )

  return values.reduce(
    (acc, { key, value }) => ({ ...acc, [key]: value }),
    {} as Record<DrivingLicenseRenewal65FeatureFlags, boolean>,
  )
}
