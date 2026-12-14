import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { DatabaseError, Op, UniqueConstraintError } from 'sequelize'

import { DeviceRegistration } from './device-registration.model'
import { AppLoginDto } from './dto/app-login.dto'
import {
  DeviceRegistrationDto,
  SaveDeviceRegistrationDto,
  UpdateDeviceRegistrationDto,
} from './dto/device-registration.dto'

const SAVE_ATTEMPTS = 3
// IAS's RegistrationIdleLifetimeInDays: an app login unused this long is logged out.
const IDLE_LIFETIME_IN_DAYS = 90
const DEADLOCK_DETECTED = '40P01'

const isConflict = (error: unknown): boolean =>
  error instanceof UniqueConstraintError ||
  (error instanceof DatabaseError &&
    (error.original as { code?: string })?.code === DEADLOCK_DETECTED)

@Injectable()
export class DeviceRegistrationsService {
  constructor(
    @InjectModel(DeviceRegistration)
    private readonly deviceRegistrationModel: typeof DeviceRegistration,
  ) {}

  async findAllForUser(nationalId: string): Promise<AppLoginDto[]> {
    const registrations = await this.deviceRegistrationModel.findAll({
      where: {
        nationalId,
        lastUsed: {
          [Op.gte]: new Date(
            Date.now() - IDLE_LIFETIME_IN_DAYS * 24 * 60 * 60 * 1000,
          ),
        },
      },
      order: [['lastUsed', 'DESC']],
    })

    return registrations.map((r) => ({
      id: r.id,
      deviceName: r.deviceName ?? null,
      created: r.created,
    }))
  }

  /** Removes one of the person's own app logins. False when they have none with this id. */
  async deleteForUser(nationalId: string, id: string): Promise<boolean> {
    const deleted = await this.deviceRegistrationModel.destroy({
      where: { id, nationalId },
    })

    return deleted > 0
  }

  async findByInstallKey(
    clientId: string,
    installKeyThumbprint: string,
  ): Promise<DeviceRegistrationDto | null> {
    const registration = await this.deviceRegistrationModel.findOne({
      where: { clientId, installKeyThumbprint },
    })

    return registration?.toDto() ?? null
  }

  /**
   * Creates or replaces the person's registration for the client: one app
   * login per person. A login on another install replaces the old one, and an
   * install key can only belong to one person.
   */
  async save(input: SaveDeviceRegistrationDto): Promise<DeviceRegistrationDto> {
    // Two logins racing for the same person or install key: the loser starts over.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.saveOnce(input)
      } catch (error) {
        if (attempt >= SAVE_ATTEMPTS || !isConflict(error)) throw error
      }
    }
  }

  private saveOnce(
    input: SaveDeviceRegistrationDto,
  ): Promise<DeviceRegistrationDto> {
    return this.deviceRegistrationModel.sequelize!.transaction(
      async (transaction) => {
        await this.deviceRegistrationModel.destroy({
          where: {
            clientId: input.clientId,
            installKeyThumbprint: input.installKeyThumbprint,
            nationalId: { [Op.ne]: input.nationalId },
          },
          transaction,
        })

        const values = {
          ...input,
          biometricKeyJwk: input.biometricKeyJwk ?? null,
          biometricKeyThumbprint: input.biometricKeyThumbprint ?? null,
          appAttestKeyId: input.appAttestKeyId ?? null,
          appAttestPublicKey: input.appAttestPublicKey ?? null,
          appAttestCounter: input.appAttestCounter ?? null,
          deviceName: input.deviceName ?? null,
          audkenniSimNumber: input.audkenniSimNumber ?? null,
          developmentBuild: input.developmentBuild ?? false,
        }

        const existing = await this.deviceRegistrationModel.findOne({
          where: { nationalId: input.nationalId, clientId: input.clientId },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })

        // Another install gets a new id, so removing the old one by a stale id can't remove it.
        if (
          existing &&
          existing.installKeyThumbprint !== input.installKeyThumbprint
        ) {
          await existing.destroy({ transaction })
        }

        const registration =
          existing &&
          existing.installKeyThumbprint === input.installKeyThumbprint
            ? await existing.update(values, { transaction })
            : await this.deviceRegistrationModel.create(values, { transaction })

        return registration.toDto()
      },
    )
  }

  /**
   * Updates last use and, when given, the biometric key (null clears it), only
   * while the registration still has the install key the caller read. False when
   * it was removed or replaced by a login on another install (a new id), so a
   * stale write can't bring it back. Leaving the biometric fields out leaves the key alone.
   */
  async update(
    id: string,
    input: UpdateDeviceRegistrationDto,
  ): Promise<boolean> {
    const changeBiometricKey = input.biometricKeyJwk !== undefined
    const [updated] = await this.deviceRegistrationModel.update(
      {
        lastUsed: input.lastUsed,
        ...(changeBiometricKey && {
          biometricKeyJwk: input.biometricKeyJwk ?? null,
          biometricKeyThumbprint: input.biometricKeyThumbprint ?? null,
        }),
      },
      { where: { id, installKeyThumbprint: input.installKeyThumbprint } },
    )

    return updated > 0
  }

  /**
   * Only while the registration still has the install key the caller read, so a
   * delete racing a login on the same install can't remove the newer login.
   */
  async delete(id: string, installKeyThumbprint?: string): Promise<void> {
    await this.deviceRegistrationModel.destroy({
      where: { id, ...(installKeyThumbprint && { installKeyThumbprint }) },
    })
  }
}
