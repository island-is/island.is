import { getValueViaPath } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'

export const getSameMonthApplicantId = (externalData: ExternalData) =>
  getValueViaPath<boolean>(
    externalData,
    'unemploymentApplication.data.hasApplicationInLast4Weeks',
  ) === true
    ? getValueViaPath<string>(
        externalData,
        'unemploymentApplication.data.sameMonthApplicantId',
      ) || undefined
    : undefined

export const isSameMonthApplicant = (externalData: ExternalData) =>
  !!getSameMonthApplicantId(externalData)
