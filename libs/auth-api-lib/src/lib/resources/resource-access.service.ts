import { NoContentException } from '@island.is/nest/problem'
import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { Op } from 'sequelize'
import { ApiScope } from './models/api-scope.model'
import { ApiScopeUser } from './models/api-scope-user.model'
import { ApiScopeUserAccess } from './models/api-scope-user-access.model'
import { ApiScopeUserDTO } from './dto/api-scope-user.dto'
import { ApiScopeUserUpdateDTO } from './dto/api-scope-user-update.dto'
import { ApiScopeUserAccessDTO } from './dto/api-scope-user-access.dto'

@Injectable()
export class ResourceAccessService {
  constructor(
    @InjectModel(ApiScope)
    private apiScope: typeof ApiScope,
    @InjectModel(ApiScopeUser)
    private apiScopeUser: typeof ApiScopeUser,
    @InjectModel(ApiScopeUserAccess)
    private apiScopeUserAccess: typeof ApiScopeUserAccess,
    @Inject(LOGGER_PROVIDER)
    private logger: Logger,
  ) {}

  /** Validates that a scope belongs to the specified tenant */
  async validateScopeTenant(
    scopeName: string,
    tenantId: string,
  ): Promise<void> {
    const scope = await this.apiScope.findOne({
      where: { name: scopeName, domainName: tenantId },
    })
    if (!scope) {
      throw new BadRequestException(
        `Scope "${scopeName}" does not belong to tenant "${tenantId}"`,
      )
    }
  }

  /** Gets the Api Scope User with the nationalId */
  async findOne(nationalId: string): Promise<ApiScopeUser | null> {
    this.logger.debug(`Finding Api Scope User for nationalId - "${nationalId}"`)

    const apiScopeUser = await this.apiScopeUser.findByPk(nationalId, {
      include: [ApiScopeUserAccess],
    })

    return apiScopeUser
  }

  /** Finds all Api Scope User Access Scopes */
  async findAll(
    nationalId: string,
    requestedScopes: string[],
  ): Promise<ApiScopeUserAccess[] | null> {
    this.logger.debug(`Finding access for nationalId - "${nationalId}"`)

    return await this.apiScopeUserAccess.findAll({
      where: {
        [Op.and]: [
          { nationalId: nationalId },
          { scope: { [Op.in]: requestedScopes } },
        ],
      },
    })
  }

  /** Gets all Api Scope Users with paging */
  async findAndCountAll(
    searchString: string,
    page: number,
    count: number,
  ): Promise<{ rows: ApiScopeUser[]; count: number }> {
    this.logger.debug(
      `Getting Api Scope Users list with page "${page}" and count "${count} with searchString "${searchString}""`,
    )

    page--
    const offset = page * count
    if (searchString) {
      return this.apiScopeUser.findAndCountAll({
        limit: count,
        offset: offset,
        distinct: true,
        where: {
          [Op.or]: ['nationalId', 'name', 'email'].map((key) => ({
            [key]: {
              [Op.iLike]: `%${searchString.toLowerCase()}%`,
            },
          })),
        },
        order: ['nationalId'],
      })
    } else {
      return this.apiScopeUser.findAndCountAll({
        limit: count,
        offset: offset,
        distinct: true,
        order: ['nationalId'],
      })
    }
  }

  /** Creates a new Api Scope User */
  async create({
    userAccess,
    ...apiScopeUser
  }: ApiScopeUserDTO): Promise<ApiScopeUser> {
    this.logger.debug('Creating a new admin')

    const newApiScopeUser = await this.apiScopeUser.create(apiScopeUser)

    if (newApiScopeUser) {
      await this.createUserScopes(userAccess)
    }

    return newApiScopeUser
  }

