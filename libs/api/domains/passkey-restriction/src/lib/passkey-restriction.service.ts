import { Injectable } from '@nestjs/common'

import type { User } from '@island.is/auth-nest-tools'
import { sessionLoginMethod } from '@island.is/auth/step-up'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'

export const PASSKEY_NOT_ALLOWED = 'PASSKEY_NOT_ALLOWED'

/**
 * A session opened with a passkey proves the account, not the person, so data
 * behind @PasskeyRestricted needs a login with electronic ID.
 */
@Injectable()
export class PasskeyRestrictionService {
  constructor(private readonly featureFlagService: FeatureFlagService) {}

  async isRestricted(user: User, flag: Features): Promise<boolean> {
    if (sessionLoginMethod(user) !== 'passkey') {
      return false
    }
    // Defaults to restricted: an outage must not open the data.
    return this.featureFlagService.getValue(flag, true, {
      ...user,
      nationalId: user.actor?.nationalId ?? user.nationalId,
    })
  }
}
