import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'

import { getRequest } from '@island.is/auth-nest-tools'
import { FeatureFlagService, Features } from '@island.is/nest/feature-flags'

import { sessionLoginMethod } from './types'

const PASSKEY_RESTRICTED_KEY = 'passkey-restricted'

/**
 * Sessions logged in with a passkey don't get this data while the flag is on.
 * Goes above @UseGuards(IdsUserGuard, …), so it runs after it. The module
 * must import FeatureFlagModule.
 */
export const PasskeyRestricted = (flag: Features) =>
  applyDecorators(
    SetMetadata(PASSKEY_RESTRICTED_KEY, flag),
    UseGuards(PasskeyRestrictedGuard),
  )

@Injectable()
export class PasskeyRestrictedGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const flag = this.reflector.getAllAndOverride<Features | undefined>(
      PASSKEY_RESTRICTED_KEY,
      [context.getHandler(), context.getClass()],
    )
    if (!flag) {
      return true
    }

    const user = getRequest(context).user
    if (!user) {
      throw new UnauthorizedException()
    }
    if (sessionLoginMethod(user) !== 'passkey') {
      return true
    }

    // Defaults to restricted: an outage must not open the data.
    const restricted = await this.featureFlagService.getValue(flag, true, {
      ...user,
      nationalId: user.actor?.nationalId ?? user.nationalId,
    })
    if (restricted) {
      throw new ForbiddenException('Log in with electronic ID to see this.')
    }
    return true
  }
}