  /** Updates an existing Api Scope User */
  async update(
    { userAccess, ...apiScopeUserData }: ApiScopeUserUpdateDTO,
    nationalId: string,
  ): Promise<ApiScopeUser> {
    this.logger.debug('Updating Api Scope User with nationalId: ', nationalId)

    if (!nationalId) {
      throw new BadRequestException('nationalId must be provided')
    }

    const apiScopeUser = await this.apiScopeUser.findByPk(nationalId, {
      include: [ApiScopeUserAccess],
    })
    if (!apiScopeUser) {
      throw new NoContentException()
    }

    await apiScopeUser.update({ ...apiScopeUserData })

    if (userAccess !== undefined) {
      await this.deleteUserScopes(nationalId)
      await this.createUserScopes(userAccess)
    }

    return (await this.findOne(nationalId)) as ApiScopeUser
  }

  /** Deleting an Api Scope User by nationalId */
  async delete(nationalId: string): Promise<number> {
    this.logger.debug(
      'Deleting an Api Scope User with nationalId: ',
      nationalId,
    )

    if (!nationalId) {
      throw new BadRequestException('nationalId must be provided')
    }

    await this.deleteUserScopes(nationalId)

    return await this.apiScopeUser.destroy({
      where: {
        nationalId: nationalId,
      },
    })
  }

  /** Deleting user scopes by nationalId */
  async deleteUserScopes(nationalId: string): Promise<number> {
    this.logger.debug(
      'Deleting an Api Scopes for User with nationalId: ',
      nationalId,
    )

    if (!nationalId) {
      throw new BadRequestException('nationalId must be provided')
    }

    const response = await this.apiScopeUserAccess.destroy({
      where: {
        nationalId: nationalId,
      },
    })

    return response
  }

  /** Gets all Api Scope Users that have access to a specific scope */
  async findUsersByScope(
    scopeName: string,
    tenantId?: string,
  ): Promise<ApiScopeUser[]> {
    this.logger.debug(`Finding Api Scope Users for scope - "${scopeName}"`)

    if (tenantId) {
      await this.validateScopeTenant(scopeName, tenantId)
    }

    return this.apiScopeUser.findAll({
      include: [
        {
          model: ApiScopeUserAccess,
          where: { scope: scopeName },
        },
      ],
    })
  }

  /** Updates the user list for a specific scope by adding/removing access */
  async updateScopeUsers(
    scopeName: string,
    addedNationalIds: string[],
    removedNationalIds: string[],
    tenantId?: string,
  ): Promise<void> {
    this.logger.debug(
      `Updating scope users for scope "${scopeName}" - adding: ${addedNationalIds.length}, removing: ${removedNationalIds.length}`,
    )

    if (tenantId) {
      await this.validateScopeTenant(scopeName, tenantId)
    }

    if (addedNationalIds.length > 0) {
      const existing = await this.apiScopeUser.count({
        where: { nationalId: { [Op.in]: addedNationalIds } },
      })
      if (existing < new Set(addedNationalIds).size) {
        throw new BadRequestException(
          'Each added user must be an API scope user in this environment first',
        )
      }
    }

    if (removedNationalIds.length > 0) {
      await this.apiScopeUserAccess.destroy({
        where: {
          scope: scopeName,
          nationalId: { [Op.in]: removedNationalIds },
        },
      })
    }

    if (addedNationalIds.length > 0) {
      await Promise.all(
        addedNationalIds.map((nationalId) =>
          this.apiScopeUserAccess.findOrCreate({
            where: { nationalId, scope: scopeName },
          }),
        ),
      )
    }
  }

  /** Creates User Scopes of Api Scope User */
  async createUserScopes(
    scopes: ApiScopeUserAccessDTO[] | undefined,
  ): Promise<ApiScopeUserAccess[] | null> {
    if (!scopes) return null

    this.logger.debug('Insert scopes for Api Scope User: ', scopes)

    const results = await Promise.all(
      scopes.map((scope) =>
        this.apiScopeUserAccess.findOrCreate({
          where: { nationalId: scope.nationalId, scope: scope.scope },
        }),
      ),
    )
    return results.map(([record]) => record)
  }
}
