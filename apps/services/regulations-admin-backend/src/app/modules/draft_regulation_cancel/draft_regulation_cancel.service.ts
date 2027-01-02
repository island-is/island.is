import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectConnection, InjectModel } from '@nestjs/sequelize'
import { QueryTypes, Sequelize } from 'sequelize'
import { AdminPortalScope } from '@island.is/auth/scopes'
import type { User } from '@island.is/auth-nest-tools'

import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'

import { environment } from '../../../environments'
import {
  CreateDraftRegulationCancelDto,
  UpdateDraftRegulationCancelDto,
} from './dto'
import { DraftRegulationCancelModel } from './draft_regulation_cancel.model'
import { RegulationsService } from '@island.is/clients/regulations'
import {
  DraftRegulationCancel,
  DraftRegulationCancelId,
} from '@island.is/regulations/admin'
import { RegulationViewTypes } from '@island.is/regulations/web'
import {
  Kennitala,
  nameToSlug,
  RegQueryName,
  slugToName,
} from '@island.is/regulations'

@Injectable()
export class DraftRegulationCancelService {
  constructor(
    @InjectModel(DraftRegulationCancelModel)
    private readonly draftRegulationCancelModel: typeof DraftRegulationCancelModel,
    @InjectConnection()
    private readonly sequelize: Sequelize,
    private readonly regulationsService: RegulationsService,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
  ) {}

  private async assertDraftAccess(draftId: string, user: User) {
    const [draft] = await this.sequelize.query<{ authors: string[] }>(
      'SELECT authors FROM draft_regulation WHERE id = :draftId LIMIT 1',
      {
        replacements: { draftId },
        type: QueryTypes.SELECT,
      },
    )
    if (!draft) {
      throw new NotFoundException(`DraftRegulation ${draftId} not found`)
    }

    const canManage =
      user.scope?.includes(AdminPortalScope.regulationAdminManage) ?? false
    const nationalIds = [
      user.nationalId,
      ...(user.actor?.nationalId ? [user.actor.nationalId] : []),
    ]
    const isAuthor = nationalIds.some((nationalId) =>
      draft.authors?.includes(nationalId as Kennitala),
    )
    if (!canManage && !isAuthor) {
      throw new ForbiddenException('User does not have access to this draft')
    }
  }

  async transformCancel(draftRegulationcancel: DraftRegulationCancelModel) {
    const regulation = await this.regulationsService.getRegulation(
      RegulationViewTypes.current,
      nameToSlug(draftRegulationcancel.regulation),
    )

    const draftRegulationCancel: DraftRegulationCancel = {
      type: 'repeal',
      name: draftRegulationcancel.regulation,
      regTitle: regulation?.title ?? '',
      id: draftRegulationcancel.id as DraftRegulationCancelId,
      date: draftRegulationcancel.date,
    }

    return draftRegulationCancel
  }

  async create(
    draftRegulationcancelToCreate: CreateDraftRegulationCancelDto,
    user: User,
  ): Promise<DraftRegulationCancel> {
    await this.assertDraftAccess(
      draftRegulationcancelToCreate.changingId,
      user,
    )
    this.logger.debug('Creating a new DraftRegulationcancel')

    const createData: Partial<DraftRegulationCancelModel> = {
      changing_id: draftRegulationcancelToCreate.changingId,
      regulation: draftRegulationcancelToCreate.regulation,
      date: draftRegulationcancelToCreate.date,
    }

    const createdDraftRegulationCancel =
      await this.draftRegulationCancelModel.create(createData)

    return await this.transformCancel(createdDraftRegulationCancel)
  }

  async update(
    id: string,
    update: UpdateDraftRegulationCancelDto,
    user: User,
  ): Promise<{
    numberOfAffectedRows: number
    draftRegulationCancel: DraftRegulationCancel
  }> {
    this.logger.debug(`Updating DraftRegulationCancel ${id}`)

    const existing = await this.draftRegulationCancelModel.findByPk(id)
    if (!existing) {
      throw new NotFoundException(`DraftRegulationCancel ${id} not found`)
    }
    await this.assertDraftAccess(existing.changing_id, user)

    const [numberOfAffectedRows, [updatedDraftRegulationCancel]] =
      await this.draftRegulationCancelModel.update(update, {
        where: { id },
        returning: true,
      })

    const draftRegulationCancel = await this.transformCancel(
      updatedDraftRegulationCancel,
    )

    return { numberOfAffectedRows, draftRegulationCancel }
  }

  async delete(id: string, user: User): Promise<number> {
    this.logger.debug(`Deleting DraftRegulationCancel ${id}`)

    const existing = await this.draftRegulationCancelModel.findByPk(id)
    if (!existing) {
      throw new NotFoundException(`DraftRegulationCancel ${id} not found`)
    }
    await this.assertDraftAccess(existing.changing_id, user)

    return this.draftRegulationCancelModel.destroy({
      where: {
        id,
      },
    })
  }

  async deleteRegulationDraftCancels(
    draftId: string,
    user?: User,
  ): Promise<number> {
    this.logger.debug(`Deleting RegulationDraftCancels for: ${draftId}`)

    if (user) {
      await this.assertDraftAccess(draftId, user)
    }

    return this.draftRegulationCancelModel.destroy({
      where: {
        changing_id: draftId,
      },
    })
  }

  async findAllByName(
    regulation: string,
  ): Promise<DraftRegulationCancelModel[]> {
    return this.draftRegulationCancelModel.findAll({
      where: {
        regulation: slugToName(regulation as RegQueryName),
      },
    })
  }
}
