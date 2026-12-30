import { User } from '@island.is/auth-nest-tools'
import {
  ApplicationStatus,
  FieldTypesEnum,
  FormStatus,
  RegistrationParticipantStatus,
} from '@island.is/form-system/shared'
import { AuthDelegationType } from '@island.is/shared/types'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import * as kennitala from 'kennitala'
import { Op, Transaction, UniqueConstraintError } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import { Application } from '../applications/models/application.model'
import type { ApplicationDto } from '../applications/models/dto/application.dto'
import { Field } from '../fields/models/field.model'
import { Form } from '../forms/models/form.model'
import { Screen } from '../screens/models/screen.model'
import { ValidationErrorDto } from '../screens/models/dto/validationError.dto'
import { Section } from '../sections/models/section.model'
import { RegistrationParticipantDto } from './models/dto/registrationParticipant.dto'
import {
  RegistrationSlotAvailabilityDto,
  RegistrationStatusDto,
} from './models/dto/registrationStatus.dto'
import { SetRegistrationParticipantsDto } from './models/dto/setRegistrationParticipants.dto'
import { UpdateRegistrationParticipantDto } from './models/dto/updateRegistrationParticipant.dto'
import { RegistrationParticipant } from './models/registrationParticipant.model'
import { RegistrationSlot } from './models/registrationSlot.model'
import { RegistrationSlotsService } from './registrationSlots.service'
import { mockParticipant, shouldMockParticipants } from './participantMock'

export const RESERVATION_TIMEOUT_MINUTES = 15

// Statuses that occupy a seat in a slot. Waiting list rows do not.
const SEAT_HOLDING_STATUSES: RegistrationParticipantStatus[] = [
  RegistrationParticipantStatus.RESERVED,
  RegistrationParticipantStatus.REGISTERED,
]

export interface RegistrationFieldSubmitInfo {
  id: string
  isRequired: boolean
  isVisible: boolean
}

export interface RegistrationSubmitPlan {
  validationError?: ValidationErrorDto
  // Statuses the participants get when the submission succeeds
  statuses: Map<string, RegistrationParticipantStatus>
  finalize: () => Promise<void>
}

@Injectable()
export class RegistrationParticipantsService {
  constructor(
    @InjectModel(RegistrationParticipant)
    private readonly participantModel: typeof RegistrationParticipant,
    @InjectModel(RegistrationSlot)
    private readonly registrationSlotModel: typeof RegistrationSlot,
    @InjectModel(Application)
    private readonly applicationModel: typeof Application,
    @InjectModel(Form)
    private readonly formModel: typeof Form,
    @InjectModel(Field)
    private readonly fieldModel: typeof Field,
    @InjectModel(Screen)
    private readonly screenModel: typeof Screen,
    @InjectModel(Section)
    private readonly sectionModel: typeof Section,
    private readonly sequelize: Sequelize,
  ) {}

  async getStatus(
    user: User,
    applicationId: string,
    fieldId: string,
  ): Promise<RegistrationStatusDto> {
    const application = await this.getAccessibleApplication(user, applicationId)
    const slots = await this.getFieldSlots(application, fieldId)
    await this.expireReservations(instanceIdsOf(slots))

    return this.buildStatus(application, fieldId, slots)
  }

