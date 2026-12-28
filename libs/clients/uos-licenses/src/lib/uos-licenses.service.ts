import { Injectable } from '@nestjs/common'
import { Auth, withAuthContext } from '@island.is/auth-nest-tools'
import { CodeOwners } from '@island.is/shared/constants'
import { CodeOwner } from '@island.is/nest/core'
import { dataOr404Null } from '@island.is/clients/middlewares'
import { License, licensesByNationalId } from '../../gen/fetch'

@Injectable()
@CodeOwner(CodeOwners.Deloitte)
export class UosLicensesClientService {
  /**
   * All licenses and registrations (including inactive ones) issued to the
   * authenticated subject (the company when logged in on its behalf).
   */
  public async getLicenses(auth: Auth): Promise<Array<License> | null> {
    const response = await dataOr404Null(
      withAuthContext(auth, () =>
        licensesByNationalId({
          headers: {
            'X-Query-National-Id': auth.nationalId ?? '',
            ...(auth.actor?.nationalId && {
              'X-Query-Actor-National-Id': auth.actor.nationalId,
            }),
          },
        }),
      ),
    )
    return response?.data ?? null
  }
}
