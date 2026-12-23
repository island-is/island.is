import { Auth, AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { withCodeOwner } from '@island.is/infra-tracing'
import { type Logger, LOGGER_PROVIDER } from '@island.is/logging'
import { CodeOwners } from '@island.is/shared/constants'
import { Inject, Injectable } from '@nestjs/common'

import { StraetoDisabilityPensionApi } from '../../../gen/fetch/v1'
import { StraetoDisabilityPensionWriteApi } from '../socialInsuranceAdministrationClient.type'

@Injectable()
export class SocialInsuranceAdministrationStraetoConsentService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly straetoApi: StraetoDisabilityPensionApi,
    private readonly straetoWriteApi: StraetoDisabilityPensionWriteApi,
  ) {
    this.logger = logger.child({
      context: 'SocialInsuranceAdministrationStraetoConsentService',
    })
  }

  private straetoApiWithAuth = (user: User) =>
    this.straetoApi.withMiddleware(new AuthMiddleware(user as Auth))

  private straetoWriteApiWithAuth = (user: User) =>
    this.straetoWriteApi.withMiddleware(new AuthMiddleware(user as Auth))

  canShareInformation(user: User): Promise<boolean> {
    return withCodeOwner(CodeOwners.Hugsmidjan, async () => {
      const data = await this.straetoApiWithAuth(
        user,
      ).apiProtectedV1StraetoDisabilityPensionCanShareInformationToStraetoGet()
      if (typeof data.canShareInformationToStraetoReturn !== 'boolean') {
        this.logger.error('Straeto consent eligibility missing from response', {
          type: typeof data.canShareInformationToStraetoReturn,
        })
        throw new Error('Straeto consent eligibility missing from response')
      }
      return data.canShareInformationToStraetoReturn
    })
  }

  isSharingInformation(user: User): Promise<boolean> {
    return withCodeOwner(CodeOwners.Hugsmidjan, async () => {
      const data = await this.straetoApiWithAuth(
        user,
      ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionGet()
      if (typeof data.straetoInfoSelection !== 'boolean') {
        this.logger.error('Straeto consent selection missing from response', {
          type: typeof data.straetoInfoSelection,
        })
        throw new Error('Straeto consent selection missing from response')
      }
      return data.straetoInfoSelection
    })
  }

  toggleSharingInformation(user: User): Promise<void> {
    return withCodeOwner(CodeOwners.Hugsmidjan, async () => {
      const data = await this.straetoWriteApiWithAuth(
        user,
      ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionPost()
      if (data.success !== true) {
        this.logger.error('Straeto consent toggle not confirmed by upstream', {
          success: data.success ?? null,
        })
        throw new Error('Straeto consent toggle not confirmed by upstream')
      }
    })
  }
}
