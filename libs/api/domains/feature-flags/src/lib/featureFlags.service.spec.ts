import type { FeatureFlagClient } from '@island.is/feature-flags'
import { createCurrentUser } from '@island.is/testing/fixtures'

import { FeatureFlagsService } from './featureFlags.service'

describe('FeatureFlagsService', () => {
  const getAllValues = jest.fn().mockResolvedValue({})
  const service = new FeatureFlagsService({
    getAllValues,
  } as unknown as FeatureFlagClient)
  const user = createCurrentUser()

  const sentAttributes = async (appVersion?: string) => {
    getAllValues.mockClear()
    await service.getAllForUser(user, { appVersion, os: 'ios' })
    return getAllValues.mock.calls[0][0].attributes
  }

  it('sends the app version as a SemVer without leading zeros', async () => {
    const attributes = await sentAttributes('26.12.04')

    expect(attributes.appVersion).toBe('26.12.04')
    expect(attributes.appSemVer).toBe('26.12.4')
  })

  it('keeps a zero part and the digits of a long number', async () => {
    expect((await sentAttributes('1.00.0')).appSemVer).toBe('1.0.0')
    expect((await sentAttributes('1.0.1000000000000000000000')).appSemVer).toBe(
      '1.0.1000000000000000000000',
    )
  })

  it('leaves out the SemVer for a version that is not three numbers', async () => {
    expect((await sentAttributes('26.12.04.1')).appSemVer).toBeUndefined()
    expect((await sentAttributes('1.0.0-beta')).appSemVer).toBeUndefined()
  })

  it('leaves out both without an app version', async () => {
    const attributes = await sentAttributes()

    expect(attributes.appVersion).toBeUndefined()
    expect(attributes.appSemVer).toBeUndefined()
  })
})
