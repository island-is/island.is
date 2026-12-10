import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { GraphQLError } from 'graphql'

import { getRequest } from '@island.is/auth-nest-tools'
import type { Features } from '@island.is/nest/feature-flags'

import {
  PASSKEY_NOT_ALLOWED,
  PasskeyRestrictionService,
} from './passkey-restriction.service'

const PASSKEY_RESTRICTED_KEY = 'passkey-restricted'

/**
 * Passkey sessions don't get this data while the flag is on. Goes above
 * @UseGuards(IdsUserGuard, …), so it runs after it.
 */
export const PasskeyRestricted = (flag: Features) =>
  applyDecorators(
    SetMetadata(PASSKEY_RESTRICTED_KEY, flag),
    UseGuards(PasskeyRestrictionGuard),
  )

@Injectable()
export class PasskeyRestrictionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly passkeyRestrictionService: PasskeyRestrictionService,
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

    if (!(await this.passkeyRestrictionService.isRestricted(user, flag))) {
      return true
    }

    throw new GraphQLError('Log in with electronic ID to see this.', {
      extensions: { code: PASSKEY_NOT_ALLOWED },
    })
  }
}
