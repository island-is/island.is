import { createApplication } from '@island.is/application/testing'
import { ApplicationTypes, FormValue } from '@island.is/application/types'
import { createCurrentUser } from '@island.is/testing/fixtures'
import type { EnergyFundsClientService } from '@island.is/clients/energy-funds'
import type { VehicleSearchApi } from '@island.is/clients/vehicles'
import type { Logger } from '@island.is/logging'
import { TemplateApiError } from '@island.is/nest/problem'
import type { TemplateApiModuleActionProps } from '../../../types'
import { EnergyFundsService } from './energy-funds.service'

const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
}

const mockVehiclesApi = {
  withMiddleware: jest.fn(),
  basicVehicleInformationGet: jest.fn(),
  currentvehicleswithmileageandinspGet: jest.fn(),
  currentVehiclesGet: jest.fn(),
}

const mockEnergyFundsClientService = {
  submitEnergyFundsApplication: jest.fn(),
  getCatalogValueForVehicle: jest.fn(),
  checkVehicleSubsidyAvilability: jest.fn(),
}

const createActionProps = (
  price: string,
  vehicleRegistrationCode: string,
  grant?: FormValue,
): TemplateApiModuleActionProps => ({
  application: createApplication({
    typeId: ApplicationTypes.ENERGY_FUNDS,
    answers: {
      selectVehicle: {
        plate: 'AB123',
        grantAmount: 400000,
        grantItemCode: 'ITEM1',
      },
      vehicleDetails: { price },
      ...(grant ? { grant } : {}),
    },
    externalData: {
      currentVehicles: {
        data: {
          totalRecords: 1,
          vehicles: [
            {
              permno: 'AB123',
              vin: 'VIN123',
              make: 'Test',
              vehicleRegistrationCode,
              newRegistrationDate: '2026-10-01',
              firstRegistrationDate: '2026-10-01',
            },
          ],
        },
        date: new Date(),
        status: 'success',
      },
    },
  }),
  auth: createCurrentUser(),
  currentUserLocale: 'is',
})

