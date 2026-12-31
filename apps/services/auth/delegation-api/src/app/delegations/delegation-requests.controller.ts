import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiSecurity, ApiTags } from '@nestjs/swagger'

import {
  ApproveDelegationRequestDTO,
  CreateDelegationExtensionRequestDTO,
  CreateDelegationRequestDTO,
  DelegationDirection,
  DelegationRequestDTO,
  DelegationRequestEligibilityDTO,
  DelegationRequestService,
} from '@island.is/auth-api-lib'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  User,
} from '@island.is/auth-nest-tools'
import { delegationScopes } from '@island.is/auth/scopes'
import { Audit } from '@island.is/nest/audit'
import {
  FeatureFlag,
  FeatureFlagGuard,
  Features,
} from '@island.is/nest/feature-flags'
import { Documentation } from '@island.is/nest/swagger'
import type { DocumentationParamOptions } from '@island.is/nest/swagger'
import { isDefined } from '@island.is/shared/utils'

const namespace = '@island.is/auth/delegation-api/me/delegation-requests'

const requestId: DocumentationParamOptions = {
  required: true,
  type: 'string',
  format: 'uuid',
  description: 'The id of the delegation request.',
}

@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@FeatureFlag(Features.isDelegationRequestsEnabled)
@Scopes(...delegationScopes)
@ApiSecurity('ias', delegationScopes)
@ApiTags('me/delegation-requests')
@Controller({
  path: 'me/delegation-requests',
  version: ['1'],
})
@Audit({ namespace })
export class DelegationRequestsController {
  constructor(
    private readonly delegationRequestService: DelegationRequestService,
  ) {}

  @Get()
  @Documentation({
    response: { status: 200, type: [DelegationRequestDTO] },
    request: {
      query: {
        direction: {
          description:
            'Direction of the requests. "outgoing" = requests you sent; "incoming" = requests addressed to you (or the company you represent). Defaults to outgoing.',
          required: false,
          schema: {
            enum: [DelegationDirection.OUTGOING, DelegationDirection.INCOMING],
            default: DelegationDirection.OUTGOING,
          },
        },
      },
    },
  })
  @Audit<DelegationRequestDTO[]>({
    resources: (requests) => requests.map((r) => r?.id).filter(isDefined),
  })
  findAll(
    @CurrentUser() user: User,
    @Query('direction')
    direction: DelegationDirection = DelegationDirection.OUTGOING,
  ): Promise<DelegationRequestDTO[]> {
    switch (direction) {
      case DelegationDirection.INCOMING:
        return this.delegationRequestService.findAllIncoming(user)
      case DelegationDirection.OUTGOING:
        return this.delegationRequestService.findAllOutgoing(user)
      default:
        throw new BadRequestException(
          `direction must be either 'incoming' or 'outgoing'.`,
        )
    }
  }

  @Get('eligibility')
  @Documentation({
    description:
      'Whether the user can send a new request now, and if not, the first limit in the way. Grantor-specific limits are checked when a grantor is given.',
    response: { status: 200, type: DelegationRequestEligibilityDTO },
    request: {
      query: {
        toGranterNationalId: {
          description: 'National id of the prospective grantor.',
          required: false,
          type: 'string',
        },
      },
    },
  })
  eligibility(
    @CurrentUser() user: User,
    @Query('toGranterNationalId') toGranterNationalId?: string,
  ): Promise<DelegationRequestEligibilityDTO> {
    return this.delegationRequestService.checkEligibility(
      user,
      toGranterNationalId,
    )
  }

  @Get(':requestId')
  @Documentation({
    response: { status: 200, type: DelegationRequestDTO },
    request: { params: { requestId } },
  })
  @Audit<DelegationRequestDTO>({
    resources: (request) => request?.id ?? undefined,
  })
  findOne(
    @CurrentUser() user: User,
    @Param('requestId') requestId: string,
  ): Promise<DelegationRequestDTO> {
    return this.delegationRequestService.findById(user, requestId)
  }

  @Post()
  @Documentation({
    response: { status: 201, type: DelegationRequestDTO },
  })
  @Audit<DelegationRequestDTO>({
    resources: (request) => request?.id ?? undefined,
    meta: (request) => ({
      scopes: request.scopes?.map((s) => s.scopeName),
    }),
  })
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateDelegationRequestDTO,
  ): Promise<DelegationRequestDTO> {
    return this.delegationRequestService.createRequest(user, dto)
  }

  @Post('extension')
  // Replaces the class-level flag: extensions ship separately from requests.
  @FeatureFlag(Features.isDelegationExtensionEnabled)
  @Documentation({
    description:
      'Asks the grantor to extend custom delegation scopes that expire soon or expired recently.',
    response: { status: 201, type: DelegationRequestDTO },
  })
  @Audit<DelegationRequestDTO>({
    resources: (request) => request?.id ?? undefined,
    meta: (request) => ({
      scopes: request.scopes?.map((s) => s.scopeName),
    }),
  })
  createExtension(
    @CurrentUser() user: User,
    @Body() dto: CreateDelegationExtensionRequestDTO,
  ): Promise<DelegationRequestDTO> {
    return this.delegationRequestService.createExtensionRequest(user, dto)
  }

  @Post(':requestId/reject')
  @Documentation({
    response: { status: 200, type: DelegationRequestDTO },
    request: { params: { requestId } },
  })
  @Audit<DelegationRequestDTO>({
    resources: (request) => request?.id ?? undefined,
  })
  reject(
    @CurrentUser() user: User,
    @Param('requestId') requestId: string,
  ): Promise<DelegationRequestDTO> {
    return this.delegationRequestService.reject(user, requestId)
  }

  @Post(':requestId/cancel')
  @Documentation({
    response: { status: 200, type: DelegationRequestDTO },
    request: { params: { requestId } },
  })
  @Audit<DelegationRequestDTO>({
    resources: (request) => request?.id ?? undefined,
  })
  cancel(
    @CurrentUser() user: User,
    @Param('requestId') requestId: string,
  ): Promise<DelegationRequestDTO> {
    return this.delegationRequestService.cancel(user, requestId)
  }

  @Post(':requestId/approve')
  @Documentation({
    description:
      'Creates the delegations for the given scopes and marks the request approved, atomically.',
    response: { status: 200, type: DelegationRequestDTO },
    request: { params: { requestId } },
  })
  @Audit<DelegationRequestDTO>({
    resources: (request) => request?.id ?? undefined,
    meta: (request) => ({ delegationId: request.resolvedDelegationId }),
  })
  approve(
    @CurrentUser() user: User,
    @Param('requestId') requestId: string,
    @Body() dto: ApproveDelegationRequestDTO,
  ): Promise<DelegationRequestDTO> {
    return this.delegationRequestService.approve(user, requestId, dto)
  }
}