  async setParticipants(
    user: User,
    applicationId: string,
    fieldId: string,
    dto: SetRegistrationParticipantsDto,
  ): Promise<RegistrationStatusDto> {
    return this.sequelize.transaction(async (transaction) => {
      const application = await this.getAccessibleApplication(
        user,
        applicationId,
        transaction,
      )
      this.assertDraft(application)

      const slots = await this.getFieldSlots(application, fieldId, transaction)
      await this.lockInstances(instanceIdsOf(slots), transaction)
      const slot = slots.find(({ id }) => id === dto.registrationSlotId)
      if (!slot) {
        throw new BadRequestException(
          `Registration slot '${dto.registrationSlotId}' does not belong to field '${fieldId}'`,
        )
      }
      if (dto.participantCount > slot.maxParticipantsPerRegistration) {
        throw new BadRequestException(
          `At most ${slot.maxParticipantsPerRegistration} participants can be registered at a time`,
        )
      }

      await this.expireReservations(instanceIdsOf(slots), transaction)

      const otherInstanceIds = instanceIdsOf(slots).filter(
        (instanceId) => instanceId !== slot.instanceId,
      )
      if (otherInstanceIds.length > 0) {
        await this.participantModel.destroy({
          where: {
            applicationId,
            instanceId: { [Op.in]: otherInstanceIds },
          },
          transaction,
        })
      }

      const existing = await this.participantModel.findAll({
        where: { applicationId, instanceId: slot.instanceId },
        order: [['created', 'ASC']],
        transaction,
      })

      if (dto.participantCount > 0) {
        await this.assertSeatsAvailable(
          slot,
          applicationId,
          dto.participantCount,
          transaction,
        )
      }

      // Rows that already have a participant filled in are kept first.
      const ordered = [...existing].sort(
        (a, b) => Number(!a.nationalId) - Number(!b.nationalId),
      )
      const keep = ordered.slice(0, dto.participantCount)
      const remove = ordered.slice(dto.participantCount)

      if (remove.length > 0) {
        await this.participantModel.destroy({
          where: { id: { [Op.in]: remove.map(({ id }) => id) } },
          transaction,
        })
      }

      await this.renewReservations(keep, slot.instanceId, transaction)

      const missing = dto.participantCount - keep.length
      if (missing > 0) {
        const reservedAt = new Date()
        await this.participantModel.bulkCreate(
          Array.from(
            { length: missing },
            () =>
              ({
                applicationId,
                instanceId: slot.instanceId,
                status: RegistrationParticipantStatus.RESERVED,
                reservedAt,
                ...(shouldMockParticipants(application.isTest) &&
                  mockParticipant()),
              } as RegistrationParticipant),
          ),
          { transaction },
        )
      }

      await this.assignWaitingList(slot, applicationId, transaction)

      return this.buildStatus(application, fieldId, slots, transaction)
    })
  }

  // Participants that do not get a seat are put on the waiting list straight
  // away. They do not hold seats, so they do not block other applications.
  private async assignWaitingList(
    slot: RegistrationSlot,
    applicationId: string,
    transaction: Transaction,
  ): Promise<void> {
    const rows = await this.participantModel.findAll({
      where: { applicationId, instanceId: slot.instanceId },
      order: [['created', 'ASC']],
      transaction,
    })
    const seats = await this.seatsForApplication(
      slot,
      applicationId,
      rows,
      transaction,
    )
    for (const [index, row] of rows.entries()) {
      const status =
        index < seats
          ? RegistrationParticipantStatus.RESERVED
          : RegistrationParticipantStatus.WAITING_LIST
      if (row.status !== status) {
        row.status = status
        await row.save({ transaction })
      }
    }
  }

