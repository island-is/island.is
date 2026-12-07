import {
  applyDecorators,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiOkResponse, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger'

import { JudicialSystemScope } from '@island.is/auth/scopes'
import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import { type Logger, LOGGER_PROVIDER } from '@island.is/logging'

import { UpdateAppealSummonsDto } from './dto/appealSummons.dto'
import { UpdateSubpoenaDto } from './dto/subpoena.dto'
import { UpdateVerdictAppealDecisionDto } from './dto/verdictAppeal.dto'
import { AppealSummonsResponse } from './models/appealSummons.response'
import { AppealVerdictResponse } from './models/appealVerdict.response'
import { CaseResponse } from './models/case.response'
import { CasesResponse } from './models/cases.response'
import { SubpoenaResponse } from './models/subpoena.response'
import { VerdictResponse } from './models/verdict.response'
import { CaseService } from './case.service'

const CommonApiResponses = applyDecorators(
  ApiResponse({ status: 400, description: 'Bad Request' }),
  ApiResponse({
    status: 401,
    description: 'User is not authorized to perform this action',
  }),
  ApiResponse({ status: 500, description: 'Internal Server Error' }),
)

const ApiLocaleQuery = applyDecorators(
  ApiQuery({
    name: 'locale',
    required: false,
    description: 'The requested locale of the response. Defaults to Icelandic.',
    type: String,
  }),
)

@Controller('api')
@ApiTags('cases')
@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(JudicialSystemScope.lawAndOrder)
export class CaseController {
  constructor(
    private readonly caseService: CaseService,
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
  ) {}

  @Get('cases')
  @ApiOkResponse({
    type: [CasesResponse],
    description:
      'Returns a list of accessible indictment cases for authenticated user. If user has no cases it returns an empty list.',
  })
  @CommonApiResponses
  @ApiLocaleQuery
  getAllCases(
    @CurrentUser() user: User,
    @Query() query?: { locale: string },
  ): Promise<CasesResponse[]> {
    this.logger.debug(`Getting all cases for user`)

    return this.caseService.getCases(user.nationalId, query?.locale)
  }

  @Get('case/:caseId')
  @ApiOkResponse({
    type: CaseResponse,
    description: 'Returns indictment case by case id',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description: 'Case for given case id and authenticated user not found',
  })
  @ApiLocaleQuery
  getCase(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @CurrentUser() user: User,
    @Query() query?: { locale: string },
  ): Promise<CaseResponse> {
    this.logger.debug(`Getting case by id ${caseId}`)

    return this.caseService.getCase(caseId, user.nationalId, query?.locale)
  }

  @Get('case/:caseId/subpoena')
  @ApiOkResponse({
    type: () => SubpoenaResponse,
    description: 'Returns subpoena by case id',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description: 'Subpoena for given case id and authenticated user not found',
  })
  @ApiLocaleQuery
  getSubpoena(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @CurrentUser() user: User,
    @Query() query?: { locale: string },
  ): Promise<SubpoenaResponse> {
    this.logger.debug(`Getting subpoena by case id ${caseId}`)

    return this.caseService.getSubpoena(caseId, user.nationalId, query?.locale)
  }

  @Patch('case/:caseId/subpoena')
  @ApiOkResponse({
    type: () => SubpoenaResponse,
    description: 'Updates subpoena info',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description: 'Subpoena for given case id and authenticated user not found',
  })
  @ApiResponse({
    status: 403,
    description: 'User is not allowed to update subpoena',
  })
  @ApiLocaleQuery
  updateSubpoena(
    @CurrentUser() user: User,
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Body() defenderAssignment: UpdateSubpoenaDto,
    @Query() query?: { locale: string },
  ): Promise<SubpoenaResponse> {
    this.logger.debug(`Updating subpoena for case id ${caseId}`)

    return this.caseService.updateSubpoena(
      caseId,
      user.nationalId,
      defenderAssignment,
      query?.locale,
    )
  }

  @Get('case/:caseId/appeal-summons')
  @ApiOkResponse({
    type: () => AppealSummonsResponse,
    description: 'Returns appeal summons by case id for the authenticated user',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description:
      'Appeal summons for given case id and authenticated user not found',
  })
  @ApiLocaleQuery
  getAppealSummons(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @CurrentUser() user: User,
    @Query() query?: { locale: string },
  ): Promise<AppealSummonsResponse> {
    this.logger.debug(`Getting appeal summons by case id ${caseId}`)

    return this.caseService.getAppealSummons(
      caseId,
      user.nationalId,
      query?.locale,
    )
  }

  @Patch('case/:caseId/appeal-summons')
  @ApiOkResponse({
    type: () => AppealSummonsResponse,
    description: 'Updates appeal summons counsel choice',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description:
      'Appeal summons for given case id and authenticated user not found',
  })
  @ApiResponse({
    status: 403,
    description: 'User is not allowed to update appeal summons counsel choice',
  })
  @ApiLocaleQuery
  updateAppealSummons(
    @CurrentUser() user: User,
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Body() counselAssignment: UpdateAppealSummonsDto,
    @Query() query?: { locale: string },
  ): Promise<AppealSummonsResponse> {
    this.logger.debug(`Updating appeal summons for case id ${caseId}`)

    return this.caseService.updateAppealSummons(
      caseId,
      user.nationalId,
      counselAssignment,
      query?.locale,
    )
  }

  @Get('case/:caseId/verdict')
  @ApiOkResponse({
    type: () => VerdictResponse,
    description: 'Returns verdict by case id',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description: 'Verdict for given case id and authenticated user not found',
  })
  @ApiLocaleQuery
  getRuling(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @CurrentUser() user: User,
    @Query() query?: { locale: string },
  ): Promise<VerdictResponse> {
    this.logger.debug(`Getting verdict by case id ${caseId}`)

    return this.caseService.getVerdict(caseId, user.nationalId, query?.locale)
  }

  @Patch('case/:caseId/verdict/appeal-decision')
  @ApiOkResponse({
    type: () => VerdictResponse,
    description: 'Submits verdict appeal decision',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description: 'Case for given case id and authenticated user not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request, including when the appeal deadline has passed',
  })
  @ApiResponse({
    status: 403,
    description: 'User is not allowed to submit verdict appeal',
  })
  @ApiLocaleQuery
  submitVerdictAppeal(
    @CurrentUser() user: User,
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Body() verdictAppeal: UpdateVerdictAppealDecisionDto,
    @Query() query?: { locale: string },
  ): Promise<VerdictResponse> {
    this.logger.debug(`Submitting verdict appeal for case id ${caseId}`)

    return this.caseService.updateVerdictAppeal(
      caseId,
      user.nationalId,
      verdictAppeal,
      query?.locale,
    )
  }

  @Get('case/:caseId/appeal-verdict')
  @ApiOkResponse({
    type: () => AppealVerdictResponse,
    description: 'Returns the Court of Appeals verdict by case id',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description:
      'Appeal verdict for given case id and authenticated user not found',
  })
  @ApiLocaleQuery
  getAppealVerdict(
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @CurrentUser() user: User,
    @Query() query?: { locale: string },
  ): Promise<AppealVerdictResponse> {
    this.logger.debug(`Getting appeal verdict by case id ${caseId}`)

    return this.caseService.getAppealVerdict(
      caseId,
      user.nationalId,
      query?.locale,
    )
  }

  @Patch('case/:caseId/appeal-verdict/appeal-decision')
  @ApiOkResponse({
    type: () => AppealVerdictResponse,
    description: 'Submits Court of Appeals verdict appeal decision',
  })
  @CommonApiResponses
  @ApiResponse({
    status: 404,
    description: 'Case for given case id and authenticated user not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request, including when the appeal deadline has passed',
  })
  @ApiResponse({
    status: 403,
    description: 'User is not allowed to submit appeal verdict appeal',
  })
  @ApiLocaleQuery
  submitAppealVerdictAppeal(
    @CurrentUser() user: User,
    @Param('caseId', new ParseUUIDPipe()) caseId: string,
    @Body() appealVerdictAppeal: UpdateVerdictAppealDecisionDto,
    @Query() query?: { locale: string },
  ): Promise<AppealVerdictResponse> {
    this.logger.debug(`Submitting appeal verdict appeal for case id ${caseId}`)

    return this.caseService.updateAppealVerdictAppeal(
      caseId,
      user.nationalId,
      appealVerdictAppeal,
      query?.locale,
    )
  }
}
