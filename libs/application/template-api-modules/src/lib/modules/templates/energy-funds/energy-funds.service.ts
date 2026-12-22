import { Inject, Injectable } from '@nestjs/common'
import { TemplateApiModuleActionProps } from '../../../types'
import { BaseTemplateApiService } from '../../base-template-api.service'
import { ApplicationTypes } from '@island.is/application/types'
import {
  EnergyFundsAnswers,
  error as errorMessages,
  formatIsk,
  getPriceCap,
} from '@island.is/application/templates/energy-funds'
import { VehicleMiniDto, VehicleSearchApi } from '@island.is/clients/vehicles'
import { TemplateApiError } from '@island.is/nest/problem'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { Auth, AuthMiddleware, User } from '@island.is/auth-nest-tools'
import {
  YES,
  coreErrorMessages,
  getValueViaPath,
} from '@island.is/application/core'
import {
  EnergyFundsClientService,
  N2Ineligibility,
  getN2Ineligibility,
  isTruckN2,
  requiresActiveBusiness,
} from '@island.is/clients/energy-funds'
import format from 'date-fns/format'
import { VehiclesCurrentVehicle, VehiclesWithTotalCount } from './types'

@Injectable()
export class EnergyFundsService extends BaseTemplateApiService {
  constructor(
    @Inject(LOGGER_PROVIDER) private logger: Logger,
    private readonly energyFundsClientService: EnergyFundsClientService,
    private readonly vehiclesApi: VehicleSearchApi,
  ) {
    super(ApplicationTypes.ENERGY_FUNDS)
  }

  private vehiclesApiWithAuth(auth: Auth) {
    return this.vehiclesApi.withMiddleware(new AuthMiddleware(auth))
  }

  private async isEligibleUnlessTruckN2(auth: Auth, vehicle: VehicleMiniDto) {
    if (!isTruckN2(vehicle.vehicleRegistrationCode)) {
      return true
    }
    let details
    try {
      details = await this.vehiclesApiWithAuth(auth).basicVehicleInformationGet(
        {
          clientPersidno: auth.nationalId,
          vin: vehicle.vin || '',
        },
      )
    } catch (error) {
      this.logger.warn('Failed to fetch N2 vehicle information', error)
      return false
    }
    return !getN2Ineligibility({
      vehicleGroup: details.euGroup || vehicle.vehicleRegistrationCode,
      permittedMass: details.technical?.mass?.massladen,
      registrationDate: details.newregdate || vehicle.newRegistrationDate,
    })
  }

