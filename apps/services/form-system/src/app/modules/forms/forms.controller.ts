import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UseGuards,
  VERSION_NEUTRAL,
} from '@nestjs/common'
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger'
import { FormsService } from './forms.service'
import { FormResponseDto } from './models/dto/form.response.dto'
import { FormStatusTotalsDto } from './models/dto/form.status.totals.dto'
import { UpdateFormDto } from './models/dto/updateForm.dto'
import { CopyFormDto } from './models/dto/copyForm.dto'
import {
  UpdateFormResponse,
  UpdateFormStatusDto,
} from '@island.is/form-system/shared'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  User,
} from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { FormDelegationDto } from './models/dto/formDelegation.dto'
import { ImportFormDto } from './models/dto/importForm.dto'

@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(AdminPortalScope.formSystem)
@ApiTags('forms')
@Controller({ path: 'forms', version: ['1', VERSION_NEUTRAL] })
export class FormsController {
  constructor(private readonly formsService: FormsService) {}

  @ApiOperation({ summary: 'Export the complete form definition' })
  @ApiOkResponse({ type: String })
  @Get('export/:id')
  async exportForm(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<string> {
    return this.formsService.exportForm(user, id)
  }

  @ApiOperation({ summary: 'Import a form as a new unpublished draft' })
  @ApiCreatedResponse({ type: FormResponseDto })
  @Post('import')
  async importForm(
    @CurrentUser() user: User,
    @Body() input: ImportFormDto,
  ): Promise<FormResponseDto> {
    return this.formsService.importForm(user, input)
  }

  @ApiOperation({ summary: 'Add form delegation' })
  @ApiNoContentResponse({
    description: 'Add form delegation',
  })
  @ApiBody({ type: FormDelegationDto })
  @Post('delegation')
  @HttpCode(HttpStatus.NO_CONTENT)
  async addDelegation(
    @CurrentUser()
    user: User,
    @Body() formDelegationDto: FormDelegationDto,
  ): Promise<void> {
    return await this.formsService.addDelegation(user, formDelegationDto)
  }

  @ApiOperation({ summary: 'Create new form' })
  @ApiCreatedResponse({
    type: FormResponseDto,
    description: 'Create new form',
  })
  @ApiParam({ name: 'organizationNationalId', type: String })
  @Post(':organizationNationalId')
  async create(
    @CurrentUser() user: User,
    @Param('organizationNationalId') organizationNationalId: string,
  ): Promise<FormResponseDto> {
    return await this.formsService.create(user, organizationNationalId)
  }

  @ApiOperation({ summary: 'Delete form delegation' })
  @ApiNoContentResponse({
    description: 'Delete form delegation',
  })
  @ApiBody({ type: FormDelegationDto })
  @Delete('delegation')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDelegation(
    @CurrentUser()
    user: User,
    @Body() formDelegationDto: FormDelegationDto,
  ): Promise<void> {
    return await this.formsService.deleteDelegation(user, formDelegationDto)
  }

  @ApiOperation({ summary: 'Get all forms belonging to organization' })
  @ApiOkResponse({
    type: FormResponseDto,
    description: 'Get all forms belonging to organization',
  })
  @ApiParam({ name: 'nationalId', type: String })
  @Get('organization/:nationalId')
  async findAll(
    @CurrentUser()
    user: User,
    @Param('nationalId') nationalId: string,
  ): Promise<FormResponseDto> {
    return await this.formsService.findAll(user, nationalId)
  }

  @ApiOperation({ summary: 'Get JSON sample by form id' })
  @ApiOkResponse({
    type: FormResponseDto,
    description: 'Get JSON sample by form id',
  })
  @ApiParam({ name: 'id', type: String })
  @Get('jsonSample/:id')
  async getJsonSample(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<FormResponseDto> {
    return await this.formsService.getJsonSample(user, id)
  }

  @ApiOperation({ summary: 'Get form status totals across all organizations' })
  @ApiOkResponse({ type: FormStatusTotalsDto })
  @Scopes(AdminPortalScope.formSystemAdmin)
  @Get('status-totals')
  async getStatusTotals(
    @CurrentUser() user: User,
  ): Promise<FormStatusTotalsDto> {
    return this.formsService.getStatusTotals(user)
  }

  @ApiOperation({ summary: 'Get form by id' })
  @ApiOkResponse({
    type: FormResponseDto,
    description: 'Get form by id',
  })
  @ApiParam({ name: 'id', type: String })
  @Get(':id')
  async findOne(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<FormResponseDto> {
    return await this.formsService.findOne(user, id)
  }

  @ApiOperation({ summary: 'Update form status' })
  @ApiOkResponse({
    type: FormResponseDto,
    description: 'Update form status',
  })
  @ApiBody({ type: UpdateFormStatusDto })
  @ApiParam({ name: 'id', type: String })
  @Put('updateStatus/:id')
  async updateStatus(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() updateFormStatusDto: UpdateFormStatusDto,
  ): Promise<FormResponseDto> {
    return await this.formsService.updateStatus(user, id, updateFormStatusDto)
  }

  @ApiOperation({ summary: 'Copy form' })
  @ApiOkResponse({
    type: FormResponseDto,
    description: 'Copy form',
  })
  @ApiBody({ type: CopyFormDto })
  @ApiParam({ name: 'id', type: String })
  @Put('copy/:id')
  async copy(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() copyFormDto: CopyFormDto,
  ): Promise<FormResponseDto> {
    return await this.formsService.copy(user, id, copyFormDto)
  }

  @ApiOperation({ summary: 'Update form' })
  @ApiOkResponse({
    type: UpdateFormResponse,
    description: 'Update form',
  })
  @ApiBody({ type: UpdateFormDto })
  @ApiParam({ name: 'id', type: String })
  @Put(':id')
  async updateForm(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() updateFormDto: UpdateFormDto,
  ): Promise<UpdateFormResponse> {
    return await this.formsService.update(user, id, updateFormDto)
  }
}
