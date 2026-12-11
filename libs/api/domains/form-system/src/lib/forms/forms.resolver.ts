import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  type User,
} from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { Loader } from '@island.is/nest/dataloader'
import { CacheControl } from '@island.is/nest/graphql'
import { CodeOwner } from '@island.is/nest/core'
import { CodeOwners } from '@island.is/shared/constants'
import { UseGuards } from '@nestjs/common'
import {
  Args,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql'
import { FormsService } from './forms.service'
import {
  CopyFormInput,
  CreateFormInput,
  GetFormInput,
  GetFormsInput,
  ImportFormInput,
  UpdateFormInput,
} from '../../dto/form.input'
import {
  UpdateFormResponse,
  UpdateFormStatusInput,
} from '@island.is/form-system/shared'
import { Form, FormResponse } from '../../models/form.model'
import { FormStatusTotals } from '../../models/formStatusTotals.model'
import {
  type OrganizationTitleByNationalIdDataLoader,
  OrganizationTitleByNationalIdLoader,
  type OrganizationTitleEnByNationalIdDataLoader,
  OrganizationTitleEnByNationalIdLoader,
  type OrganizationZendeskInstanceByNationalIdDataLoader,
  OrganizationZendeskInstanceByNationalIdLoader,
  ShortTitle,
} from '@island.is/cms'
import { GetOrganizationAdminInput } from '../../dto/organization.input'

@Resolver(() => Form)
@UseGuards(IdsUserGuard)
@CodeOwner(CodeOwners.Advania)
export class FormsResolver {
  constructor(private readonly formsService: FormsService) {}

  @Query(() => String, { name: 'exportFormSystemForm' })
  async exportForm(
    @Args('input', { type: () => GetFormInput }) input: GetFormInput,
    @CurrentUser() user: User,
  ): Promise<string> {
    return this.formsService.exportForm(user, input)
  }

  @Mutation(() => FormResponse, { name: 'importFormSystemForm' })
  async importForm(
    @Args('input', { type: () => ImportFormInput }) input: ImportFormInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.importForm(user, input)
  }

  @Mutation(() => FormResponse, {
    name: 'createFormSystemForm',
  })
  async createForm(
    @Args('input', { type: () => CreateFormInput }) input: CreateFormInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.createForm(user, input)
  }

  @Mutation(() => FormResponse, {
    name: 'updateFormSystemFormStatus',
    nullable: true,
  })
  async updateFormStatus(
    @Args('input', { type: () => UpdateFormStatusInput })
    input: UpdateFormStatusInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.updateFormStatus(user, input)
  }

  @Mutation(() => FormResponse, {
    name: 'copyFormSystemForm',
    nullable: true,
  })
  async copyForm(
    @Args('input', { type: () => CopyFormInput }) input: CopyFormInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.copyForm(user, input)
  }

  @Query(() => FormResponse, {
    name: 'formSystemForm',
  })
  async getForm(
    @Args('input', { type: () => GetFormInput }) id: GetFormInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.getForm(user, id)
  }

  @Query(() => FormResponse, {
    name: 'formSystemApplicationJsonSample',
  })
  async getJsonSample(
    @Args('input', { type: () => GetFormInput }) id: GetFormInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.getJsonSample(user, id)
  }

  @Query(() => FormStatusTotals, {
    name: 'formSystemFormStatusTotals',
    nullable: true,
  })
  @UseGuards(IdsUserGuard, ScopesGuard)
  @Scopes(AdminPortalScope.formSystemAdmin)
  async getStatusTotals(@CurrentUser() user: User): Promise<FormStatusTotals> {
    return this.formsService.getStatusTotals(user)
  }

  @Query(() => FormResponse, {
    name: 'formSystemForms',
  })
  async getAllForms(
    @Args('input', { type: () => GetFormsInput }) input: GetFormsInput,
    @CurrentUser() user: User,
  ): Promise<FormResponse> {
    return this.formsService.getAllForms(user, input)
  }

  @Mutation(() => UpdateFormResponse, {
    name: 'updateFormSystemForm',
    nullable: true,
  })
  async updateForm(
    @Args('input', { type: () => UpdateFormInput }) input: UpdateFormInput,
    @CurrentUser() user: User,
  ): Promise<UpdateFormResponse> {
    return this.formsService.updateForm(user, input)
  }

  @Query(() => String, {
    name: 'formSystemOrganizationTitle',
    nullable: true,
  })
  async getOrganizationTitle(
    @Args('input', { type: () => GetOrganizationAdminInput })
    input: GetOrganizationAdminInput,
    @Loader(OrganizationTitleByNationalIdLoader)
    organizationTitleLoader: OrganizationTitleByNationalIdDataLoader,
    @CurrentUser() _user: User,
  ): Promise<ShortTitle> {
    return organizationTitleLoader.load(input.nationalId)
  }

  @CacheControl({ maxAge: 600, scope: 'PUBLIC' })
  @ResolveField('organizationTitle', () => String, { nullable: true })
  async resolveContentfulTitle(
    @Loader(OrganizationTitleByNationalIdLoader)
    organizationTitleLoader: OrganizationTitleByNationalIdDataLoader,
    @Parent() form: Form,
  ): Promise<ShortTitle> {
    if (!form.organizationNationalId) {
      throw new Error('organizationNationalId is undefined')
    }
    return organizationTitleLoader.load(form.organizationNationalId)
  }

  @CacheControl({ maxAge: 600, scope: 'PUBLIC' })
  @ResolveField('organizationTitleEn', () => String, { nullable: true })
  async resolveContentfulTitleEn(
    @Loader(OrganizationTitleEnByNationalIdLoader)
    organizationTitleLoader: OrganizationTitleEnByNationalIdDataLoader,
    @Parent() form: Form,
  ): Promise<ShortTitle> {
    if (!form.organizationNationalId) {
      throw new Error('organizationNationalId is undefined')
    }
    return organizationTitleLoader.load(form.organizationNationalId)
  }

  @Query(() => String, {
    name: 'formSystemOrganizationZendeskInstance',
    nullable: true,
  })
  async getOrganizationZendeskInstance(
    @Args('input', { type: () => GetOrganizationAdminInput })
    input: GetOrganizationAdminInput,
    @Loader(OrganizationZendeskInstanceByNationalIdLoader)
    organizationZendeskInstanceLoader: OrganizationZendeskInstanceByNationalIdDataLoader,
    @CurrentUser() _user: User,
  ): Promise<ShortTitle> {
    return organizationZendeskInstanceLoader.load(input.nationalId)
  }
}
