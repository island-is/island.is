import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import type { User } from '@island.is/auth-nest-tools'
import { NationalRegistryV3ClientService } from '@island.is/clients/national-registry-v3'
import {
  SyslumennService,
  MortgageCertificate,
  MortgageCertificateValidation,
  Person,
  PersonType,
} from '@island.is/clients/syslumenn'
import {
  Identity,
  Properties,
  RequestCorrection,
  UserProfile,
} from './mortgageCertificate.types'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'

@Injectable()
export class MortgageCertificateService {
  constructor(
    private readonly syslumennService: SyslumennService,
    private readonly nationalRegistryService: NationalRegistryV3ClientService,
    @Inject(LOGGER_PROVIDER)
    private logger: Logger,
  ) {}

  async getMortgageCertificate(
    properties: Properties[],
  ): Promise<MortgageCertificate[]> {
    return await this.syslumennService.getMortgageCertificate(properties)
  }

  async validateMortgageCertificate(
    properties: Properties[],
  ): Promise<MortgageCertificateValidation[]> {
    return await this.syslumennService.validateMortgageCertificate(properties)
  }

  async requestCorrectionOnMortgageCertificate(
    propertyNumber: string,
    identityData: Identity,
    userProfileData: UserProfile,
    user: Pick<User, 'nationalId' | 'actor'>,
  ): Promise<RequestCorrection> {
    const allowedNationalIds = [
      user.nationalId,
      ...(user.actor?.nationalId ? [user.actor.nationalId] : []),
    ]
    if (
      !identityData?.nationalId ||
      !allowedNationalIds.includes(identityData.nationalId)
    ) {
      throw new ForbiddenException(
        'Identity data does not belong to the authenticated user',
      )
    }

    let name = identityData.name
    let address = identityData.address
    try {
      const individual =
        await this.nationalRegistryService.getAllDataIndividual(
          identityData.nationalId,
          false,
          true,
        )
      if (individual?.nafn) {
        name = individual.nafn
      }
      if (individual?.heimilisfang?.husHeiti) {
        address = {
          streetAddress: individual.heimilisfang.husHeiti,
          postalCode: individual.heimilisfang.postnumer ?? '',
          city: individual.heimilisfang.poststod ?? '',
        }
      }
    } catch (error) {
      this.logger.warn(
        'Could not fetch national registry data for mortgage certificate correction',
        error,
      )
    }

    const person: Person = {
      name,
      ssn: identityData.nationalId,
      phoneNumber: userProfileData?.mobilePhoneNumber,
      email: userProfileData?.email,
      homeAddress: address?.streetAddress || '',
      postalCode: address?.postalCode || '',
      city: address?.city || '',
      signed: true,
      type: PersonType.MortgageCertificateApplicant,
    }

    const persons: Person[] = [person]

    const extraData: { [key: string]: string } = {
      propertyNumber: propertyNumber,
    }

    const uploadDataName =
      'Umsókn um lagfæringu á veðbókarvottorði frá Ísland.is'
    const uploadDataId = 'VedbokavottordVilla1.0'

    try {
      const res = await this.syslumennService.uploadData(
        persons,
        undefined,
        extraData,
        uploadDataName,
        uploadDataId,
      )

      return {
        hasSentRequest: res.success,
      }
    } catch (error) {
      this.logger.error(
        'Error sending mortgage certificate to Sýslumenn',
        error,
        propertyNumber,
        identityData,
        userProfileData,
      )
      return {
        hasSentRequest: false,
      }
    }
  }
}
