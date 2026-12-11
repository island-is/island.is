import { FeatureFlagClient } from '@island.is/feature-flags'

export enum DrivingLicenseRenewal65FeatureFlags {
  // TEMPORARY: the driving-license template's flag; remove with fake data.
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