  async updateParticipant(
    user: User,
    id: string,
    dto: UpdateRegistrationParticipantDto,
  ): Promise<RegistrationParticipantDto> {
    return this.sequelize.transaction(async (transaction) => {
      const participant = await this.participantModel.findByPk(id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      if (!participant) {
        throw new NotFoundException(
          `Registration participant with id '${id}' not found`,
        )
      }

      const application = await this.getAccessibleApplication(
        user,
        participant.applicationId,
        transaction,
      )
      this.assertDraft(application)

      if (dto.nationalId !== undefined) {
        const nationalId = dto.nationalId?.replace(/\D/g, '') || null
        if (nationalId && !kennitala.isValid(nationalId)) {
          throw new BadRequestException(
            `'${dto.nationalId}' is not a valid national id`,
          )
        }
        participant.nationalId = nationalId
      }
      if (dto.name !== undefined) {
        participant.name = dto.name
      }
      if (dto.contactInfo !== undefined) {
        participant.contactInfo = dto.contactInfo
          ? { ...participant.contactInfo, ...dto.contactInfo }
          : null
      }

      try {
        await participant.save({ transaction })
      } catch (error) {
        if (error instanceof UniqueConstraintError) {
          throw new ConflictException(
            'A participant with this national id is already registered in the slot',
          )
        }
        throw error
      }

      return RegistrationParticipantsService.toDto(participant)
    })
  }

  /**
   * Validates the registrations of an application that is being submitted and
   * renews expired reservations if seats are still available. Status changes
   * are applied by calling `finalize` once the submission has succeeded.
   */
  async prepareSubmit(
    applicationId: string,
    fields: RegistrationFieldSubmitInfo[],
    transaction: Transaction,
  ): Promise<RegistrationSubmitPlan> {
    const noop: RegistrationSubmitPlan = {
      statuses: new Map(),
      finalize: async () => undefined,
    }
    if (fields.length === 0) {
      return noop
    }

    const slots = withInstanceId(
      await this.registrationSlotModel.findAll({
        where: { fieldId: { [Op.in]: fields.map(({ id }) => id) } },
        transaction,
      }),
    )
    await this.lockInstances(instanceIdsOf(slots), transaction)
    await this.expireReservations(instanceIdsOf(slots), transaction)

    const isVisible = (slot: RegistrationSlot) =>
      Boolean(fields.find(({ id }) => id === slot.fieldId)?.isVisible)
    const visibleInstanceIds = instanceIdsOf(slots.filter(isVisible))
    const hiddenInstanceIds = instanceIdsOf(
      slots.filter((slot) => !isVisible(slot)),
    ).filter((instanceId) => !visibleInstanceIds.includes(instanceId))
    if (hiddenInstanceIds.length > 0) {
      await this.participantModel.destroy({
        where: {
          applicationId,
          instanceId: { [Op.in]: hiddenInstanceIds },
        },
        transaction,
      })
    }

    const updates: {
      ids: string[]
      status: RegistrationParticipantStatus
      instanceId: string
    }[] = []

    for (const field of fields.filter(({ isVisible }) => isVisible)) {
      const fieldSlots = slots.filter(({ fieldId }) => fieldId === field.id)
      const rows = await this.participantModel.findAll({
        where: {
          applicationId,
          instanceId: { [Op.in]: instanceIdsOf(fieldSlots) },
        },
        order: [['created', 'ASC']],
        transaction,
      })

      if (rows.length === 0) {
        if (field.isRequired) {
          return { ...noop, validationError: submitErrors.missingRegistration }
        }
        continue
      }

      const slot = fieldSlots.find(
        ({ instanceId }) => instanceId === rows[0].instanceId,
      ) as RegistrationSlot

      // Expired reservations are not renewed here, the applicant has to
      // reserve the seats again before submitting.
      if (
        rows.some(
          ({ status }) => status === RegistrationParticipantStatus.CANCELLED,
        )
      ) {
        return { ...noop, validationError: submitErrors.reservationExpired }
      }

      if (rows.some(({ nationalId }) => !nationalId)) {
        return { ...noop, validationError: submitErrors.missingNationalId }
      }

      const ids = rows.map(({ id }) => id)
      const seatsForApplication = await this.seatsForApplication(
        slot,
        applicationId,
        rows,
        transaction,
      )

      updates.push({
        ids: ids.slice(0, seatsForApplication),
        status: RegistrationParticipantStatus.REGISTERED,
        instanceId: slot.instanceId,
      })
      updates.push({
        ids: ids.slice(seatsForApplication),
        status: RegistrationParticipantStatus.WAITING_LIST,
        instanceId: slot.instanceId,
      })
    }

    return {
      statuses: new Map(
        updates.flatMap(({ ids, status }) =>
          ids.map((id) => [id, status] as const),
        ),
      ),
      finalize: async () => {
        for (const { ids, status, instanceId } of updates) {
          if (ids.length === 0) continue
          if (status !== RegistrationParticipantStatus.WAITING_LIST) {
            await this.participantModel.update(
              { status },
              { where: { id: { [Op.in]: ids } }, transaction },
            )
            continue
          }
          const lastPosition =
            ((await this.participantModel.max('position', {
              where: {
                instanceId,
                status: RegistrationParticipantStatus.WAITING_LIST,
              },
              transaction,
            })) as number | null) ?? 0
          for (const [index, id] of ids.entries()) {
            await this.participantModel.update(
              { status, position: lastPosition + index + 1 },
              { where: { id }, transaction },
            )
          }
        }
      },
    }
  }

  /**
   * Registration values only store the id of a registration participant. This
   * fills in the participant details from the registration participants of
   * the application, which are the source of truth. Ids that do not belong to
   * the application are left unresolved.
   */
  async applyParticipants(
    application: ApplicationDto,
    transaction?: Transaction,
    statusOverrides?: Map<string, RegistrationParticipantStatus>,
  ): Promise<void> {
    const values = (application.sections ?? []).flatMap((section) =>
      (section.screens ?? []).flatMap((screen) =>
        (screen.fields ?? [])
          .filter(({ fieldType }) => fieldType === FieldTypesEnum.REGISTRATION)
          .flatMap(({ values }) => values ?? []),
      ),
    )
    const participantIds = values.flatMap((value) =>
      value?.json?.participantId ? [value.json.participantId] : [],
    )
    if (!application.id || participantIds.length === 0) return

    const participants = await this.participantModel.findAll({
      where: { id: { [Op.in]: participantIds }, applicationId: application.id },
      transaction,
    })

    for (const value of values) {
      const participant = participants.find(
        ({ id }) => id === value?.json?.participantId,
      )
      if (!value || !participant) continue
      value.json = {
        participantId: participant.id,
        name: participant.name,
        nationalId: participant.nationalId ?? undefined,
        status:
          statusOverrides?.get(participant.id) ??
          currentStatus(
            participant,
            application.status === ApplicationStatus.DRAFT,
          ),
        email: participant.contactInfo?.email ?? undefined,
        phoneNumber: participant.contactInfo?.phone ?? undefined,
      }
    }
  }

  static toDto(
    participant: RegistrationParticipant,
  ): RegistrationParticipantDto {
    return {
      id: participant.id,
      instanceId: participant.instanceId,
      nationalId: participant.nationalId ?? null,
      name: participant.name,
      contactInfo: participant.contactInfo ?? null,
      status: participant.status,
      position: participant.position ?? null,
      reservedAt: participant.reservedAt,
    }
  }

  private async buildStatus(
    application: Application,
    fieldId: string,
    slots: RegistrationSlot[],
    transaction?: Transaction,
  ): Promise<RegistrationStatusDto> {
    const instanceIds = instanceIdsOf(slots)
    const seatHolders = await Promise.all(
      slots.map((slot) =>
        this.participantModel.count({
          where: {
            instanceId: slot.instanceId,
            status: { [Op.in]: SEAT_HOLDING_STATUSES },
          },
          transaction,
        }),
      ),
    )
    const participants = instanceIds.length
      ? await this.participantModel.findAll({
          where: {
            applicationId: application.id,
            instanceId: { [Op.in]: instanceIds },
          },
          order: [['created', 'ASC']],
          transaction,
        })
      : []

    const slotDtos: RegistrationSlotAvailabilityDto[] = slots
      .map((slot, index) => ({ slot, holding: seatHolders[index] }))
      .sort((a, b) => compareSlots(a.slot, b.slot))
      .map(({ slot, holding }) => {
        const ownHolding = participants.filter(
          ({ instanceId, status }) =>
            instanceId === slot.instanceId &&
            SEAT_HOLDING_STATUSES.includes(status),
        ).length
        const availableSeats =
          slot.maxParticipants == null
            ? null
            : Math.max(0, slot.maxParticipants - holding)
        const maxSelectable =
          availableSeats == null || slot.allowWaitingList
            ? slot.maxParticipantsPerRegistration
            : Math.min(
                slot.maxParticipantsPerRegistration,
                availableSeats + ownHolding,
              )
        return {
          ...RegistrationSlotsService.toDto(slot),
          availableSeats,
          maxSelectable,
        }
      })

    const selectedSlot = slots.find(
      ({ instanceId }) => instanceId === participants[0]?.instanceId,
    )

    return {
      fieldId,
      slots: slotDtos,
      selectedSlotId: selectedSlot?.id ?? null,
      reservationExpired:
        application.status === ApplicationStatus.DRAFT &&
        participants.some(
          ({ status }) => status === RegistrationParticipantStatus.CANCELLED,
        ),
      participants: participants.map(RegistrationParticipantsService.toDto),
    }
  }

  /**
   * Number of the application's participants that get a seat in the slot when
   * it is submitted, in the order they were added. The rest go on the waiting
   * list. Registered participants and reservations made before the
   * application's own keep their seats ahead of it.
   */
  private async seatsForApplication(
    slot: RegistrationSlot,
    applicationId: string,
    rows: RegistrationParticipant[],
    transaction?: Transaction,
  ): Promise<number> {
    if (!slot.allowWaitingList || slot.maxParticipants == null) {
      return rows.length
    }
    const registered = await this.participantModel.count({
      where: {
        instanceId: slot.instanceId,
        applicationId: { [Op.ne]: applicationId },
        status: RegistrationParticipantStatus.REGISTERED,
      },
      transaction,
    })
    // Expired reservations are renewed when submitting, so they count as now.
    const earliestReservation = new Date(
      Math.min(
        ...rows.map(({ status, reservedAt }) =>
          status === RegistrationParticipantStatus.CANCELLED
            ? Date.now()
            : reservedAt.getTime(),
        ),
      ),
    )
    const reservedEarlier = await this.participantModel.count({
      where: {
        instanceId: slot.instanceId,
        applicationId: { [Op.ne]: applicationId },
        status: RegistrationParticipantStatus.RESERVED,
        reservedAt: { [Op.lt]: earliestReservation },
      },
      transaction,
    })
    return Math.max(0, slot.maxParticipants - registered - reservedEarlier)
  }

  private async expireReservations(
    instanceIds: string[],
    transaction?: Transaction,
  ): Promise<void> {
    if (instanceIds.length === 0) return
    await this.participantModel.update(
      { status: RegistrationParticipantStatus.CANCELLED },
      {
        where: {
          instanceId: { [Op.in]: instanceIds },
          reservedAt: {
            [Op.lt]: new Date(
              Date.now() - RESERVATION_TIMEOUT_MINUTES * 60 * 1000,
            ),
          },
          // Waiting list places of submitted applications are final
          [Op.or]: [
            { status: RegistrationParticipantStatus.RESERVED },
            {
              status: RegistrationParticipantStatus.WAITING_LIST,
              applicationId: {
                [Op.in]: this.sequelize.literal(
                  `(SELECT "id" FROM "application" WHERE "status" = '${ApplicationStatus.DRAFT}')`,
                ),
              },
            },
          ],
        },
        transaction,
      },
    )
  }

  // Marks rows as reserved again. National ids that someone else has taken in
  // the meantime are cleared so the unique index is not violated.
  private async renewReservations(
    rows: RegistrationParticipant[],
    instanceId: string,
    transaction: Transaction,
  ): Promise<void> {
    const reservedAt = new Date()
    for (const row of rows) {
      if (row.nationalId) {
        const taken = await this.participantModel.count({
          where: {
            id: { [Op.ne]: row.id },
            instanceId,
            nationalId: row.nationalId,
            status: { [Op.ne]: RegistrationParticipantStatus.CANCELLED },
          },
          transaction,
        })
        if (taken > 0) {
          row.nationalId = null
          row.name = ''
        }
      }
      row.status = RegistrationParticipantStatus.RESERVED
      row.reservedAt = reservedAt
      await row.save({ transaction })
    }
  }

  private async assertSeatsAvailable(
    slot: RegistrationSlot,
    applicationId: string,
    participantCount: number,
    transaction: Transaction,
  ): Promise<void> {
    if (slot.allowWaitingList || slot.maxParticipants == null) return
    const othersHoldingSeats = await this.countSeatHolders(
      slot.instanceId,
      applicationId,
      transaction,
    )
    if (othersHoldingSeats + participantCount > slot.maxParticipants) {
      throw new ConflictException(
        `Only ${Math.max(
          0,
          slot.maxParticipants - othersHoldingSeats,
        )} seats are available in registration slot '${slot.id}'`,
      )
    }
  }

  private countSeatHolders(
    instanceId: string,
    excludedApplicationId: string,
    transaction: Transaction,
  ): Promise<number> {
    return this.participantModel.count({
      where: {
        instanceId,
        applicationId: { [Op.ne]: excludedApplicationId },
        status: { [Op.in]: SEAT_HOLDING_STATUSES },
      },
      transaction,
    })
  }

  private assertDraft(application: Application): void {
    if (application.status !== ApplicationStatus.DRAFT) {
      throw new ConflictException(
        `Application with id '${application.id}' is not a draft`,
      )
    }
  }

  private async getAccessibleApplication(
    user: User,
    applicationId: string,
    transaction?: Transaction,
  ): Promise<Application> {
    const application = await this.applicationModel.findByPk(applicationId, {
      transaction,
    })
    if (!application || application.pruned) {
      throw new NotFoundException(
        `Application with id '${applicationId}' not found`,
      )
    }

    if (
      application.nationalId !== user.nationalId ||
      application.actorNationalId !==
        (user.actor?.nationalId ?? user.nationalId)
    ) {
      throw new ForbiddenException(
        `User does not have access to application '${applicationId}'`,
      )
    }

    const form = await this.formModel.findByPk(application.formId, {
      transaction,
    })
    if (!form) {
      throw new NotFoundException(
        `Form with id '${application.formId}' not found`,
      )
    }
    if (form.isInaccessible || form.status === FormStatus.ARCHIVED) {
      throw new ForbiddenException(`Form with id '${form.id}' is inaccessible`)
    }
    if (!hasRequiredDelegation(user, form.delegations ?? [])) {
      throw new ForbiddenException(
        `User does not have access to application '${applicationId}'`,
      )
    }

    return application
  }

  private async getFieldSlots(
    application: Application,
    fieldId: string,
    transaction?: Transaction,
  ): Promise<RegistrationSlot[]> {
    const field = await this.fieldModel.findByPk(fieldId, { transaction })
    if (!field || field.fieldType !== FieldTypesEnum.REGISTRATION) {
      throw new NotFoundException(
        `Registration field with id '${fieldId}' not found`,
      )
    }
    const screen = await this.screenModel.findByPk(field.screenId, {
      transaction,
    })
    const section = screen
      ? await this.sectionModel.findByPk(screen.sectionId, { transaction })
      : null
    if (!section || section.formId !== application.formId) {
      throw new BadRequestException(
        `Field '${fieldId}' does not belong to application '${application.id}'`,
      )
    }

    return withInstanceId(
      await this.registrationSlotModel.findAll({
        where: { fieldId },
        transaction,
      }),
    )
  }

  // Slots in different forms can share an instance id, so seats are guarded
  // with an advisory lock per instance id rather than a lock on slot rows. The
  // locks are taken in a fixed order so concurrent requests cannot deadlock.
  private async lockInstances(
    instanceIds: string[],
    transaction: Transaction,
  ): Promise<void> {
    for (const instanceId of [...instanceIds].sort()) {
      await this.sequelize.query(
        'SELECT pg_advisory_xact_lock(hashtext(:instanceId))',
        { replacements: { instanceId }, transaction },
      )
    }
  }
}

// Slots without an instance id cannot take registrations because the
// participants would be shared with every other slot missing one. Only the
// first slot of each instance id is used.
const withInstanceId = (slots: RegistrationSlot[]) =>
  slots.filter(
    (slot, index) =>
      slot.instanceId.trim() !== '' &&
      slots.findIndex(({ instanceId }) => instanceId === slot.instanceId) ===
        index,
  )

const instanceIdsOf = (slots: RegistrationSlot[]) => [
  ...new Set(slots.map(({ instanceId }) => instanceId)),
]

// A reservation, or a waiting list place of a draft, counts as expired as soon
// as its time is up, even before expireReservations has cancelled it.
const currentStatus = (
  participant: RegistrationParticipant,
  isDraft: boolean,
) =>
  (participant.status === RegistrationParticipantStatus.RESERVED ||
    (isDraft &&
      participant.status === RegistrationParticipantStatus.WAITING_LIST)) &&
  participant.reservedAt.getTime() <
    Date.now() - RESERVATION_TIMEOUT_MINUTES * 60 * 1000
    ? RegistrationParticipantStatus.CANCELLED
    : participant.status

const compareSlots = (a: RegistrationSlot, b: RegistrationSlot) =>
  (a.startDate?.getTime() ?? Number.MAX_SAFE_INTEGER) -
    (b.startDate?.getTime() ?? Number.MAX_SAFE_INTEGER) ||
  a.created.getTime() - b.created.getTime()

const hasRequiredDelegation = (user: User, delegations: string[]) => {
  const types = user.delegationType ?? []
  if (
    types.includes(AuthDelegationType.ProcurationHolder) ||
    types.includes(AuthDelegationType.GeneralMandate) ||
    types.includes(AuthDelegationType.LegalGuardian)
  ) {
    return true
  }
  if (types.includes(AuthDelegationType.Custom)) {
    return delegations.some((delegation) => user.scope?.includes(delegation))
  }
  return true
}

const submitErrors: Record<
  'missingRegistration' | 'reservationExpired' | 'missingNationalId',
  ValidationErrorDto
> = {
  missingRegistration: {
    hasError: true,
    title: { is: 'Skráning vantar', en: 'Registration missing' },
    message: {
      is: 'Velja þarf tímasetningu og fjölda þátttakenda áður en umsókn er send inn.',
      en: 'Choose a time slot and number of participants before submitting.',
    },
  },
  reservationExpired: {
    hasError: true,
    title: {
      is: 'Tími til að staðfesta bókun er liðinn',
      en: 'Time to confirm the booking has passed',
    },
    message: {
      is: 'Tími til að staðfesta bókun er liðinn. Farðu í skráninguna og taktu sætin frá aftur áður en umsókn er send inn.',
      en: 'The time to confirm the booking has passed. Go to the registration and reserve the seats again before submitting.',
    },
  },
  missingNationalId: {
    hasError: true,
    title: { is: 'Upplýsingar vantar', en: 'Information missing' },
    message: {
      is: 'Fylla þarf út kennitölu allra þátttakenda.',
      en: 'Enter the national id of every participant.',
    },
  },
}