describe('EnergyFundsService', () => {
  let service: EnergyFundsService

  beforeEach(() => {
    jest.clearAllMocks()
    mockVehiclesApi.withMiddleware.mockReturnValue(mockVehiclesApi)
    service = new EnergyFundsService(
      mockLogger as unknown as Logger,
      mockEnergyFundsClientService as unknown as EnergyFundsClientService,
      mockVehiclesApi as unknown as VehicleSearchApi,
    )
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('getCurrentVehiclesWithDetails', () => {
    const props = () => createActionProps('0', '')

    const mockCounts = (total: number, mileageRequired: number) =>
      mockVehiclesApi.currentvehicleswithmileageandinspGet.mockImplementation(
        async ({ onlyMileageRequiredVehicles }) => ({
          totalRecords: onlyMileageRequiredVehicles ? mileageRequired : total,
        }),
      )

    const expectNoElectricVehicles = (result: Promise<unknown>) =>
      expect(result).rejects.toMatchObject({
        problem: {
          errorReason: {
            summary: {
              id: 'application.system:core.fetch.data.electricVehicleListEmptyOwner',
            },
          },
        },
      })

    it('lists an electric truck even when it is not flagged as mileage-required', async () => {
      mockCounts(2, 0)
      mockVehiclesApi.currentVehiclesGet.mockResolvedValue([
        {
          permno: 'AB123',
          vin: 'VIN1',
          fuelCode: '3',
          vehicleRegistrationCode: 'N2',
        },
        {
          permno: 'CD456',
          vin: 'VIN2',
          fuelCode: '1',
          vehicleRegistrationCode: 'M1',
        },
      ])
      mockVehiclesApi.basicVehicleInformationGet.mockResolvedValue({
        euGroup: 'N2',
        newregdate: new Date('2027-01-15T00:00:00Z'),
        technical: { mass: { massladen: 5000 } },
      })
      mockEnergyFundsClientService.getCatalogValueForVehicle.mockResolvedValue([
        { priceAmount: 500000, itemCode: 'N2ITEM' },
      ])
      mockEnergyFundsClientService.checkVehicleSubsidyAvilability.mockResolvedValue(
        false,
      )

      const result = await service.getCurrentVehiclesWithDetails(props())

      expect(result.vehicles).toEqual([
        expect.objectContaining({ permno: 'AB123', vehicleGrant: 500000 }),
      ])
    })

    it('rejects an owner of 20 vehicles or fewer with no electric vehicle', async () => {
      mockCounts(1, 0)
      mockVehiclesApi.currentVehiclesGet.mockResolvedValue([
        {
          permno: 'CD456',
          vin: 'VIN2',
          fuelCode: '1',
          vehicleRegistrationCode: 'M1',
        },
      ])

      await expectNoElectricVehicles(
        service.getCurrentVehiclesWithDetails(props()),
      )
    })

    it('rejects an owner of more than 20 vehicles with none flagged as mileage-required', async () => {
      mockCounts(25, 0)

      await expectNoElectricVehicles(
        service.getCurrentVehiclesWithDetails(props()),
      )
      expect(mockVehiclesApi.currentVehiclesGet).not.toHaveBeenCalled()
    })

    it('sends an owner of more than 20 vehicles to the plate search', async () => {
      mockCounts(25, 3)

      await expect(
        service.getCurrentVehiclesWithDetails(props()),
      ).resolves.toEqual({ totalRecords: 25, vehicles: [] })
    })
  })

  describe('submitApplication price cap', () => {
    const submit = ({
      price,
      euGroup,
      savedCategory = euGroup ?? '',
      confirmActiveBusiness = ['yes'],
    }: {
      price: string
      euGroup?: string
      savedCategory?: string
      confirmActiveBusiness?: string[]
    }) => {
      const props = createActionProps(price, savedCategory, {
        confirmActiveBusiness,
      })
      mockVehiclesApi.basicVehicleInformationGet.mockResolvedValue({
        euGroup,
        owners: [{ persidno: props.auth.nationalId }],
      })
      return service.submitApplication(props)
    }

    const expectSentWith = (vehicleGroup: string) =>
      expect(
        mockEnergyFundsClientService.submitEnergyFundsApplication,
      ).toHaveBeenCalledWith(expect.anything(), {
        subsidyInput: expect.objectContaining({
          vehicleGroup,
          purchasePrice: 9000000,
        }),
      })

    it('rejects a passenger car over 8M from 1 November 2026 and names the cap', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-01T08:00:00Z'))

      const result = submit({ price: '9000000', euGroup: 'M1' })

      await expect(result).rejects.toBeInstanceOf(TemplateApiError)
      await expect(result).rejects.toMatchObject({
        problem: {
          errorReason: { summary: { values: { priceCap: '8.000.000 kr.' } } },
        },
      })
      expect(
        mockEnergyFundsClientService.submitEnergyFundsApplication,
      ).not.toHaveBeenCalled()
    })

    it('sends a passenger car over 8M before 1 November 2026', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-10-31T23:00:00Z'))

      await submit({ price: '9000000', euGroup: 'M1' })

      expectSentWith('M1')
    })

    it('sends a van over 8M from 1 November 2026', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-01T08:00:00Z'))

      await submit({ price: '9000000', euGroup: 'N1' })

      expectSentWith('N1')
    })

    it('rejects a van when active business is not confirmed', async () => {
      const result = submit({
        price: '9000000',
        euGroup: 'N1',
        confirmActiveBusiness: [],
      })

      await expect(result).rejects.toMatchObject({
        problem: {
          errorReason: {
            summary: {
              id: 'ef.application:error.confirmActiveBusinessRequired',
            },
          },
        },
      })
    })

    it('sends a passenger car without the active business confirmation', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-10-31T23:00:00Z'))

      await submit({
        price: '9000000',
        euGroup: 'M1',
        confirmActiveBusiness: [],
      })

      expectSentWith('M1')
    })

    it('uses the category from Samgöngustofa for both the cap and FJS', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-01T08:00:00Z'))

      await submit({ price: '9000000', euGroup: 'N1', savedCategory: 'M1' })

      expectSentWith('N1')
    })

    it('falls back to the saved category when Samgöngustofa returns none', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-11-01T08:00:00Z'))

      await expect(
        submit({ price: '9000000', savedCategory: 'M1' }),
      ).rejects.toBeInstanceOf(TemplateApiError)
    })
  })

  describe('submitApplication N2 trucks', () => {
    const submit = ({
      massladen = 5000,
      newregdate = new Date('2027-01-15T00:00:00Z'),
      firstregdate = newregdate,
      confirmActiveBusiness = ['yes'],
      price = '25000000',
    }: {
      massladen?: number | null
      newregdate?: Date
      firstregdate?: Date
      confirmActiveBusiness?: string[]
      price?: string
    } = {}) => {
      const props = createActionProps(price, 'N2', {
        confirmActiveBusiness,
      })
      mockVehiclesApi.basicVehicleInformationGet.mockResolvedValue({
        euGroup: 'N2',
        newregdate,
        firstregdate,
        technical: { mass: { massladen } },
        owners: [{ persidno: props.auth.nationalId }],
      })
      return service.submitApplication(props)
    }

    const expectRejectedWith = async (
      result: Promise<void>,
      summaryId: string,
    ) => {
      await expect(result).rejects.toBeInstanceOf(TemplateApiError)
      await expect(result).rejects.toMatchObject({
        problem: { errorReason: { summary: { id: summaryId } } },
      })
      expect(
        mockEnergyFundsClientService.submitEnergyFundsApplication,
      ).not.toHaveBeenCalled()
    }

    it('sends an eligible N2 truck with no price cap', async () => {
      await submit()

      expect(
        mockEnergyFundsClientService.submitEnergyFundsApplication,
      ).toHaveBeenCalledWith(expect.anything(), {
        subsidyInput: expect.objectContaining({
          vehicleGroup: 'N2',
          purchasePrice: 25000000,
        }),
      })
    })

    it('refers a truck of 7,000 kg or more to the fund', async () => {
      await expectRejectedWith(
        submit({ massladen: 7000 }),
        'ef.application:error.truckTooHeavy',
      )
    })

    it('sends a truck of 3,500 kg or less', async () => {
      await submit({ massladen: 3000 })

      expect(
        mockEnergyFundsClientService.submitEnergyFundsApplication,
      ).toHaveBeenCalled()
    })

    it('rejects a truck with no registered weight', async () => {
      await expectRejectedWith(
        submit({ massladen: null }),
        'ef.application:error.truckNotEligible',
      )
    })

    it('rejects a truck registered in Iceland before 1 January 2027', async () => {
      await expectRejectedWith(
        submit({ newregdate: new Date('2026-12-31T12:00:00Z') }),
        'ef.application:error.truckNotEligible',
      )
    })

    it('sends a truck first registered abroad in 2026 and in Iceland in 2027', async () => {
      await submit({ firstregdate: new Date('2026-12-01T00:00:00Z') })

      expect(
        mockEnergyFundsClientService.submitEnergyFundsApplication,
      ).toHaveBeenCalled()
    })

    it('rejects a truck when active business is not confirmed', async () => {
      await expectRejectedWith(
        submit({ confirmActiveBusiness: [] }),
        'ef.application:error.confirmActiveBusinessRequired',
      )
    })
  })
})
