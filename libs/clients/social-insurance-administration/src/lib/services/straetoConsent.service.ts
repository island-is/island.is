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
    if (typeof data.canShareInformationToStraetoReturn !== 'boolean') {
      throw new Error('Straeto consent eligibility missing from response')
    }
    return data.canShareInformationToStraetoReturn
  }

  async isSharingInformation(user: User): Promise<boolean> {
    const data = await this.straetoApiWithAuth(
      user,
    ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionGet()
    if (typeof data.straetoInfoSelection !== 'boolean') {
      throw new Error('Straeto consent selection missing from response')
    }
    return data.straetoInfoSelection
  }

  async toggleSharingInformation(user: User): Promise<void> {
    const data = await this.straetoWriteApiWithAuth(
      user,
    ).apiProtectedV1StraetoDisabilityPensionStraetoInfoSelectionPost()
    if (data.success !== true) {
      throw new Error('Straeto consent toggle not confirmed by upstream')
    }
  }
}
