import { z } from 'zod'
import * as kennitala from 'kennitala'
import { YES } from '@island.is/application/core'
import { error } from './messages'
import { getPriceCap, requiresActiveBusiness } from '../utils'

const UserSchemaBase = z.object({
  nationalId: z
    .string()
    .refine(
      (nationalId) =>
        nationalId &&
        nationalId.length !== 0 &&
        kennitala.isValid(nationalId) &&
        (kennitala.isCompany(nationalId) ||
          kennitala.info(nationalId).age >= 18),
    ),
  name: z.string().min(1),
})

export const EnergyFundsSchema = z.object({
  approveExternalData: z.boolean().refine((v) => v),
  userInformation: UserSchemaBase,
  selectVehicle: z.object({
    plate: z.string().min(1),
    grantAmount: z.number().optional(),
    grantItemCode: z.string().optional(),
    type: z.string().optional(),
  }),
  vehicleDetails: z
    .object({
      price: z.string().min(1),
      vehicleRegistrationCode: z.string().nullish(),
    })
    .refine(
      ({ price, vehicleRegistrationCode }) => {
        const priceCap = getPriceCap(vehicleRegistrationCode)
        return priceCap === undefined || parseInt(price) <= priceCap
      },
      { params: error.priceError, path: ['price'] },
    ),
  grant: z
    .object({
      bankNumber: z.string().min(1),
      grantAmount: z.number().optional(),
      vehicleRegistrationCode: z.string().nullish(),
      confirmActiveBusiness: z.array(z.string()).optional(),
      confirmPriceDefinition: z
        .array(z.string())
        .optional()
        .refine((v) => v?.includes(YES) ?? false, {
          params: error.confirmPriceDefinitionRequired,
        }),
    })
    .refine(
      ({ vehicleRegistrationCode, confirmActiveBusiness }) =>
        !requiresActiveBusiness(vehicleRegistrationCode) ||
        (confirmActiveBusiness?.includes(YES) ?? false),
      {
        params: error.confirmActiveBusinessRequired,
        path: ['confirmActiveBusiness'],
      },
    ),
})

export type EnergyFunds = z.TypeOf<typeof EnergyFundsSchema>
