import { coreErrorMessages, NO, YES } from '@island.is/application/core'
import {
  errorMessages,
  getApplicationAnswers,
  getSelectedChild,
} from '@island.is/application/templates/iceland-health/speech-therapy-waiting-list-registration'
import { ApplicationTypes } from '@island.is/application/types'
import { AuthMiddleware, User } from '@island.is/auth-nest-tools'
import { DigitalIcelandApi } from '@island.is/clients/icelandic-health-insurance/speech-therapy'
import { FetchError } from '@island.is/clients/middlewares'
import { TemplateApiError } from '@island.is/nest/problem'
import { StaticText } from '@island.is/shared/types'
import { Injectable } from '@nestjs/common'
import { TemplateApiModuleActionProps } from '../../../../types'
import { BaseTemplateApiService } from '../../../base-template-api.service'
import { NationalRegistryV3Service } from '../../../shared/api/national-registry-v3/national-registry-v3.service'
import {
  transformApplicationToRejectWaitingListEntry,
  transformApplicationToUpdateWaitingListEntry,
} from './speech-therapy-waiting-list-registration.utils'

@Injectable()
export class SpeechTherapyWaitingListRegistrationService extends BaseTemplateApiService {
  constructor(
    private readonly nationalRegistryV3Service: NationalRegistryV3Service,
    private readonly digitalIcelandApi: DigitalIcelandApi,
  ) {
    super(ApplicationTypes.SPEECH_THERAPY_WAITING_LIST_REGISTRATION)
  }

  private digitalIcelandApiWithAuth(auth: User) {
    return this.digitalIcelandApi.withMiddleware(new AuthMiddleware(auth))
  }

  async getChildren(props: TemplateApiModuleActionProps) {
    const children =
      await this.nationalRegistryV3Service.childrenCustodyInformation({
        ...props,
        params: undefined,
      })

    const awaitingApproval = await Promise.all(
      children.map((child) =>
        this.isAwaitingApproval(child.nationalId, props.auth),
      ),
    )

    const childrenAwaitingApproval = children
      .filter((_, index) => awaitingApproval[index])
      .map(({ nationalId, fullName }) => ({ nationalId, fullName }))

    if (childrenAwaitingApproval.length === 0) {
      throw new TemplateApiError(
        {
          title: errorMessages.noChildOnWaitingListTitle,
          summary: errorMessages.noChildOnWaitingListSummary,
        },
        400,
      )
    }

    return childrenAwaitingApproval
  }

  // Sjúkratryggingar return 404 when the child has no entry awaiting approval
  // (not on the list, or already answered) and 403 when the user is not the
  // child's guardian.
  private isNotAwaitingApproval(error: unknown) {
    return (
      error instanceof FetchError &&
      (error.status === 404 || error.status === 403)
    )
  }

  // The client's error log middleware has already logged the failed request.
  private unavailableError(cause: unknown) {
    return new TemplateApiError(
      {
        title: coreErrorMessages.defaultTemplateApiError,
        summary:
          coreErrorMessages.errorDataProviderHealthInsuranceCantBeReached,
      },
      500,
      { cause },
    )
  }

  private async isAwaitingApproval(childNationalId: string, auth: User) {
    try {
      await this.digitalIcelandApiWithAuth(
        auth,
      ).getV1DigitalIcelandEntriesKennitalaVerify({
        kennitala: childNationalId,
      })
      return true
    } catch (error) {
      if (this.isNotAwaitingApproval(error)) {
        return false
      }
      throw this.unavailableError(error)
    }
  }

  // Accepting requires a language and a location, and declining requires a
  // reason, so an empty list from Sjúkratryggingar would leave the applicant
  // stuck in the draft.
  private async fetchOptions<T>(
    request: Promise<T[]>,
    emptySummary?: StaticText,
  ): Promise<T[]> {
    const options = await request.catch((error) => {
      throw this.unavailableError(error)
    })

    if (emptySummary && options.length === 0) {
      throw new TemplateApiError(
        { title: errorMessages.optionsUnavailableTitle, summary: emptySummary },
        400,
      )
    }

    return options
  }

  private throwSubmitError(error: unknown): never {
    if (this.isNotAwaitingApproval(error)) {
      throw new TemplateApiError(
        {
          title: errorMessages.notAwaitingApprovalTitle,
          summary: errorMessages.notAwaitingApprovalSummary,
        },
        400,
      )
    }
    throw this.unavailableError(error)
  }

  async getLanguages({ auth }: TemplateApiModuleActionProps) {
    return this.fetchOptions(
      this.digitalIcelandApiWithAuth(auth).getV1DigitalIcelandLanguages(),
      errorMessages.languagesUnavailableSummary,
    )
  }

  async getAvailableLocations({ auth }: TemplateApiModuleActionProps) {
    return this.fetchOptions(
      this.digitalIcelandApiWithAuth(
        auth,
      ).getV1DigitalIcelandAvailableLocations(),
      errorMessages.locationsUnavailableSummary,
    )
  }

  async getSpeechPathologists({ auth }: TemplateApiModuleActionProps) {
    return this.fetchOptions(
      this.digitalIcelandApiWithAuth(
        auth,
      ).getV1DigitalIcelandSpeechPathologists(),
    )
  }

  async getRejectionReasons({ auth }: TemplateApiModuleActionProps) {
    return this.fetchOptions(
      this.digitalIcelandApiWithAuth(
        auth,
      ).getV1DigitalIcelandRejectionReasons(),
      errorMessages.rejectionReasonsUnavailableSummary,
    )
  }

  async sendApplication({ auth, application }: TemplateApiModuleActionProps) {
    const {
      waitingListConsent,
      waitingListDeclineReason,
      chosenSpeechPathologist,
      speechPathologistConfirmation,
      confirmCorrectInfo,
    } = getApplicationAnswers(application.answers)

    const child = getSelectedChild(
      application.answers,
      application.externalData,
    )

    if (!child) {
      throw new Error('Missing selected child')
    }

    if (!confirmCorrectInfo.includes(YES)) {
      throw new Error('Missing confirmation of correct information')
    }

    const api = this.digitalIcelandApiWithAuth(auth)

    if (waitingListConsent === YES) {
      const updateWaitingListEntryRequestModel =
        transformApplicationToUpdateWaitingListEntry(application)

      if (
        updateWaitingListEntryRequestModel.languages.length === 0 ||
        updateWaitingListEntryRequestModel.locations.length === 0 ||
        !updateWaitingListEntryRequestModel.locations.every(Number.isInteger)
      ) {
        throw new Error('Missing or invalid languages or locations')
      }

      if (
        chosenSpeechPathologist &&
        !speechPathologistConfirmation.includes(YES)
      ) {
        throw new Error('Missing speech pathologist confirmation')
      }

      await api
        .putV1DigitalIcelandEntriesKennitala({
          kennitala: child.nationalId,
          updateWaitingListEntryRequestModel,
        })
        .catch((error) => this.throwSubmitError(error))
    } else if (waitingListConsent === NO) {
      const waitingListEntryRejectRequestModel =
        transformApplicationToRejectWaitingListEntry(application)

      if (
        !waitingListDeclineReason ||
        !Number.isInteger(waitingListEntryRejectRequestModel.reasonId)
      ) {
        throw new Error('Missing or invalid decline reason')
      }

      await api
        .putV1DigitalIcelandEntriesKennitalaReject({
          kennitala: child.nationalId,
          waitingListEntryRejectRequestModel,
        })
        .catch((error) => this.throwSubmitError(error))
    } else {
      throw new Error('Missing waiting list consent')
    }
  }
}
