import { getValueViaPath } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'

export const isSameMonthApplicant = (externalData: ExternalData) =>
  getValueViaPath<boolean>(
    externalData,
    'unemploymentApplication.data.hasApplicationInLast4Weeks',
  ) === true
