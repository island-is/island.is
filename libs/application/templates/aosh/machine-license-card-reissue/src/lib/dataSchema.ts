import { z } from 'zod'
import { applicantInformationSchema } from '@island.is/application/ui-forms'
import { postalCodes } from '@island.is/shared/utils'
import { AddressDeliveryType } from '../utils/constants'

export const CardDeliverySchema = z
  .object({
    type: z.nativeEnum(AddressDeliveryType),
    address: z.string().optional(),
    // The select resets a cleared value that is not an option to null
    postalCode: z.string().nullish(),
    recipient: z.string().optional(),
  })
  .refine(
    ({ type, address }) =>
      type !== AddressDeliveryType.OTHER || !!address?.trim(),
    { path: ['address'] },
  )
  .refine(
    ({ type, postalCode }) =>
      type !== AddressDeliveryType.OTHER ||
      postalCodes.includes(Number(postalCode)),
    { path: ['postalCode'] },
  )

export const MachineLicenseCardReissueAnswersSchema = z.object({
  approveExternalData: z.boolean().refine((v) => v),
  applicant: applicantInformationSchema({ phoneRequired: true }),
  cardDelivery: CardDeliverySchema,
})

export type MachineLicenseCardReissueAnswers = z.TypeOf<
  typeof MachineLicenseCardReissueAnswersSchema
>
export type ApplicantAnswers = MachineLicenseCardReissueAnswers['applicant']
export type CardDeliveryAnswers = z.TypeOf<typeof CardDeliverySchema>
