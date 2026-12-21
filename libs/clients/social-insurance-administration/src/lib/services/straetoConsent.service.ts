import { Auth, AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { type Logger, LOGGER_PROVIDER } from '@island.is/logging'
import { Inject, Injectable } from '@nestjs/common'

import { StraetoDisabilityPensionApi } from '../../../gen/fetch/v1'
import { StraetoDisabilityPensionWriteApi } from '../socialInsuranceAdministrationClient.type'

@Injectable()
export class SocialInsuranceAdministrationStraetoConsentService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly straetoApi: StraetoDisabilityPensionApi,
    private readonly straetoWriteApi: StraetoDisabilityPensionWriteApi,
  ) {}

  private straetoApiWithAuth = (user: User) =>
    this.straetoApi.withMiddleware(new AuthMiddleware(user as Auth))

  private straetoWriteApiWithAuth = (user: User) =>
    this.straetoWriteApi.withMiddleware(new AuthMiddleware(user as Auth))

  async canShareInformation(user: User): Promise<boolean> {
    const data = await this.straetoApiWithAuth(
      user,
    ).apiProtectedV1StraetoDisabilityPensionCanShareInformationToStraetoGet()
    return data.canShareInformationToStraetoReturn ?? false
  }

  async isSharingInformation(user: User): Promise<boolean> {
    const data = await this.straetoApiWithAuth(
      user,
    ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionGet()
    if (typeof data.straetoInfoSelection !== 'boolean') {
      this.logger.error('Straeto consent selection missing from response')
      throw new Error('Straeto consent selection missing from response')
    }
    return data.straetoInfoSelection
  }

  async toggleSharingInformation(user: User): Promise<void> {
    const data = await this.straetoWriteApiWithAuth(
      user,
    ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionPost()
    if (data.success !== true) {
      this.logger.error('Straeto consent toggle not confirmed by upstream', {
        success: data.success ?? null,
      })
      throw new Error('Straeto consent toggle not confirmed by upstream')
    }
  }
}
