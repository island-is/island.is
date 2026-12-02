import { Inject, Injectable } from '@nestjs/common'
import { ApplicationTypes } from '@island.is/application/types'
import {
  buildSubmissionPayload,
  errorMessages,
  getHomeLodgingYear,
  getReportingYears,
  getSubmissionIssue,
  HomeLodging,
  OvernightStaySubmissionResponse,
  SubmissionIssue,
} from '@island.is/application/templates/district-commissioners/overnight-stays-registration'
import {
  DistrictCommissionersHomeLodgingsService,
  HomeLodgingDto,
} from '@island.is/clients/district-commissioners-home-lodgings'
import { User } from '@island.is/auth-nest-tools'
import { LOGGER_PROVIDER } from '@island.is/logging'
import type { Logger } from '@island.is/logging'
import { TemplateApiError } from '@island.is/nest/problem'
import type { MessageDescriptor } from 'react-intl'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { TemplateApiModuleActionProps } from '../../../../types'

const toHomeLodging = (homeLodging: HomeLodgingDto): HomeLodging => ({
  ...homeLodging,
  years: [...homeLodging.years].sort((a, b) => b.year - a.year),
})

const submissionIssueSummaries: Record<SubmissionIssue, MessageDescriptor> = {
  noVisits: errorMessages.noVisitsSummary,
  visitsOutsideYear: errorMessages.visitsOutsideYearSummary,
  missingAmounts: errorMessages.missingAmountsSummary,
}

@Injectable()
export class OvernightStaysRegistrationService extends BaseTemplateApiService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly homeLodgingsService: DistrictCommissionersHomeLodgingsService,
  ) {
    super(ApplicationTypes.OVERNIGHT_STAYS_REGISTRATION)
  }

  private async fetchHomeLodgings(auth: User): Promise<HomeLodging[]> {
    try {
      const homeLodgings = await this.homeLodgingsService.getHomeLodgings(auth)
      return homeLodgings.map(toHomeLodging)
    } catch (error) {
      this.logger.error('Failed to fetch home lodgings from Sýslumenn', {
        error,
      })
      throw new TemplateApiError(
        {
          title: errorMessages.homeLodgingsFetchFailedTitle,
          summary: errorMessages.homeLodgingsFetchFailedSummary,
        },
        500,
      )
    }
  }

  async getHomeLodgings({
    auth,
  }: TemplateApiModuleActionProps): Promise<HomeLodging[]> {
    const homeLodgings = await this.fetchHomeLodgings(auth)

    if (homeLodgings.length === 0) {
      throw new TemplateApiError(
        {
          title: errorMessages.noHomeLodgingsTitle,
          summary: errorMessages.noHomeLodgingsSummary,
        },
        400,
      )
    }

    // The year select only offers years listed by a lodging and disables the
    // ones already returned, so without an open year the applicant would get
    // past this step and be stuck on a select with nothing to choose.
    const reportingYears = getReportingYears(homeLodgings)

    if (reportingYears.length === 0) {
      throw new TemplateApiError(
        {
          title: errorMessages.noReportingYearsTitle,
          summary: errorMessages.noReportingYearsSummary,
        },
        400,
      )
    }

    if (reportingYears.every(({ allReturned }) => allReturned)) {
      throw new TemplateApiError(
        {
          title: errorMessages.allYearsReturnedTitle,
          summary: errorMessages.allYearsReturnedSummary,
        },
        400,
      )
    }

    return homeLodgings
  }

  async submitApplication({
    application,
    auth,
  }: TemplateApiModuleActionProps): Promise<OvernightStaySubmissionResponse> {
    const submission = buildSubmissionPayload(application)
    const homeLodging = (await this.fetchHomeLodgings(auth)).find(
      (item) => item.id === submission.homeLodgingId,
    )
    const reportingYear =
      homeLodging && getHomeLodgingYear(homeLodging, submission.year)

    if (!reportingYear || reportingYear.returned) {
      throw new TemplateApiError(
        {
          title: errorMessages.submissionFailedTitle,
          summary: errorMessages.submissionNotAllowedSummary,
        },
        400,
      )
    }

    // The form blocks these, but the answers come from the client.
    const submissionIssue = getSubmissionIssue(application.answers)

    if (submissionIssue) {
      throw new TemplateApiError(
        {
          title: errorMessages.submissionFailedTitle,
          summary: submissionIssueSummaries[submissionIssue],
        },
        400,
      )
    }

    const response = await this.homeLodgingsService
      .submitOvernightStays(auth, submission)
      .catch((error) => {
        this.logger.error('Failed to submit overnight stays to Sýslumenn', {
          applicationId: application.id,
          error,
        })
        throw new TemplateApiError(
          {
            title: errorMessages.submissionFailedTitle,
            summary: errorMessages.submissionFailedSummary,
          },
          500,
        )
      })

    if (response.error || !response.id) {
      this.logger.warn('Sýslumenn rejected the overnight stays submission', {
        applicationId: application.id,
        error: response.error,
      })
      throw new TemplateApiError(
        {
          title: errorMessages.submissionFailedTitle,
          // Sýslumenn's own error text is logged above, not shown to the
          // applicant, since it is neither controlled nor translated.
          summary: errorMessages.submissionRejectedSummary,
        },
        400,
      )
    }

    return {
      id: response.id,
      submittedAt: response.submittedAt ?? new Date().toISOString(),
      errors: [],
    }
  }
}
