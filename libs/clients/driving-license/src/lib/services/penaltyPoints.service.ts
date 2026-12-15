import { Injectable } from '@nestjs/common'
import {
  ApiV5,
  DRIVING_LICENSE_API_VERSION_V5,
  DtoV5DeprivationDto,
  DtoV5PenaltyPointDetailDto,
} from '../../v5'
import { User } from '@island.is/auth-nest-tools'
import { handle204 } from '@island.is/clients/middlewares'

@Injectable()
export class PenaltyPointsClientService {
  constructor(private readonly api: ApiV5) {}

  parseJwtToken = (user: User) => user.authorization.slice(7)

  public async penaltyPointsDrivingLicenseApplicationIsBelowThreshold(
    user: User,
  ): Promise<boolean | undefined> {
    const result = await handle204(
      this.api.apiDrivinglicenseV5PenaltypointsGetRaw({
        apiVersion: DRIVING_LICENSE_API_VERSION_V5,
        apiVersion2: DRIVING_LICENSE_API_VERSION_V5,
        jwttoken: this.parseJwtToken(user),
      }),
    )

    return result?.ok
  }

  public async deprivations(user: User): Promise<Array<DtoV5DeprivationDto>> {
    return this.api.apiDrivinglicenseV5DeprivationsGet({
      apiVersion: DRIVING_LICENSE_API_VERSION_V5,
      apiVersion2: DRIVING_LICENSE_API_VERSION_V5,
      jwttoken: this.parseJwtToken(user),
    })
  }

  public async penaltyPointDetails(
    user: User,
  ): Promise<Array<DtoV5PenaltyPointDetailDto>> {
    return this.api.apiDrivinglicenseV5PenaltypointsDetailsGet({
      apiVersion: DRIVING_LICENSE_API_VERSION_V5,
      apiVersion2: DRIVING_LICENSE_API_VERSION_V5,
      jwttoken: this.parseJwtToken(user),
    })
  }
}
