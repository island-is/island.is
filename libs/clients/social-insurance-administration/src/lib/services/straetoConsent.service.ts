import { Auth, AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { Injectable } from '@nestjs/common'

import { StraetoDisabilityPensionApi } from '../../../gen/fetch/v1'
import { StraetoDisabilityPensionWriteApi } from '../socialInsuranceAdministrationClient.type'

@Injectable()
export class SocialInsuranceAdministrationStraetoConsentService {
  constructor(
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
    return data.straetoInfoSelection ?? false
  }

  async toggleSharingInformation(user: User): Promise<void> {
    const data = await this.straetoWriteApiWithAuth(
      user,
    ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionPost()
    if (data.success === false) {
      throw new Error('straeto consent update failed')
    }
  }
}