  async getCurrentVehiclesWithDetails({ auth }: TemplateApiModuleActionProps) {
    const totalCount =
      (
        await this.vehiclesApiWithAuth(
          auth,
        ).currentvehicleswithmileageandinspGet({
          showOwned: true,
          showCoowned: false,
          showOperated: false,
          page: 1,
          pageSize: 1,
          onlyMileageRequiredVehicles: false,
        })
      ).totalRecords || 0

    if (totalCount && totalCount > 20) {
      const electricCount =
        (
          await this.vehiclesApiWithAuth(
            auth,
          ).currentvehicleswithmileageandinspGet({
            showOwned: true,
            showCoowned: false,
            showOperated: false,
            page: 1,
            pageSize: 1,
            onlyMileageRequiredVehicles: true,
          })
        ).totalRecords || 0

      if (electricCount === 0) {
        throw new TemplateApiError(
          {
            title: coreErrorMessages.electricVehicleListEmptyOwner,
            summary: coreErrorMessages.electricVehicleListEmptyOwner,
          },
          400,
        )
      }
      return {
        totalRecords: totalCount,
        vehicles: [],
      }
    }
    const results = await this.vehiclesApiWithAuth(auth).currentVehiclesGet({
      persidNo: auth.nationalId,
      showOwned: true,
      showCoowned: false,
      showOperated: false,
    })

    let onlyElectricVehicles: Array<VehiclesCurrentVehicle> = []
    onlyElectricVehicles = results.filter(
      (x) => x.fuelCode && parseInt(x.fuelCode) === 3,
    )

    let onlyElectricVehiclesWithGrant = undefined

    if (onlyElectricVehicles.length < 6) {
      const withGrant = await Promise.all(
        onlyElectricVehicles.map(async (vehicle: VehicleMiniDto) => {
          if (!(await this.isEligibleUnlessTruckN2(auth, vehicle))) {
            return { ...vehicle, vehicleGrant: undefined }
          }
          const vehicleGrant =
            await this.energyFundsClientService.getCatalogValueForVehicle(
              auth,
              vehicle,
            )
          return {
            ...vehicle,
            vehicleGrant: vehicleGrant[0]?.priceAmount,
            vehicleGrantItemCode: vehicleGrant[0]?.itemCode,
          }
        }),
      )
      onlyElectricVehiclesWithGrant = withGrant.filter(
        (x) => x.vehicleGrant !== undefined,
      )
    } else {
      onlyElectricVehiclesWithGrant = onlyElectricVehicles
    }

    // Validate that user has at least 1 vehicle that fulfills requirements
    if (
      !onlyElectricVehiclesWithGrant ||
      !onlyElectricVehiclesWithGrant.length
    ) {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.electricVehicleListEmptyOwner,
          summary: coreErrorMessages.electricVehicleListEmptyOwner,
        },
        400,
      )
    }

    return {
      vehicles: await Promise.all(
        onlyElectricVehiclesWithGrant?.map(async (vehicle) => {
          let hasReceivedSubsidy: boolean | undefined

          // Only validate if fewer than 6 items
          if (onlyElectricVehiclesWithGrant.length < 6) {
            // Get subsidy status
            hasReceivedSubsidy =
              await this.energyFundsClientService.checkVehicleSubsidyAvilability(
                auth,
                vehicle.vin || '',
              )
          }

          return {
            permno: vehicle.permno,
            vin: vehicle.vin,
            make: vehicle.make,
            color: vehicle.color,
            role: vehicle.role,
            firstRegistrationDate: vehicle.firstRegistrationDate,
            newRegistrationDate: vehicle.newRegistrationDate,
            fuelCode: vehicle.fuelCode,
            vehicleRegistrationCode: vehicle.vehicleRegistrationCode,
            importCode: vehicle.importCode,
            vehicleGrant: vehicle.vehicleGrant,
            vehicleGrantItemCode: vehicle.vehicleGrantItemCode,
            hasReceivedSubsidy: hasReceivedSubsidy,
          }
        }),
      ),
      totalRecords: onlyElectricVehiclesWithGrant.length,
    }
  }

  async submitApplication({
    auth,
    application,
  }: TemplateApiModuleActionProps): Promise<void> {
    const applicationAnswers = application.answers as EnergyFundsAnswers
    const currentVehicleList = application.externalData?.currentVehicles
      ?.data as VehiclesWithTotalCount

    const currentvehicleDetails = getValueViaPath<boolean | undefined>(
      application.answers,
      'selectVehicle.findVehicle',
    )
      ? (getValueViaPath(
          application.answers,
          'selectVehicle',
        ) as VehiclesCurrentVehicle)
      : currentVehicleList?.vehicles?.find(
          (x) => x.permno === applicationAnswers.selectVehicle.plate,
        ) || undefined
    let vehicleApiDetails
    try {
      vehicleApiDetails = await this.vehiclesApiWithAuth(
        auth,
      ).basicVehicleInformationGet({
        clientPersidno: auth.nationalId,
        vin: currentvehicleDetails?.vin || '',
      })
    } catch (error) {
      this.logger.error('Failed to fetch vehicle information on submit', error)
      throw new TemplateApiError(
        {
          title: coreErrorMessages.applicationSubmitFailed,
          summary: coreErrorMessages.applicationSubmitFailed,
        },
        400,
      )
    }

    if (
      !vehicleApiDetails.owners?.find((x) => x.persidno === auth.nationalId)
    ) {
      throw new TemplateApiError(
        {
          title: coreErrorMessages.vehicleNotOwner,
          summary: coreErrorMessages.vehicleNotOwner,
        },
        400,
      )
    }

    const purchasePrice =
      (applicationAnswers?.vehicleDetails.price &&
        parseInt(applicationAnswers?.vehicleDetails.price)) ||
      0
    const vehicleGroup =
      vehicleApiDetails.euGroup ||
      currentvehicleDetails?.vehicleRegistrationCode ||
      ''
    const n2Ineligibility = getN2Ineligibility({
      vehicleGroup,
      permittedMass: vehicleApiDetails.technical?.mass?.massladen,
      registrationDate:
        vehicleApiDetails.newregdate ||
        currentvehicleDetails?.newRegistrationDate,
    })

    if (n2Ineligibility) {
      throw new TemplateApiError(
        {
          title: errorMessages.submitApplicationError,
          summary:
            n2Ineligibility === N2Ineligibility.TOO_HEAVY
              ? errorMessages.truckTooHeavy
              : errorMessages.truckNotEligible,
        },
        400,
      )
    }

    if (
      requiresActiveBusiness(vehicleGroup) &&
      !applicationAnswers?.grant?.confirmActiveBusiness?.includes(YES)
    ) {
      throw new TemplateApiError(
        {
          title: errorMessages.submitApplicationError,
          summary: errorMessages.confirmActiveBusinessRequired,
        },
        400,
      )
    }

    const priceCap = getPriceCap(vehicleGroup)

    if (priceCap !== undefined && purchasePrice > priceCap) {
      throw new TemplateApiError(
        {
          title: errorMessages.submitApplicationError,
          summary: {
            ...errorMessages.priceCapExceeded,
            values: { priceCap: formatIsk(priceCap) },
          },
        },
        400,
      )
    }

    const answers = {
      nationalId: auth.nationalId,
      vIN: currentvehicleDetails?.vin || '',
      carNumber: applicationAnswers?.selectVehicle.plate,
      carType: (currentvehicleDetails && currentvehicleDetails.make) || '',
      itemcode: applicationAnswers?.selectVehicle.grantItemCode || '',
      vehicleGroup,
      purchasePrice,
      registrationDate: currentvehicleDetails
        ? format(
            new Date(currentvehicleDetails.newRegistrationDate || ''),
            'yyyy-MM-dd',
          )
        : '',
      firstRegDate: currentvehicleDetails
        ? format(
            new Date(currentvehicleDetails.firstRegistrationDate || ''),
            'yyyy-MM-dd',
          )
        : '',
      subsidyAmount: applicationAnswers?.selectVehicle.grantAmount || 0,
    }

    await this.energyFundsClientService.submitEnergyFundsApplication(auth, {
      subsidyInput: answers,
    })
  }
}
