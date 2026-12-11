import { Injectable } from '@nestjs/common'

import { Auth, AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { MeAppLoginsApi } from '@island.is/clients/auth/delegation-api'

import { AppLogin } from '../models/appLogin.model'

@Injectable()
export class AppLoginService {
  constructor(private readonly meAppLoginsApi: MeAppLoginsApi) {}

  private meAppLoginsApiWithAuth(auth: Auth): MeAppLoginsApi {
    return this.meAppLoginsApi.withMiddleware(new AuthMiddleware(auth))
  }

  async getAppLogins(user: User): Promise<AppLogin[]> {
    const { data } = await this.meAppLoginsApiWithAuth(
      user,
    ).meAppLoginsControllerFindAll()
    return data
  }

  async removeAppLogin(user: User, id: string): Promise<boolean> {
    await this.meAppLoginsApiWithAuth(user).meAppLoginsControllerDelete({ id })

    return true
  }
}
