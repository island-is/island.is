import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common'

import { getLatestAppealVerdict } from '../getLatestAppealVerdict'

@Injectable()
export class DefendantAppealVerdictExistsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest()

    // The defendant is populated by an earlier guard to access the appeal verdict
    const defendant = request.defendant
    if (!defendant) {
      throw new BadRequestException('Missing defendant')
    }

    const appealVerdict = getLatestAppealVerdict(defendant.appealVerdicts)

    if (!appealVerdict) {
      throw new NotFoundException(`Defendant is missing appeal verdict`)
    }

    // Only the latest appeal verdict is relevant
    request.appealVerdict = appealVerdict
    return true
  }
}
