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

import { StepUpErrorCode, StepUpService } from './step-up.service'

const STEP_UP_REQUIRED_KEY = 'step-up-required'

/**
 * Passkey sessions get this data only after an electronic ID step-up, while
 * the flag is on. Goes above @UseGuards(IdsUserGuard, …), so it runs after it.
 */
export const StepUpRequired = (flag: Features) =>
  applyDecorators(
    SetMetadata(STEP_UP_REQUIRED_KEY, flag),
    UseGuards(StepUpGuard),
  )

@Injectable()
export class StepUpGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly stepUpService: StepUpService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const flag = this.reflector.getAllAndOverride<Features | undefined>(
      STEP_UP_REQUIRED_KEY,
      [context.getHandler(), context.getClass()],
    )
    if (!flag) {
      return true
    }

    const user = getRequest(context).user
    if (!user) {
      throw new UnauthorizedException()
    }

    if (
      !(await this.stepUpService.isRequired(user, flag)) ||
      (await this.stepUpService.isUnlocked(user))
    ) {
      return true
    }

    throw new GraphQLError('Confirm with electronic ID to see this.', {
      extensions: { code: StepUpErrorCode.Required },
    })
  }
}
