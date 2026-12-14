import type { User } from '@island.is/auth-nest-tools'
import { CurrentUser, IdsUserGuard } from '@island.is/auth-nest-tools'
import type { Locale } from '@island.is/shared/types'
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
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
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger'
import { ApplicationsService } from './applications.service'
import { ApplicationResponseDto } from './models/dto/application.response.dto'
import { MyPagesApplicationResponseDto } from './models/dto/myPagesApplication.response.dto'
import { NotificationDto } from './models/dto/notification.dto'
import { NotificationResponseDto } from './models/dto/notification.response.dto'
import { SubmitApplicationResponseDto } from './models/dto/submitApplication.response.dto'
import { SubmitScreenDto } from './models/dto/submitScreen.dto'
import { UpdateApplicationDto } from './models/dto/updateApplication.dto'
import { DataFromUrlReqDto } from './models/dto/dataFromUrl.request.dto'
import { DataFromUrlResDto } from './models/dto/dataFromUrl.response.dto'
import { ApplicationPdfResponseDto } from './models/dto/applicationPdf.response.dto'

@UseGuards(IdsUserGuard)
@ApiTags('applications')
@Controller({ path: 'applications', version: ['1', VERSION_NEUTRAL] })
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @ApiOperation({ summary: 'Download an application as a PDF' })
  @ApiOkResponse({ type: ApplicationPdfResponseDto })
  @ApiParam({ name: 'id', type: String })
  @ApiParam({ name: 'slug', type: String })
  @ApiQuery({ name: 'locale', type: String, required: false })
  @Get(':slug/:id/pdf')
  async getApplicationPdf(
    @Param('id') id: string,
    @Param('slug') slug: string,
    @Query('locale') locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<ApplicationPdfResponseDto> {
    return this.applicationsService.getApplicationPdf(id, slug, user, locale)
  }

  @ApiOperation({
    summary: 'Get all applications belonging to a user to display on my pages',
  })
  @ApiOkResponse({
    type: [MyPagesApplicationResponseDto],
    description:
      'Get all applications belonging to a user to display on my pages',
  })
  @ApiQuery({ name: 'locale', type: String, required: true })
  @Get('user')
  async findAllByUser(
    @Query('locale') locale: Locale,
    @CurrentUser()
    user: User,
  ): Promise<MyPagesApplicationResponseDto[]> {
    return await this.applicationsService.findAllByNationalId(locale, user)
  }

  @ApiOperation({ summary: 'Get an application by id' })
  @ApiOkResponse({
    description: 'Get an application by id',
    type: ApplicationResponseDto,
  })
  @ApiParam({ name: 'id', type: String })
  @ApiParam({ name: 'slug', type: String })
  @Get(':slug/:id')
  async getApplication(
    @Param('id') id: string,
    @Param('slug') slug: string,
    @CurrentUser() user: User,
  ): Promise<ApplicationResponseDto> {
    return await this.applicationsService.getApplication(id, slug, user)
  }

  @ApiOperation({ summary: 'Send notification to external system' })
  @ApiOkResponse({
    description: 'Send notification to external system',
    type: NotificationResponseDto,
  })
  @ApiBody({ type: NotificationDto })
  @Post('notify')
  async notify(
    @Body() notificationDto: NotificationDto,
    @CurrentUser() user: User,
  ): Promise<NotificationResponseDto> {
    return await this.applicationsService.notifyExternalService(
      notificationDto,
      user,
    )
  }

  @ApiOperation({ summary: 'Get data from external url' })
  @ApiOkResponse({
    description: 'Get data from external url',
    type: DataFromUrlResDto,
  })
  @ApiBody({ type: DataFromUrlReqDto })
  @Post('dataFromUrl')
  async getDataFromUrl(
    @Body() dataFromUrlRequestDto: DataFromUrlReqDto,
    @CurrentUser() user: User,
  ): Promise<DataFromUrlResDto> {
    return await this.applicationsService.getDataFromUrl(
      dataFromUrlRequestDto,
      user,
    )
  }

  @ApiOperation({ summary: 'Create new application' })
  @ApiCreatedResponse({
    description: 'Create new application',
    type: ApplicationResponseDto,
  })
  @ApiParam({ name: 'slug', type: String })
  @Post(':slug')
  async create(
    @Param('slug') slug: string,
    @CurrentUser()
    user: User,
  ): Promise<ApplicationResponseDto> {
    return await this.applicationsService.create(slug, user)
  }

  @ApiOperation({
    summary: 'Get all unfinished applications of type slug belonging to user ',
  })
  @ApiOkResponse({
    type: ApplicationResponseDto,
    description:
      'Get all unfinished applications of type slug belonging to user ',
  })
  @ApiParam({ name: 'slug', type: String })
  @Get(':slug')
  async findAllBySlugAndUser(
    @Param('slug') slug: string,
    @CurrentUser()
    user: User,
  ): Promise<ApplicationResponseDto> {
    return await this.applicationsService.findAllBySlugAndUser(slug, user)
  }

  @ApiOperation({ summary: 'Save screen data' })
  @ApiNoContentResponse({
    description: 'Screen saved successfully',
  })
  @ApiBody({ type: SubmitScreenDto })
  @Put('submitScreen')
  async saveScreen(
    @Body() screenDto: SubmitScreenDto,
    @CurrentUser()
    user: User,
  ): Promise<void> {
    await this.applicationsService.saveScreen(screenDto, user)
  }

  @ApiOperation({
    summary: 'Update application dependencies and completed array',
  })
  @ApiNoContentResponse({
    description: 'Update application dependencies and completed array',
  })
  @ApiBody({ type: UpdateApplicationDto })
  @ApiParam({ name: 'id', type: String })
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateApplicationDto: UpdateApplicationDto,
    @CurrentUser()
    user: User,
  ): Promise<void> {
    await this.applicationsService.update(id, updateApplicationDto, user)
  }

  @ApiOperation({ summary: 'Submit application' })
  @ApiOkResponse({
    type: SubmitApplicationResponseDto,
    description: 'Submit application',
  })
  @ApiParam({ name: 'id', type: String })
  @ApiQuery({ name: 'locale', type: String, required: false })
  @Post('submit/:id')
  async submit(
    @Param('id') id: string,
    @CurrentUser()
    user: User,
    @Query('locale') locale?: string,
  ): Promise<SubmitApplicationResponseDto> {
    if (locale !== undefined && locale !== 'is' && locale !== 'en') {
      throw new BadRequestException('Unsupported application locale')
    }
    return await this.applicationsService.submit(id, user, locale)
  }

  @ApiOperation({ summary: 'Delete an application by id' })
  @ApiNoContentResponse({
    description: 'Delete an application by id',
  })
  @ApiParam({ name: 'id', type: String })
  @Delete('deleteApplication/:id')
  async deleteApplication(
    @Param('id') id: string,
    @CurrentUser()
    user: User,
  ): Promise<void> {
    return await this.applicationsService.deleteApplication(id, user)
  }
}
