import { Injectable } from '@nestjs/common'
import type { User } from '@island.is/auth-nest-tools'
import { UosLicensesClientService } from '@island.is/clients/uos-licenses'
import { LocaleEnum } from '@island.is/nest/graphql'
import { isDefined } from '@island.is/shared/utils'
import { mapUosLicense } from './mappers/uosLicense.mapper'
import { UosLicense } from './models/uosLicense.model'
import { UosLicenses } from './models/uosLicenses.model'
import { UosLicenseKind } from './models/enums'

@Injectable()
export class UosLicensesService {
  constructor(private readonly clientService: UosLicensesClientService) {}

  private async getAll(user: User, locale?: LocaleEnum): Promise<UosLicense[]> {
    const licenses = (await this.clientService.getLicenses(user)) ?? []
    return licenses
      .map((license) => mapUosLicense(license, locale))
      .filter(isDefined)
      .sort(
        (a, b) =>
          (b.issuedDate?.getTime() ?? 0) - (a.issuedDate?.getTime() ?? 0),
      )
  }

  async getLicenses(
    user: User,
    kind?: UosLicenseKind,
    locale?: LocaleEnum,
  ): Promise<UosLicenses> {
    const all = await this.getAll(user, locale)
    const data = kind ? all.filter((license) => license.kind === kind) : all

    return {
      data,
      totalCount: data.length,
      pageInfo: { hasNextPage: false },
    }
  }

  /**
   * Looked up in the user's own list rather than through UOS /details, which
   * takes no national id and would return any company's license.
   */
  async getLicense(
    user: User,
    id: string,
    locale?: LocaleEnum,
  ): Promise<UosLicense | null> {
    const all = await this.getAll(user, locale)
    return all.find((license) => license.id === id) ?? null
  }
}
