import { ApolloError } from '@apollo/client'
import { AuthMiddleware, User } from '@island.is/auth-nest-tools'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { BadRequestException, Inject, Injectable } from '@nestjs/common'

import {
  FormsApi,
  FormsControllerCopyRequest,
  FormsControllerCreateRequest,
  FormsControllerFindAllRequest,
  FormsControllerFindOneRequest,
  FormsControllerUpdateFormRequest,
  FormsControllerUpdateStatusRequest,
} from '@island.is/clients/form-system'
import {
  UpdateFormResponse,
  UpdateFormStatusInput,
} from '@island.is/form-system/shared'
import {
  CopyFormInput,
  CreateFormInput,
  GetFormInput,
  GetFormsInput,
  ImportFormInput,
  UpdateFormInput,
} from '../../dto/form.input'
import { FormResponse } from '../../models/form.model'
import { FormStatusTotals } from '../../models/formStatusTotals.model'

@Injectable()
export class FormsService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private formsService: FormsApi,
  ) {}

  // eslint-disable-next-line
  handleError(error: any, errorDetail?: string): ApolloError | null {
    const err = {
      error: JSON.stringify(error),
      category: 'forms-service',
    }
    this.logger.error(errorDetail || 'Error in forms service.', err)

    throw new ApolloError(error.message)
  }

  private formsApiWithAuth(auth: User) {
    return this.formsService.withMiddleware(new AuthMiddleware(auth))
  }

  async createForm(auth: User, input: CreateFormInput): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(auth).formsControllerCreate(
      input as FormsControllerCreateRequest,
    )
    return response as FormResponse
  }

  async copyForm(auth: User, input: CopyFormInput): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(auth).formsControllerCopy({
      id: input.id,
      copyFormDto: {
        organizationNationalId: input.organizationNationalId,
      },
    } as FormsControllerCopyRequest)
    return response as FormResponse
  }

  async exportForm(auth: User, input: GetFormInput): Promise<string> {
    if (!input.id) throw new BadRequestException('Form ID is required')
    return this.formsApiWithAuth(auth).formsControllerExportForm({
      id: input.id,
    })
  }

  async importForm(auth: User, input: ImportFormInput): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(
      auth,
    ).formsControllerImportForm({
      importFormDto: input,
    })
    return response as FormResponse
  }

  async updateFormStatus(
    auth: User,
    input: UpdateFormStatusInput,
  ): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(
      auth,
    ).formsControllerUpdateStatus(input as FormsControllerUpdateStatusRequest)
    return response as FormResponse
  }

  async getForm(auth: User, input: GetFormInput): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(auth).formsControllerFindOne(
      input as FormsControllerFindOneRequest,
    )
    return response as FormResponse
  }

  async getJsonSample(auth: User, input: GetFormInput): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(
      auth,
    ).formsControllerGetJsonSample(input as FormsControllerFindOneRequest)
    return response as FormResponse
  }

  async getStatusTotals(auth: User): Promise<FormStatusTotals> {
    return this.formsApiWithAuth(auth).formsControllerGetStatusTotals()
  }

  async getAllForms(auth: User, input: GetFormsInput): Promise<FormResponse> {
    const response = await this.formsApiWithAuth(auth).formsControllerFindAll(
      input as FormsControllerFindAllRequest,
    )
    return response as FormResponse
  }

  async updateForm(
    auth: User,
    input: UpdateFormInput,
  ): Promise<UpdateFormResponse> {
    const response = await this.formsApiWithAuth(
      auth,
    ).formsControllerUpdateForm(input as FormsControllerUpdateFormRequest)

    return response as UpdateFormResponse
  }
}
