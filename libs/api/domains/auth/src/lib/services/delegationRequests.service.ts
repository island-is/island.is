import { Injectable } from '@nestjs/common'

import { Auth, AuthMiddleware, User } from '@island.is/auth-nest-tools'
import {
  DelegationRequestDTO,
  DelegationRequestEligibilityDTO,
  MeDelegationRequestsApi,
  DelegationRequestsControllerFindAllDirectionEnum,
} from '@island.is/clients/auth/delegation-api'

import {
  CreateDelegationExtensionRequestInput,
  CreateDelegationRequestInput,
} from '../dto/createDelegationRequest.input'
import { ApproveDelegationRequestInput } from '../dto/delegationRequest.input'

@Injectable()
export class DelegationRequestsService {
  constructor(private delegationRequestsApi: MeDelegationRequestsApi) {}

  private withAuth(auth: Auth) {
    return this.delegationRequestsApi.withMiddleware(new AuthMiddleware(auth))
  }

  getOutgoing(user: User): Promise<DelegationRequestDTO[]> {
    return this.withAuth(user).delegationRequestsControllerFindAll({
      direction: DelegationRequestsControllerFindAllDirectionEnum.outgoing,
    })
  }

  getIncoming(user: User): Promise<DelegationRequestDTO[]> {
    return this.withAuth(user).delegationRequestsControllerFindAll({
      direction: DelegationRequestsControllerFindAllDirectionEnum.incoming,
    })
  }

  getEligibility(
    user: User,
    toGranterNationalId?: string,
  ): Promise<DelegationRequestEligibilityDTO> {
    return this.withAuth(user).delegationRequestsControllerEligibility({
      toGranterNationalId,
    })
  }

  getById(user: User, requestId: string): Promise<DelegationRequestDTO> {
    return this.withAuth(user).delegationRequestsControllerFindOne({
      requestId,
    })
  }

  create(
    user: User,
    input: CreateDelegationRequestInput,
  ): Promise<DelegationRequestDTO> {
    return this.withAuth(user).delegationRequestsControllerCreate({
      createDelegationRequestDTO: {
        toGranterNationalId: input.toGranterNationalId,
        relationship: input.relationship,
        reason: input.reason,
        scopes: input.scopes.map((scope) => ({
          scopeName: scope.scopeName,
          validTo: scope.validTo ?? null,
        })),
      },
    })
  }

  createExtension(
    user: User,
    input: CreateDelegationExtensionRequestInput,
  ): Promise<DelegationRequestDTO> {
    return this.withAuth(user).delegationRequestsControllerCreateExtension({
      createDelegationExtensionRequestDTO: {
        toGranterNationalId: input.toGranterNationalId,
        reason: input.reason ?? null,
        scopes: input.scopes.map((scope) => ({
          scopeName: scope.scopeName,
          validTo: scope.validTo ?? null,
        })),
      },
    })
  }

  reject(user: User, requestId: string): Promise<DelegationRequestDTO> {
    return this.withAuth(user).delegationRequestsControllerReject({ requestId })
  }

  cancel(user: User, requestId: string): Promise<DelegationRequestDTO> {
    return this.withAuth(user).delegationRequestsControllerCancel({ requestId })
  }

  approve(
    user: User,
    input: ApproveDelegationRequestInput,
  ): Promise<DelegationRequestDTO> {
    return this.withAuth(user).delegationRequestsControllerApprove({
      requestId: input.requestId,
      approveDelegationRequestDTO: { scopes: input.scopes },
    })
  }
}
