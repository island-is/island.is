import { Injectable } from '@nestjs/common'
import { ApplicationTypes, ExternalData } from '@island.is/application/types'
import { Auth, AuthMiddleware } from '@island.is/auth-nest-tools'
import { HomeApi } from '@island.is/clients/hms-rental-agreement'
import {
  applicationAnswers,
  draftAnswers,
  isRentalPeriodStartDateTooFarAhead,
  messages,
} from '@island.is/application/templates/hms/rental-agreement'
import { TemplateApiError } from '@island.is/nest/problem'
import { TemplateApiModuleActionProps } from '../../../../types'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { mapRentalApplicationData } from './utils/mapRentalApplicationData'
import { mapDraftToContractDraftRequest } from './utils/mapDraftToContractDraftRequest'
import {
  fetchFinancialIndexationForMonths,
  listOfLastMonths,
  FinancialIndexationEntry,
  errorMapper,
} from './utils/utils'

@Injectable()
export class RentalAgreementService extends BaseTemplateApiService {
  constructor(private readonly homeApi: HomeApi) {
    super(ApplicationTypes.RENTAL_AGREEMENT)
  }

  private homeApiWithAuth(auth: Auth) {
    return this.homeApi.withMiddleware(new AuthMiddleware(auth))
  }

  async consumerIndex(): Promise<FinancialIndexationEntry[]> {
    const months = listOfLastMonths()

    return await fetchFinancialIndexationForMonths(months)
  }

  // The data schema only sees the answers sent in each request, so the start
  // date is checked again against the stored index data before HMS gets it.
  private assertStartDateHasPublishedIndex(
    startDate: string | undefined,
    externalData: ExternalData,
  ) {
    if (isRentalPeriodStartDateTooFarAhead(startDate, externalData)) {
      throw new TemplateApiError(
        {
          title: messages.errorMessages.startDateTooFarInFuture,
          summary: messages.errorMessages.startDateTooFarInFutureSummary,
        },
        400,
      )
    }
  }

  async sendDraft({
    application,
    currentUserLocale,
    auth,
  }: TemplateApiModuleActionProps) {
    const { id, answers, externalData } = application

    const mappedAnswers = applicationAnswers(answers)

    this.assertStartDateHasPublishedIndex(mappedAnswers.startDate, externalData)

    const draftRequest = draftAnswers(mappedAnswers, id, currentUserLocale)

    return await this.homeApiWithAuth(auth).contractSendDraftPost({
      contractDraftRequest: mapDraftToContractDraftRequest(draftRequest),
    })
  }

  async submitApplicationToHmsRentalService({
    application,
    auth,
  }: TemplateApiModuleActionProps) {
    const { id, applicant, answers, externalData } = application

    const mappedAnswers = applicationAnswers(answers)

    this.assertStartDateHasPublishedIndex(mappedAnswers.startDate, externalData)

    const leaseApplication = mapRentalApplicationData(
      id,
      applicant,
      mappedAnswers,
    )

    return await this.homeApiWithAuth(auth)
      .contractPost({ leaseApplication })
      .catch((error) => {
        const errorMessage = `Error sending application ${id} to HMS Rental Service`
        console.error(errorMessage, error)

        const mappedError = errorMapper(error)

        throw mappedError
      })
  }
}
