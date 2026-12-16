import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiSecurity, ApiTags } from '@nestjs/swagger'

import {
  CreateDelegationBatchDTO,
  CreateDelegationDTO,
  DelegationDirection,
  DelegationDTO,
  DelegationsIncomingService,
  DelegationsIndexService,
  DelegationsOutgoingService,
  DelegationsService,
  DelegationValidity,
  DeleteDelegationScopesDTO,
  PatchDelegationDTO,
} from '@island.is/auth-api-lib'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
  User,
} from '@island.is/auth-nest-tools'
import { delegationScopes } from '@island.is/auth/scopes'
import { Audit, AuditService } from '@island.is/nest/audit'
import { NoContentException } from '@island.is/nest/problem'

import { Documentation } from '@island.is/nest/swagger'
import type { DocumentationParamOptions } from '@island.is/nest/swagger'
import { isDefined } from '@island.is/shared/utils'

const namespace = '@island.is/auth/delegation-api/me/delegations'

const delegationId: DocumentationParamOptions = {
  required: true,
  type: 'string',
  format: 'uuid',
  description: 'The id of the delegation.',
}

@UseGuards(IdsUserGuard, ScopesGuard)
@Scopes(...delegationScopes)
@ApiSecurity('ias', delegationScopes)
@ApiTags('me/delegations')
@Controller({
  path: 'me/delegations',
  version: ['1'],
})
@Audit({ namespace })
export class MeDelegationsController {
  constructor(
    private readonly delegationsService: DelegationsService,
    private readonly delegationsOutgoingService: DelegationsOutgoingService,
    private readonly delegationsIncomingService: DelegationsIncomingService,
    private readonly delegationsIndexService: DelegationsIndexService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  @Documentation({
    response: { status: 200, type: [DelegationDTO] },
    request: {
      query: {
        domain: {
          description: 'The domain name the delegation is defined in.',
          required: false,
          type: 'string',
        },
        direction: {
          description:
            'The direction of the delegation. Defaults to outgoing if not provided.',
          required: false,
          schema: {
            enum: [DelegationDirection.OUTGOING, DelegationDirection.INCOMING],
            default: DelegationDirection.OUTGOING,
          },
        },
        validity: {
          description: 'The date validity of the delegation.',
          required: false,
          schema: {
            enum: Object.values(DelegationValidity),
            default: DelegationValidity.ALL,
          },
        },
      },
      header: {
        'X-Query-OtherUser': {
          description:
            'The identifier of the other user in the delegation. If the direction=outgoing, this is the user the delegation is to. If the direction=incoming, this is the user the delegation is from.',
          required: false,
          schema: {
            type: 'string',
            pattern: '^\\d{10}$',
          },
        },
      },
    },
  })
  @Audit<DelegationDTO[]>({
    resources: (delegations) =>
      delegations.map((delegation) => delegation?.id).filter(isDefined),
  })
  async findAll(
    @CurrentUser() user: User,
    @Query('domain') domainName: string,
    @Query('direction')
    direction: DelegationDirection = DelegationDirection.OUTGOING,
    @Query('validity') validity: DelegationValidity = DelegationValidity.ALL,
    @Headers('X-Query-OtherUser') otherUser: string,
  ): Promise<DelegationDTO[]> {
    let delegations: DelegationDTO[]

    switch (direction) {
      case DelegationDirection.INCOMING: {
        if (user.actor) {
          throw new BadRequestException(
            'Only supported when the subject is the authenticated user.',
          )
        }

        delegations = await this.delegationsIncomingService.findAllValid(
          user,
          domainName,
          otherUser,
          // Incoming has always listed only valid delegations; the other values keep doing that.
          validity === DelegationValidity.INCLUDE_RECENTLY_EXPIRED
            ? validity
            : undefined,
        )
        break
      }
      case DelegationDirection.OUTGOING: {
        delegations = await this.delegationsOutgoingService.findAll(
          user,
          validity,
          domainName,
          otherUser,
        )
        break
      }
      default: {
        throw new BadRequestException(
          `direction must be either 'incoming' or 'outgoing'.`,
        )
      }
    }

    return this.delegationsIndexService.getSubjectIdsForDelegations(delegations)
  }

  @Get(':delegationId')
  @Documentation({
    includeNoContentResponse: true,
    response: { status: 200, type: DelegationDTO },
    request: {
      params: {
        delegationId,
      },
    },
  })
  @Audit<DelegationDTO>({
    resources: (delegation) => delegation?.id ?? undefined,
  })
  findOne(
    @CurrentUser() user: User,
    @Param('delegationId') delegationId: string,
  ): Promise<DelegationDTO> {
    return this.delegationsService.findById(user, delegationId)
  }

  @Post()
  @Documentation({
    response: { status: 201, type: DelegationDTO },
  })
  @Audit<DelegationDTO>({
    resources: (delegation) => delegation?.id ?? undefined,
    meta: (delegation) => ({
      scopes: delegation.scopes?.map((s) => ({
        scopeName: s.scopeName,
        validTo: s.validTo,
      })),
    }),
  })
  create(
    @CurrentUser() user: User,
    @Body() createDelegation: CreateDelegationDTO,
  ): Promise<DelegationDTO> {
    return this.delegationsOutgoingService.create(user, createDelegation)
  }

  @Post('batch')
  @Documentation({
    description: 'Create or update several delegations at once.',
    response: { status: 201, type: [DelegationDTO] },
  })
  @Audit<DelegationDTO[]>({
    resources: (delegations) =>
      delegations
        .map((delegation) => delegation.id)
        .filter((id): id is string => Boolean(id)),
    meta: (delegations) => ({
      delegations: delegations.map((delegation) => ({
        id: delegation.id,
        domainName: delegation.domainName,
        scopes: delegation.scopes?.map((s) => ({
          scopeName: s.scopeName,
          validTo: s.validTo,
        })),
      })),
    }),
  })
  createBatch(
    @CurrentUser() user: User,
    @Body() input: CreateDelegationBatchDTO,
  ): Promise<DelegationDTO[]> {
    return this.delegationsOutgoingService.createBatch(user, input)
  }

  @Patch(':delegationId')
  @Documentation({
    includeNoContentResponse: true,
    response: { status: 200, type: DelegationDTO },
    request: {
      params: {
        delegationId,
      },
    },
  })
  async patch(
    @CurrentUser() user: User,
    @Param('delegationId') delegationId: string,
    @Body() patchDelegation: PatchDelegationDTO,
  ): Promise<DelegationDTO> {
    const result = await this.delegationsOutgoingService.patch(
      user,
      delegationId,
      patchDelegation,
    )

    if (result.kind === 'notFound') {
      // Nothing happened — 204, no audit.
      throw new NoContentException()
    }

    this.auditService.audit({
      auth: user,
      namespace,
      action: result.kind === 'destroyed' ? 'destroy' : 'update',
      resources: delegationId,
      meta: {
        updateScopes: patchDelegation.updateScopes?.map((s) => s.name),
        deleteScopes: patchDelegation.deleteScopes,
        destroyed: result.kind === 'destroyed',
        scopes:
          result.kind === 'updated'
            ? result.delegation.scopes?.map((s) => s.scopeName)
            : undefined,
      },
    })

    if (result.kind === 'destroyed') {
      throw new NoContentException()
    }

    return result.delegation
  }

  @Delete(':delegationId')
  @Documentation({
    response: { status: 204 },
    request: {
      params: {
        delegationId,
      },
    },
  })
  delete(
    @CurrentUser() user: User,
    @Param('delegationId') delegationId: string,
  ): Promise<void> {
    return this.auditService.auditPromise(
      {
        auth: user,
        namespace,
        action: 'delete',
        resources: delegationId,
        meta: (deleted) => ({
          deleted,
        }),
      },
      this.delegationsOutgoingService.delete(user, delegationId),
    )
  }

  @Delete(':delegationId/scopes')
  @Documentation({
    includeNoContentResponse: true,
    response: { status: 200, type: DelegationDTO },
    request: {
      params: {
        delegationId,
      },
    },
  })
  async deleteScopes(
    @CurrentUser() user: User,
    @Param('delegationId') delegationId: string,
    @Body() body: DeleteDelegationScopesDTO,
  ): Promise<DelegationDTO> {
    const result = await this.delegationsIncomingService.deleteScopes(
      user,
      delegationId,
      body.scopeNames,
    )

    if (result.kind === 'notFound') {
      // Nothing happened — 204, no audit.
      throw new NoContentException()
    }

    this.auditService.audit({
      auth: user,
      namespace,
      action: result.kind === 'destroyed' ? 'destroy' : 'deleteScopes',
      resources: delegationId,
      meta: {
        deleteScopes: body.scopeNames,
        destroyed: result.kind === 'destroyed',
        scopes:
          result.kind === 'updated'
            ? result.delegation.scopes?.map((s) => s.scopeName)
            : undefined,
      },
    })

    if (result.kind === 'destroyed') {
      throw new NoContentException()
    }

    return result.delegation
  }
}
