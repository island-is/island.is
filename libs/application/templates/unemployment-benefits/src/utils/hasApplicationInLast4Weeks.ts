import { getValueViaPath } from '@island.is/application/core'
import { ExternalData } from '@island.is/application/types'

export const hasApplicationInLast4Weeks = (externalData: ExternalData) =>
  getValueViaPath<boolean>(
    externalData,
    'unemploymentApplication.data.hasApplicationInLast4Weeks',
  ) === true
