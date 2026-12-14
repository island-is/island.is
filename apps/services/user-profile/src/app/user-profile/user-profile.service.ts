import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { isEmail } from 'class-validator'
import addMonths from 'date-fns/addMonths'
import { Op, Transaction } from 'sequelize'
import { Sequelize } from 'sequelize-typescript'

import { DogStatsD } from '@island.is/infra-metrics'
import { isDefined, isSearchTermValid } from '@island.is/shared/utils'
import { AttemptFailed, NoContentException } from '@island.is/nest/problem'
import type { ConfigType } from '@island.is/nest/config'
import {
  DelegationsApi,
  DelegationsControllerGetDelegationRecordsDirectionEnum,
} from '@island.is/clients/auth/delegation-api'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import { Features } from '@island.is/feature-flags'

import { VerificationService } from './verification.service'
import { UserProfile } from './models/userProfile.model'
import { formatPhoneNumber } from './utils/format-phone-number'
import { PatchUserProfileDto } from './dto/patch-user-profile.dto'
import { UserProfileDto } from './dto/user-profile.dto'
import { DataStatus } from './types/dataStatusTypes'
import { NudgeType } from '../types/nudge-type'
import { PaginatedUserProfileDto } from './dto/paginated-user-profile.dto'
import { ClientType } from '../types/ClientType'
import { notificationScopes } from '@island.is/auth/scopes'
import { uuid } from 'uuidv4'
import { UserProfileConfig } from '../../config'
import { ActorProfileEmailDto } from './dto/actor-profile-email.dto'
import {
  ActorProfileDetailsDto,
  ActorProfileDto,
  MeActorProfileDto,
  PaginatedActorProfileDto,
} from './dto/actor-profile.dto'
import { ActorProfile } from './models/actor-profile.model'
import { Emails } from './models/emails.model'
import kennitala from 'kennitala'
// TODO: Remove this - this is a hack to get the feature deployment to deploy user-profile service
export const NUDGE_INTERVAL = 6
export const SKIP_INTERVAL = 1

// Email notifications default to off for company delegations, on for personal
export const getDefaultActorEmailNotifications = (
  fromNationalId: string,
): boolean => !kennitala.isCompany(fromNationalId)

@Injectable()
export class UserProfileService {
  private readonly metrics = new DogStatsD({ prefix: 'user-profile.' })

  constructor(
    @InjectModel(UserProfile)
    private readonly userProfileModel: typeof UserProfile,
    @InjectModel(ActorProfile)
    private readonly delegationPreference: typeof ActorProfile,
    @Inject(VerificationService)
    private readonly verificationService: VerificationService,
    private sequelize: Sequelize,
    @Inject(UserProfileConfig.KEY)
    private config: ConfigType<typeof UserProfileConfig>,
    private readonly delegationsApi: DelegationsApi,
    @InjectModel(Emails)
    private readonly emailModel: typeof Emails,
    @InjectModel(ActorProfile)
    private readonly actorProfileModel: typeof ActorProfile,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  async findAllBySearchTerm(search: string): Promise<PaginatedUserProfileDto> {
    // Validate search term
    if (!isSearchTermValid(search)) {
      throw new BadRequestException('Invalid search term')
    }

    const userProfiles = await this.userProfileModel.findAll({
      include: [
        {
          model: Emails,
          as: 'emails',
          required: false, // still include even if the match is in nationalId or phone
          where: {
            primary: true,
          },
        },
      ],
      where: {
        [Op.or]: [
          { nationalId: search },
          { mobilePhoneNumber: search },
          {
            // This will make Sequelize join on emails, and allow filtering based on it
            '$emails.email$': search,
          },
        ],
      },
    })
    const userProfileDtos = userProfiles.map((userProfile) => ({
      nationalId: userProfile.nationalId,
      email: userProfile.emails?.[0]?.email ?? '',
      mobilePhoneNumber: userProfile.mobilePhoneNumber,
      locale: userProfile.locale,
      mobilePhoneNumberVerified: userProfile.mobilePhoneNumberVerified ?? false,
      emailVerified:
        userProfile.emails?.[0]?.emailStatus === DataStatus.VERIFIED ||
        userProfile.emails?.[0]?.emailStatus === DataStatus.EMPTY,
      documentNotifications: userProfile.documentNotifications,
      emailNotifications: userProfile.emailNotifications,
      smsNotifications: userProfile.smsNotifications,
      lastNudge: userProfile.lastNudge,
      nextNudge: userProfile.nextNudge,
      onlyActionablePriorityNotifications:
        userProfile.onlyActionablePriorityNotifications,
    }))

    return {
      data: userProfileDtos,
      totalCount: userProfileDtos.length,
      pageInfo: {
        hasNextPage: false,
      },
    }
  }

  async findById(
    nationalId: string,
    useMaster = false,
    clientType: ClientType = ClientType.THIRD_PARTY,
  ): Promise<UserProfileDto> {
    const userProfile = await this.userProfileModel.findOne({
      include: [
        {
          model: Emails,
          as: 'emails',
          required: false,
          where: {
            primary: true,
          },
        },
      ],
      where: { nationalId },
      useMaster,
    })

    if (!userProfile) {
      return {
        nationalId,
        email: null,
        mobilePhoneNumber: null,
        locale: null,
        mobilePhoneNumberVerified: false,
        emailVerified: false,
        documentNotifications: true,
        needsNudge: null,
        emailNotifications: true,
        smsNotifications: false,
        isRestricted: false,
        onlyActionablePriorityNotifications: false,
      }
    }

    return this.filterByClientTypeAndRestrictionDate(clientType, userProfile)
  }

  async patch(
    user: {
      nationalId: string
      audkenniSimNumber?: string
    },
    userProfile: PatchUserProfileDto,
  ): Promise<UserProfileDto> {
    const { nationalId, audkenniSimNumber } = user
    const isEmailDefined = isDefined(userProfile.email)
    const isMobilePhoneNumberDefined = isDefined(userProfile.mobilePhoneNumber)

    const audkenniSimSameAsMobilePhoneNumber =
      audkenniSimNumber &&
      isMobilePhoneNumberDefined &&
      this.checkAudkenniSameAsMobilePhoneNumber(
        audkenniSimNumber,
        userProfile.mobilePhoneNumber,
      )

    const shouldVerifyEmail = isEmailDefined && userProfile.email !== ''
    const shouldVerifyMobilePhoneNumber =
      !audkenniSimSameAsMobilePhoneNumber &&
      isMobilePhoneNumberDefined &&
      userProfile.mobilePhoneNumber !== ''

    if (shouldVerifyEmail && !isDefined(userProfile.emailVerificationCode)) {
      throw new BadRequestException('Email verification code is required')
    }

    if (
      shouldVerifyMobilePhoneNumber &&
      !isDefined(userProfile.mobilePhoneNumberVerificationCode)
    ) {
      throw new BadRequestException(
        'Mobile phone number verification code is required',
      )
    }

    let previousNotificationSettings: {
      smsNotifications?: boolean
      documentNotifications?: boolean
      emailNotifications?: boolean
      onlyPriorityNotifications?: boolean
    } = {}

    let isOnlyPrioNotificationsEnabled = false

    await this.sequelize.transaction(async (transaction) => {
      const commonArgs = [nationalId, { transaction, maxTries: 3 }] as const

      if (shouldVerifyEmail) {
        const { confirmed, message, remainingAttempts } =
          await this.verificationService.confirmEmail(
            {
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              email: userProfile.email!,
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              hash: userProfile.emailVerificationCode!,
            },
            ...commonArgs,
          )

        if (!confirmed) {
          // Check if we should throw a BadRequest or an AttemptFailed error
          if (remainingAttempts && remainingAttempts >= 0) {
            throw new AttemptFailed(remainingAttempts, {
              emailVerificationCode: 'Verification code does not match.',
            })
          } else {
            throw new BadRequestException(message)
          }
        }
      }

      if (shouldVerifyMobilePhoneNumber) {
        const { confirmed, message, remainingAttempts } =
          await this.verificationService.confirmSms(
            {
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              mobilePhoneNumber: userProfile.mobilePhoneNumber!,
              // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
              code: userProfile.mobilePhoneNumberVerificationCode!,
            },
            ...commonArgs,
          )

        if (confirmed === false) {
          // Check if we should throw a BadRequest or an AttemptFailed error
          if (remainingAttempts && remainingAttempts >= 0) {
            throw new AttemptFailed(remainingAttempts, {
              smsVerificationCode: 'Verification code does not match.',
            })
          } else if (remainingAttempts === -1) {
            throw new AttemptFailed(0)
          } else {
            throw new BadRequestException(message)
          }
        }
      }

      const formattedPhoneNumber = isMobilePhoneNumberDefined
        ? formatPhoneNumber(userProfile.mobilePhoneNumber)
        : undefined

      const currentUserProfile = await this.userProfileModel.findOne({
        include: {
          model: Emails,
          as: 'emails',
          required: false,
          where: {
            primary: true,
          },
        },
        where: { nationalId },
        transaction,
        useMaster: true,
      })

      previousNotificationSettings = {
        smsNotifications: currentUserProfile?.smsNotifications ?? undefined,
        documentNotifications:
          currentUserProfile?.documentNotifications ?? undefined,
        emailNotifications: currentUserProfile?.emailNotifications ?? undefined,
        onlyPriorityNotifications:
          currentUserProfile?.onlyActionablePriorityNotifications,
      }

      // Check if SMS notifications feature is enabled
      const isSmsNotificationEnabled = await this.featureFlagService.getValue(
        Features.isSmsNotificationEnabled,
        false,
      )

      // Only allow SMS notification updates if feature flag is enabled
      const smsNotificationsUpdate =
        isDefined(userProfile.smsNotifications) && isSmsNotificationEnabled
          ? { smsNotifications: userProfile.smsNotifications }
          : {}

      // Check if Only Priority Notification feature flag is enabled
      isOnlyPrioNotificationsEnabled = await this.featureFlagService.getValue(
        Features.isOnlyActionablePriorityNotificationsEnabled,
        false,
      )

      const onlyPrioNotificationsUpdate =
        isDefined(userProfile.onlyActionablePriorityNotifications) &&
        isOnlyPrioNotificationsEnabled
          ? {
              onlyActionablePriorityNotifications:
                userProfile.onlyActionablePriorityNotifications,
            }
          : {}

      const update = {
        nationalId,
        ...(isMobilePhoneNumberDefined && {
          mobilePhoneNumber: formattedPhoneNumber || null,
          mobilePhoneNumberVerified: formattedPhoneNumber !== '',
          mobileStatus: formattedPhoneNumber
            ? DataStatus.VERIFIED
            : currentUserProfile?.mobileStatus === DataStatus.NOT_VERIFIED
            ? DataStatus.NOT_DEFINED
            : DataStatus.EMPTY,
        }),
        ...(isDefined(userProfile.locale) && {
          locale: userProfile.locale,
        }),
        ...(isDefined(userProfile.emailNotifications) && {
          emailNotifications: userProfile.emailNotifications,
        }),
        ...(isDefined(userProfile.documentNotifications) && {
          documentNotifications: userProfile.documentNotifications,
        }),
        ...smsNotificationsUpdate,
        ...onlyPrioNotificationsUpdate,
      }

      const updateEmailVerified = isEmailDefined
        ? userProfile.email !== ''
        : undefined

      // Calculate the email status based on the current user profile and the input
      const calculatedEmailStatus = isEmailDefined
        ? userProfile.email
          ? DataStatus.VERIFIED
          : currentUserProfile?.emails?.[0]?.emailStatus ===
            DataStatus.NOT_VERIFIED
          ? DataStatus.NOT_DEFINED
          : DataStatus.EMPTY
        : (currentUserProfile?.emails?.[0]?.emailStatus as DataStatus) ||
          DataStatus.EMPTY

      await this.userProfileModel.upsert(
        {
          ...update,
          lastNudge: new Date(),
          nextNudge: addMonths(
            new Date(),
            this.hasUnverifiedOrNotDefinedData({
              email: isEmailDefined
                ? userProfile.email
                : currentUserProfile?.emails?.[0]?.email,
              mobilePhoneNumber: isMobilePhoneNumberDefined
                ? update.mobilePhoneNumber
                : currentUserProfile?.mobilePhoneNumber,
              emailStatus: calculatedEmailStatus,
              emailVerified:
                updateEmailVerified ??
                currentUserProfile?.emails?.[0]?.emailStatus ===
                  DataStatus.VERIFIED,
              mobileStatus:
                update.mobileStatus ??
                (currentUserProfile?.mobileStatus as DataStatus),
              mobilePhoneNumberVerified:
                update.mobilePhoneNumberVerified ??
                currentUserProfile?.mobilePhoneNumberVerified,
            })
              ? SKIP_INTERVAL
              : NUDGE_INTERVAL,
          ),
        },
        { transaction },
      )

      // Now lets check if the email is already in the database
      if (isEmailDefined) {
        // Lets find the primary email and set it to false
        const primaryEmail = await this.emailModel.findOne({
          where: {
            nationalId,
            primary: true,
          },
          transaction,
          useMaster: true,
        })

        if (primaryEmail) {
          // Set the primary email to false
          await primaryEmail.update({ primary: false }, { transaction })
        }

        if (isEmailDefined && userProfile.email !== '') {
          const email = await this.emailModel.findOne({
            where: {
              email: userProfile.email,
              nationalId,
            },
            transaction,
            useMaster: true,
          })

          if (email) {
            await email.update(
              {
                primary: true,
                emailStatus: calculatedEmailStatus,
              },
              { transaction },
            )
          } else {
            // This is a workaround to ensure that the primary email is created after the user profile is created
            await this.emailModel.create(
              {
                id: uuid(),
                email: userProfile.email || null,
                primary: true,
                nationalId,
                emailStatus:
                  isEmailDefined && userProfile.email
                    ? DataStatus.VERIFIED
                    : DataStatus.NOT_DEFINED,
              },
              { transaction },
            )
          }
        }
      }
    })

    // Emit metrics for notification setting changes (only when value actually changed)
    if (
      isDefined(userProfile.smsNotifications) &&
      userProfile.smsNotifications !==
        previousNotificationSettings.smsNotifications
    ) {
      this.metrics.increment('notification.setting.changed', 1, {
        setting: 'sms',
        value: userProfile.smsNotifications ? 'on' : 'off',
      })
    }
    if (
      isDefined(userProfile.documentNotifications) &&
      userProfile.documentNotifications !==
        previousNotificationSettings.documentNotifications
    ) {
      this.metrics.increment('notification.setting.changed', 1, {
        setting: 'push',
        value: userProfile.documentNotifications ? 'on' : 'off',
      })
    }
    if (
      isDefined(userProfile.emailNotifications) &&
      userProfile.emailNotifications !==
        previousNotificationSettings.emailNotifications
    ) {
      this.metrics.increment('notification.setting.changed', 1, {
        setting: 'email',
        value: userProfile.emailNotifications ? 'on' : 'off',
      })
    }
    if (
      isOnlyPrioNotificationsEnabled &&
      isDefined(userProfile.onlyActionablePriorityNotifications) &&
      userProfile.onlyActionablePriorityNotifications !==
        previousNotificationSettings.onlyPriorityNotifications
    ) {
      this.metrics.increment('notification.setting.changed', 1, {
        setting: 'onlyActionablePriorityNotifications',
        value: userProfile.onlyActionablePriorityNotifications ? 'on' : 'off',
      })
    }

    return this.findById(nationalId, true, ClientType.FIRST_PARTY)
  }

  async getActorProfilesDetails(
    nationalId: string,
  ): Promise<ActorProfileDetailsDto[]> {
    const actorProfiles = await this.actorProfileModel.findAll({
      where: { toNationalId: nationalId },
      include: [
        {
          model: Emails,
          as: 'emails',
        },
      ],
    })

    return actorProfiles.map((actorProfile): ActorProfileDetailsDto => {
      const email = actorProfile.emails || null

      if (!email) {
        return {
          emailStatus: DataStatus.EMPTY,
          email: null,
          needsNudge: null,
          nationalId: actorProfile.fromNationalId,
          emailNotifications: actorProfile.emailNotifications,
          emailVerified: false,
        }
      }

      return {
        emailStatus: email.emailStatus,
        email: email.email,
        needsNudge: this.checkNeedsNudge({
          email: email.email,
          emailStatus: email.emailStatus,
          nextNudge: actorProfile.nextNudge,
          shouldValidatePhoneNumber: false,
        }),
        nationalId: actorProfile.fromNationalId,
        emailNotifications: actorProfile.emailNotifications,
        emailVerified: email.emailStatus === DataStatus.VERIFIED,
      }
    })
  }

  async createEmailVerification({
    nationalId,
    email,
  }: {
    nationalId: string
    email: string
  }) {
    if (!isEmail(email)) {
      throw new BadRequestException('Email is invalid')
    }
    await this.verificationService.createEmailVerification(nationalId, email, 3)
  }

  async createSmsVerification({
    nationalId,
    mobilePhoneNumber,
  }: {
    nationalId: string
    mobilePhoneNumber: string
  }) {
    await this.verificationService.createSmsVerification(
      {
        nationalId,
        mobilePhoneNumber,
      },
      3,
    )
  }

  /**
   * Confirms the nudge for the user
   * Moves the next nudge date to 6 months from now if the user has skipped the overview
   * Moves the next nudge date to 1 month from now if the user has skipped the email or mobile phone number
   * Sets the email and mobile phone number status to empty if the user has skipped the overview, that means the user has seen the nudge and acknowledged that the data is empty
   * Sets the email and mobile phone number status to empty if the user has skipped the email or mobile phone number, that means the user has seen the nudge and acknowledged that the data is empty
   * @param nationalId
   * @param nudgeType
   */
  async confirmNudge(nationalId: string, nudgeType: NudgeType): Promise<void> {
    const date = new Date()

    const currentProfile = await this.userProfileModel.findOne({
      where: { nationalId },
    })

    const upsertPayload = {
      nationalId,
      lastNudge: date,
      nextNudge: addMonths(
        date,
        nudgeType === NudgeType.NUDGE ? NUDGE_INTERVAL : SKIP_INTERVAL,
      ),
      ...(currentProfile?.mobileStatus === DataStatus.NOT_DEFINED &&
        nudgeType === NudgeType.NUDGE && {
          mobileStatus: DataStatus.EMPTY,
        }),
    }

    await this.sequelize.transaction(async (t) => {
      if (!currentProfile) {
        await this.userProfileModel.create(upsertPayload, {
          transaction: t,
          useMaster: true,
        })
      } else {
        await this.userProfileModel.update(upsertPayload, {
          where: { nationalId },
          transaction: t,
        })

        const primaryEmail = await this.emailModel.findOne({
          where: { nationalId, primary: true },
          transaction: t,
          useMaster: true,
        })

        if (
          primaryEmail &&
          primaryEmail.emailStatus === DataStatus.NOT_DEFINED &&
          nudgeType === NudgeType.NUDGE
        ) {
          await primaryEmail.update(
            { emailStatus: DataStatus.EMPTY },
            { transaction: t },
          )
        }
      }
    })
  }

  async findOrCreateUserProfile(nationalId: string, transaction?: Transaction) {
    // Check if nationalId is valid
    if (!kennitala.isValid(nationalId)) {
      throw new BadRequestException('Invalid national ID')
    }

    // Check if user profile already exists
    const userProfile = await this.userProfileModel.findOne({
      where: { nationalId },
      transaction,
      useMaster: true,
    })

    if (userProfile) {
      return userProfile
    }

    return await this.userProfileModel
      .create({ nationalId }, { transaction, useMaster: true })
      .catch((error) => {
        console.log('Error creating user profile', error)
        throw error
      })
  }

  /**
   * Sets the specified email as the primary email for the user.
   * Also updates the lastNudge and nextNudge dates on the user profile.
   * @param nationalId The national ID of the user.
   * @param emailId The ID of the email to set as primary.
   * @returns The updated UserProfileDto.
   */
  async setEmailAsPrimary(
    nationalId: string,
    emailId: string,
  ): Promise<UserProfileDto> {
    await this.sequelize.transaction(async (transaction) => {
      // 1. Find the current primary email and set primary=false
      const currentPrimary = await this.emailModel.findOne({
        where: { nationalId, primary: true },
        transaction,
        useMaster: true, // Ensure we read the latest data
      })
      if (currentPrimary && currentPrimary.id !== emailId) {
        await currentPrimary.update({ primary: false }, { transaction })
      }

      // 2. Find the target email and set primary=true
      const newPrimary = await this.emailModel.findOne({
        where: { id: emailId, nationalId },
        transaction,
        useMaster: true,
      })
      if (!newPrimary) {
        throw new BadRequestException(
          `Email with id ${emailId} not found for user.`,
        )
      }

      // 3. Check if email is verified before setting as primary
      if (newPrimary.emailStatus !== DataStatus.VERIFIED) {
        throw new BadRequestException(
          'Cannot set unverified email as primary email',
        )
      }

      // 4. Set the email as primary
      if (!newPrimary.primary) {
        await newPrimary.update({ primary: true }, { transaction })
      }

      // 5. Update UserProfile nudge dates
      const userProfile = await this.userProfileModel.findOne({
        where: { nationalId },
        transaction,
        useMaster: true,
      })

      if (!userProfile) {
        // This case should ideally not happen if an email exists for the user,
        // but handle defensively.
        // If no profile exists, setting a primary email implies creating one
        // or assuming one should exist. Let's throw for now.
        throw new Error(
          `UserProfile not found for nationalId ${nationalId} during primary email update.`,
        )
      }

      const emailStatus = newPrimary.emailStatus as DataStatus
      const mobileStatus = userProfile?.mobileStatus as DataStatus

      const hasUnverified = this.hasUnverifiedOrNotDefinedData({
        email: newPrimary.email,
        emailStatus: emailStatus,
        emailVerified: emailStatus === DataStatus.VERIFIED,
        mobilePhoneNumber: userProfile.mobilePhoneNumber,
        mobileStatus: mobileStatus,
        mobilePhoneNumberVerified: userProfile.mobilePhoneNumberVerified,
      })

      await userProfile.update(
        {
          lastNudge: new Date(),
          nextNudge: addMonths(
            new Date(),
            hasUnverified ? SKIP_INTERVAL : NUDGE_INTERVAL,
          ),
        },
        { transaction },
      )
    })

    // Return the updated profile
    return this.findById(nationalId, true, ClientType.FIRST_PARTY)
  }

  // Fetches actor profiles (delegation notification preferences) for the current user.
  async getActorProfiles(
    toNationalId: string,
  ): Promise<PaginatedActorProfileDto> {
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)

    // Filter out duplicate delegations
    incomingDelegations.data = incomingDelegations.data.filter(
      (delegation, index, self) =>
        index ===
        self.findIndex(
          (d) =>
            d.fromNationalId === delegation.fromNationalId &&
            d.toNationalId === delegation.toNationalId,
        ),
    )

    const emailPreferences = await this.delegationPreference.findAll({
      where: {
        toNationalId,
        fromNationalId: incomingDelegations.data.map((d) => d.fromNationalId),
      },
      include: [
        {
          model: Emails,
          as: 'emails',
          attributes: ['email', 'emailStatus'],
        },
      ],
    })

    let primaryEmailLoad: Promise<{
      email: string | null
      emailVerified: boolean
    }> | null = null
    const loadPrimaryEmail = (): Promise<{
      email: string | null
      emailVerified: boolean
    }> => {
      if (!primaryEmailLoad) {
        primaryEmailLoad = this.findById(
          toNationalId,
          true,
          ClientType.FIRST_PARTY,
        ).then((profile) => ({
          email: profile.email ?? null,
          emailVerified: profile.emailVerified,
        }))
      }
      return primaryEmailLoad
    }

    const actorProfiles = await Promise.all(
      incomingDelegations.data.map(async (delegation) => {
        const emailPreference = emailPreferences.find(
          (preference) =>
            preference.fromNationalId === delegation.fromNationalId,
        )

        if (!emailPreference) {
          const { email, emailVerified } = await loadPrimaryEmail()
          return {
            fromNationalId: delegation.fromNationalId,
            emailNotifications: getDefaultActorEmailNotifications(
              delegation.fromNationalId,
            ),
            email,
            emailVerified,
            onlyActionablePriorityNotifications: false,
          }
        }

        const dto = emailPreference.toDto()
        // When actor profile exists but no email chosen yet (emailsId null), show primary email from the user profile
        if (dto.email == null && dto.emailsId == null) {
          const { email, emailVerified } = await loadPrimaryEmail()
          return {
            ...dto,
            email,
            emailVerified,
          }
        }
        return dto
      }),
    )

    return {
      data: actorProfiles,
      totalCount: actorProfiles.length,
      pageInfo: {
        hasNextPage: false,
      },
    }
  }

  /* Fetch extended actor profile for a specific delegation */
  async getActorProfile({
    toNationalId,
    fromNationalId,
  }: {
    fromNationalId: string
    toNationalId: string
  }): Promise<ActorProfileDto> {
    const userProfile = await this.findById(
      toNationalId,
      false,
      ClientType.FIRST_PARTY,
    )

    const emailPreferences = await this.delegationPreference.findOne({
      where: {
        toNationalId,
        fromNationalId,
      },
      include: [
        {
          model: Emails,
          as: 'emails',
          attributes: ['email', 'emailStatus'],
        },
      ],
    })

    const actorProfile = {
      fromNationalId,
      ...(emailPreferences
        ? {
            emailNotifications: emailPreferences.emailNotifications,
            // Without a linked email, fall back to the user's primary email
            // (same as getActorProfiles)
            ...(emailPreferences.emails
              ? {
                  email: emailPreferences.emails.email,
                  emailVerified:
                    emailPreferences.emails.emailStatus === DataStatus.VERIFIED,
                }
              : {
                  email: userProfile.email,
                  emailVerified: userProfile.emailVerified,
                }),
          }
        : {
            emailNotifications:
              getDefaultActorEmailNotifications(fromNationalId),
            email: userProfile.email,
            emailVerified: userProfile.emailVerified,
          }),
      documentNotifications: userProfile.documentNotifications,
      locale: userProfile.locale,
      onlyActionablePriorityNotifications:
        emailPreferences?.onlyActionablePriorityNotifications ?? false,
    }

    return actorProfile
  }

  /**
   * Creates or updates an actor profile with the specified preferences
   * @param toNationalId - The national ID of the delegation recipient
   * @param fromNationalId - The national ID of the delegation sender
   * @param emailNotifications - Optional flag to enable/disable email notifications
   * @param emailsId - Optional ID of the email record to associate with the profile, null clears it
   * @returns Promise<MeActorProfileDto> - The created/updated actor profile
   * @throws NoContentException if delegation doesn't exist
   * @throws Error if email record doesn't exist or profile creation fails
   */
  async createOrUpdateActorProfile({
    toNationalId,
    fromNationalId,
    emailNotifications,
    emailsId,
    onlyActionablePriorityNotifications,
  }: {
    toNationalId: string
    fromNationalId: string
    emailNotifications?: boolean
    emailsId?: string | null
    onlyActionablePriorityNotifications?: boolean
  }): Promise<MeActorProfileDto> {
    // Verify delegation exists
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)
    const delegationExists = incomingDelegations.data.some(
      (d) => d.fromNationalId === fromNationalId,
    )

    if (!delegationExists) {
      throw new NoContentException()
    }

    // Initialize email-related variables
    let email = null
    let emailStatus = DataStatus.NOT_DEFINED

    try {
      // If emailsId provided, validate and get email details
      if (emailsId) {
        const emailRecord = await this.emailModel.findByPk(emailsId)
        if (!emailRecord) {
          throw new Error(`Email record with ID ${emailsId} does not exist`)
        }

        email = emailRecord.email
        emailStatus = emailRecord.emailStatus
      }

      // Only persist the field when provided and the feature flag is enabled,
      // so an omitted field never overwrites an existing value
      const isOnlyPrioNotificationsEnabled = isDefined(
        onlyActionablePriorityNotifications,
      )
        ? await this.featureFlagService.getValue(
            Features.isOnlyActionablePriorityNotificationsEnabled,
            false,
          )
        : false
      const onlyPrioNotificationsUpdate =
        isDefined(onlyActionablePriorityNotifications) &&
        isOnlyPrioNotificationsEnabled
          ? { onlyActionablePriorityNotifications }
          : {}

      // Read, default and write in one transaction with a row lock. An omitted
      // emailNotifications is never written for an existing row, so it keeps
      // the stored value (also under concurrent updates); the default only
      // applies when the row is created.
      const profile = await this.sequelize.transaction(async (transaction) => {
        const [row, created] = await this.delegationPreference.findOrCreate({
          where: { toNationalId, fromNationalId },
          defaults: {
            toNationalId,
            fromNationalId,
            emailNotifications:
              emailNotifications ??
              getDefaultActorEmailNotifications(fromNationalId),
            emailsId,
            ...onlyPrioNotificationsUpdate,
          },
          transaction,
          lock: transaction.LOCK.UPDATE,
        })

        if (created) {
          return row
        }

        return row.update(
          {
            ...(isDefined(emailNotifications) && { emailNotifications }),
            // null clears the linked email, undefined leaves it unchanged
            ...(emailsId !== undefined && { emailsId }),
            ...onlyPrioNotificationsUpdate,
          },
          { transaction },
        )
      })

      if (!profile) {
        throw new Error(
          'Actor profile does not exist, and could not be created',
        )
      }

      if (isDefined(emailNotifications)) {
        this.metrics.increment('notification.setting.changed', 1, {
          setting: 'delegation_email',
          value: profile.emailNotifications ? 'on' : 'off',
        })
      }

      // Return the updated profile details
      return {
        fromNationalId,
        emailNotifications: profile.emailNotifications,
        email,
        emailsId: profile.emailsId,
        emailVerified: emailStatus === DataStatus.VERIFIED,
        onlyActionablePriorityNotifications:
          profile.onlyActionablePriorityNotifications ?? false,
      } as MeActorProfileDto
    } catch (error) {
      // Log and rethrow any errors
      console.error('Error in createOrUpdateActorProfile:', error)
      throw error
    }
  }

  /**
   * Confirms the nudge for an actor profile
   * Moves the next nudge date to 6 months from now if the actor has seen the nudge (NUDGE)
   * Moves the next nudge date to 1 month from now if the actor has skipped the nudge (SKIP_EMAIL)
   * @param toNationalId The National ID of the delegation recipient
   * @param fromNationalId The National ID of the delegation sender
   * @param nudgeType The type of nudge (NUDGE or SKIP_EMAIL)
   */
  async confirmActorProfileNudge({
    toNationalId,
    fromNationalId,
    nudgeType,
  }: {
    toNationalId: string
    fromNationalId: string
    nudgeType: NudgeType
  }): Promise<void> {
    const date = new Date()

    // Verify the delegation exists
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)

    const delegation = incomingDelegations.data.find(
      (d) => d.fromNationalId === fromNationalId,
    )

    if (!delegation) {
      throw new BadRequestException('Delegation does not exist')
    }

    // Get the actor profile (default email notifications off for company delegations)
    const defaultEmailNotifications = kennitala.isCompany(fromNationalId)
      ? false
      : true
    const [actorProfile] = await this.actorProfileModel.findOrCreate({
      where: {
        toNationalId,
        fromNationalId,
      },
      defaults: {
        toNationalId,
        fromNationalId,
        emailNotifications: defaultEmailNotifications,
        lastNudge: date,
        nextNudge: addMonths(
          date,
          nudgeType === NudgeType.NUDGE ? NUDGE_INTERVAL : SKIP_INTERVAL,
        ),
      },
    })

    if (!actorProfile) {
      throw new BadRequestException('Actor profile does not exist')
    }

    // Update the nextNudge date based on nudge type
    await actorProfile.update({
      lastNudge: date,
      nextNudge: addMonths(
        date,
        nudgeType === NudgeType.NUDGE ? NUDGE_INTERVAL : SKIP_INTERVAL,
      ),
    })
  }

  /* Fetch single actor profile with additional details for the specified delegation */
  async getSingleActorProfile({
    toNationalId,
    fromNationalId,
  }: {
    toNationalId: string
    fromNationalId: string
  }): Promise<ActorProfileDetailsDto> {
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)

    // Check if this delegation exists
    const delegation = incomingDelegations.data.find(
      (d) => d.fromNationalId === fromNationalId,
    )

    if (!delegation) {
      throw new BadRequestException('Delegation does not exist')
    }

    // Get actor profile (delegation preferences)
    const actorProfile = await this.actorProfileModel.findOne({
      where: {
        toNationalId,
        fromNationalId,
      },
    })

    if (actorProfile) {
      let email = null
      let emailStatus = DataStatus.NOT_DEFINED

      if (actorProfile.emailsId) {
        const emailByActorId = await this.emailModel.findOne({
          where: { id: actorProfile.emailsId },
        })

        if (emailByActorId) {
          email = emailByActorId.email
          emailStatus = emailByActorId.emailStatus
        }
      }

      // When actor profile has no email set, fall back to user's primary email (same as "no actor profile" case)
      if (email == null) {
        const userProfile = await this.findById(
          toNationalId,
          true,
          ClientType.FIRST_PARTY,
        )
        email = userProfile.email ?? null
        if (email != null) {
          emailStatus = userProfile.emailVerified
            ? DataStatus.VERIFIED
            : DataStatus.NOT_VERIFIED
        }
      }

      return {
        email,
        emailStatus,
        emailVerified: emailStatus === DataStatus.VERIFIED,
        needsNudge: this.checkNeedsNudge({
          email,
          emailStatus,
          nextNudge: actorProfile.nextNudge,
          shouldValidatePhoneNumber: false,
        }),
        nationalId: fromNationalId,
        emailNotifications: actorProfile.emailNotifications,
      }
    }

    // If the actor profile does not exist, return a default actor profile with user profile email
    const userProfile = await this.findById(
      toNationalId,
      true,
      ClientType.FIRST_PARTY,
    )

    // Default email notifications off for company delegations when no actor profile yet
    const defaultEmailNotifications = kennitala.isCompany(fromNationalId)
      ? false
      : true

    return {
      email: userProfile.email,
      emailStatus: userProfile.emailVerified
        ? DataStatus.VERIFIED
        : DataStatus.NOT_VERIFIED,
      emailVerified: userProfile.emailVerified,
      needsNudge: null,
      nationalId: fromNationalId,
      emailNotifications: defaultEmailNotifications,
    }
  }

  /**
   * Updates or creates an actor profile with email information
   * If the email exists in the emails table and emailVerificationCode is valid,
   * it updates the existing emails table row, otherwise creates a new Emails row.
   * Always updates actor profiles email_id and nudge.
   */
  async updateActorProfileEmail({
    toNationalId,
    fromNationalId,
    email,
    emailVerificationCode,
    emailNotifications,
  }: {
    toNationalId: string
    fromNationalId: string
    email?: string
    emailVerificationCode?: string
    emailNotifications?: boolean
  }): Promise<ActorProfileEmailDto> {
    // Verify the delegation exists first
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)
    const delegation = incomingDelegations.data.find(
      (d) => d.fromNationalId === fromNationalId,
    )

    if (!delegation) {
      throw new BadRequestException('Delegation does not exist')
    }

    let emailRecord: Emails | null = null
    let emailStatus = DataStatus.NOT_DEFINED

    return await this.sequelize.transaction(async (transaction) => {
      // Look for existing email
      if (isDefined(email)) {
        // Empty email strings should be rejected
        if (email === '') {
          throw new BadRequestException('Email cannot be empty string')
        }

        // Check if email and verification code are both provided
        const shouldVerifyEmail = email !== ''

        if (shouldVerifyEmail && !isDefined(emailVerificationCode)) {
          throw new BadRequestException('Email verification code is required')
        }

        // If verifying email, validate the code
        if (shouldVerifyEmail) {
          const { confirmed, message, remainingAttempts } =
            await this.verificationService.confirmEmail(
              {
                email,
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                hash: emailVerificationCode!,
              },
              toNationalId,
              { transaction, maxTries: 3 },
            )

          if (!confirmed) {
            // Check if we should throw a BadRequest or an AttemptFailed error
            if (remainingAttempts && remainingAttempts >= 0) {
              throw new AttemptFailed(remainingAttempts, {
                emailVerificationCode: 'Verification code does not match.',
              })
            } else {
              throw new BadRequestException(message)
            }
          }

          emailStatus = DataStatus.VERIFIED
        }

        // Check if the email exists in the emails table
        emailRecord = await this.emailModel.findOne({
          where: {
            email,
            nationalId: toNationalId,
          },
          transaction,
          useMaster: true,
        })

        if (emailRecord) {
          // Update existing email record if verification was successful
          if (shouldVerifyEmail) {
            await emailRecord.update(
              { emailStatus: DataStatus.VERIFIED },
              { transaction },
            )
          }
        } else {
          // Create new email record if it doesn't exist
          emailRecord = await this.emailModel.create(
            {
              id: uuid(),
              email,
              primary: false,
              nationalId: toNationalId,
              emailStatus: shouldVerifyEmail
                ? DataStatus.VERIFIED
                : DataStatus.NOT_VERIFIED,
            },
            { transaction, useMaster: true },
          )
        }
      }

      // Default email notifications off for company delegations when not specified
      const defaultEmailNotifications = kennitala.isCompany(fromNationalId)
        ? false
        : true
      const resolvedEmailNotifications =
        emailNotifications ?? defaultEmailNotifications

      // Get or create the actor profile
      const [actorProfile] = await this.actorProfileModel.findOrCreate({
        where: {
          toNationalId,
          fromNationalId,
        },
        defaults: {
          toNationalId,
          fromNationalId,
          emailNotifications: resolvedEmailNotifications,
          lastNudge: new Date(),
          nextNudge: addMonths(new Date(), NUDGE_INTERVAL),
          emailsId: emailRecord?.id,
        },
        transaction,
        useMaster: true,
      })

      // Update actor profile if it exists
      if (actorProfile) {
        const updateData: Partial<ActorProfile> = {
          lastNudge: new Date(),
          nextNudge: addMonths(new Date(), NUDGE_INTERVAL),
        }

        if (isDefined(emailNotifications)) {
          updateData.emailNotifications = emailNotifications
        }

        if (emailRecord) {
          updateData.emailsId = emailRecord.id
        }

        await actorProfile.update(updateData, { transaction })
      } else {
        throw new InternalServerErrorException(
          'Actor profile does not exist and could not be created',
        )
      }

      if (isDefined(emailNotifications)) {
        this.metrics.increment('notification.setting.changed', 1, {
          setting: 'delegation_email',
          value: emailNotifications ? 'on' : 'off',
        })
      }

      return {
        emailsId: emailRecord?.id ?? '',
        email: emailRecord?.email ?? '',
        emailStatus,
        needsNudge: false,
        nationalId: fromNationalId,
        emailNotifications:
          actorProfile.emailNotifications ?? defaultEmailNotifications,
      } as ActorProfileEmailDto
    })
  }

  /**
   * Sets the specified email ID on an actor profile and resets the nudge timer
   * @param toNationalId The national ID of the delegation recipient
   * @param fromNationalId The national ID of the delegation sender
   * @param emailsId The ID of the email to set on the actor profile
   * @returns The updated actor profile DTO
   */
  async setActorProfileEmail({
    toNationalId,
    fromNationalId,
    emailsId,
  }: {
    toNationalId: string
    fromNationalId: string
    emailsId: string
  }): Promise<ActorProfileDetailsDto> {
    // Verify the delegation exists
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)
    const delegation = incomingDelegations.data.find(
      (d) => d.fromNationalId === fromNationalId,
    )

    if (!delegation) {
      throw new BadRequestException('Delegation does not exist')
    }

    // Verify the email exists
    const emailRecord = await this.emailModel.findByPk(emailsId)
    if (!emailRecord) {
      throw new BadRequestException(`Email with ID ${emailsId} not found`)
    }

    if (emailRecord.emailStatus !== DataStatus.VERIFIED) {
      throw new BadRequestException('Email is not verified')
    }

    // Get or create actor profile and update it
    await this.sequelize.transaction(async (transaction) => {
      const [actorProfile] = await this.actorProfileModel.findOrCreate({
        where: {
          toNationalId,
          fromNationalId,
        },
        defaults: {
          toNationalId,
          fromNationalId,
          emailNotifications: true,
          lastNudge: new Date(),
          nextNudge: addMonths(new Date(), NUDGE_INTERVAL),
          emailsId,
        },
        transaction,
        useMaster: true,
      })

      if (actorProfile) {
        await actorProfile.update(
          {
            emailsId,
            lastNudge: new Date(),
            nextNudge: addMonths(new Date(), NUDGE_INTERVAL),
          },
          { transaction },
        )
      }
    })

    this.metrics.increment('notification.setting.changed', 1, {
      setting: 'delegation_email_address',
    })

    // Return the updated actor profile details
    return this.getSingleActorProfile({ toNationalId, fromNationalId })
  }

  /**
   * Throws BadRequestException unless the user has an incoming delegation
   * from fromNationalId.
   */
  async verifyIncomingDelegation(
    toNationalId: string,
    fromNationalId: string,
  ): Promise<void> {
    const incomingDelegations = await this.getIncomingDelegations(toNationalId)

    if (
      !incomingDelegations.data.some((d) => d.fromNationalId === fromNationalId)
    ) {
      throw new BadRequestException('Delegation does not exist')
    }
  }

  /* Private methods */

  private async getIncomingDelegations(nationalId: string) {
    return this.delegationsApi.delegationsControllerGetDelegationRecords({
      xQueryNationalId: nationalId,
      scopes: notificationScopes.join(','),
      direction:
        DelegationsControllerGetDelegationRecordsDirectionEnum.incoming,
    })
  }

  /**
   * Determines if a user needs to be nudged based on contact information and timing.
   *
   * This function evaluates whether a user should receive a notification (nudge) based on:
   * 1. The presence and verification status of their contact information (email and/or phone)
   * 2. The timing of the next scheduled nudge (if specified)
   *
   * The logic works as follows:
   * - If nextNudge date is provided:
   *   - If no contact info exists (no email and no phone), return true if nextNudge is in the past
   *   - If verified contact info exists (verified email or valid phone), return true if nextNudge is in the past
   * - If no nextNudge date is provided:
   *   - If verified contact info exists (verified email or valid phone), return true (immediate nudge)
   *   - Otherwise, return null (no nudge needed)
   * - In all other cases, return null (no nudge needed)
   *
   * Phone validation depends on the shouldValidatePhoneNumber flag:
   * - When true: requires both phone number existence and verification
   * - When false: only requires phone number existence
   *
   * @returns boolean | null - true if nudge is needed, null if not needed or cannot be determined
   */
  private checkNeedsNudge({
    email,
    emailStatus,
    nextNudge,
    mobilePhoneNumber,
    mobilePhoneNumberVerified,
    shouldValidatePhoneNumber = true,
  }: {
    email: string | null | undefined
    emailStatus: DataStatus | null | undefined
    nextNudge: Date | null | undefined
    mobilePhoneNumber?: string | null
    mobilePhoneNumberVerified?: boolean
    shouldValidatePhoneNumber?: boolean
  }): boolean | null {
    // If emailStatus is undefined, we can't consider the email verified
    const isEmailVerified = emailStatus === DataStatus.VERIFIED
    const isPhoneValid = shouldValidatePhoneNumber
      ? mobilePhoneNumber && mobilePhoneNumberVerified
      : mobilePhoneNumber !== null && mobilePhoneNumber !== undefined

    if (nextNudge) {
      if (!email && !mobilePhoneNumber) {
        return nextNudge < new Date()
      }

      if ((email && isEmailVerified) || isPhoneValid) {
        return nextNudge < new Date()
      }
    } else {
      if ((email && isEmailVerified) || isPhoneValid) {
        return true
      }
    }
    return null
  }

  private hasUnverifiedOrNotDefinedData({
    email,
    mobilePhoneNumber,
    emailVerified,
    mobilePhoneNumberVerified,
    mobileStatus,
    emailStatus,
  }: {
    email?: string | null
    mobilePhoneNumber?: string | null
    emailVerified?: boolean
    mobilePhoneNumberVerified?: boolean
    mobileStatus: DataStatus
    emailStatus: DataStatus
  }): boolean {
    if ((email && !emailVerified) || emailStatus === DataStatus.NOT_DEFINED) {
      // If email exists but isn't verified OR email status is explicitly NOT_DEFINED
      return true
    } else if (
      (mobilePhoneNumber && !mobilePhoneNumberVerified) || // Mobile exists but isn't verified
      mobileStatus === DataStatus.NOT_DEFINED // OR mobile status is explicitly NOT_DEFINED
    ) {
      return true
    } else {
      // Otherwise (email/mobile are verified OR status is EMPTY)
      return false
    }
  }

  /**
   * Checks if the audkenni phone number is the same as the mobile phone number to skip verification
   * @param audkenniSimNumber
   * @param mobilePhoneNumber
   */
  private checkAudkenniSameAsMobilePhoneNumber(
    audkenniSimNumber?: string,
    mobilePhoneNumber?: string,
  ): boolean {
    if (!audkenniSimNumber || !mobilePhoneNumber) {
      return false
    }

    /**
     * Remove dashes from mobile phone number and compare last 7 digits of mobilePhoneNumber with the audkenni Phone number
     * Removing the dashes prevents misreading string with format +354-765-4321 as 65-4321
     */
    return (
      mobilePhoneNumber.replace(/-/g, '').slice(-7) ===
      audkenniSimNumber.replace(/-/g, '').slice(-7)
    )
  }

  filterByClientTypeAndRestrictionDate(
    clientType: ClientType,
    userProfile: UserProfile,
  ): UserProfileDto {
    const isFirstParty = clientType === ClientType.FIRST_PARTY

    let filteredUserProfile: UserProfileDto = {
      nationalId: userProfile.nationalId,
      email: userProfile.emails?.[0]?.email ?? null,
      mobilePhoneNumber: userProfile.mobilePhoneNumber,
      locale: userProfile.locale,
      mobilePhoneNumberVerified: userProfile.mobilePhoneNumberVerified ?? false,
      emailVerified:
        userProfile.emails?.[0]?.emailStatus === DataStatus.VERIFIED,
      documentNotifications: userProfile.documentNotifications,
      needsNudge: this.checkNeedsNudge({
        email: userProfile.emails?.[0]?.email,
        emailStatus: userProfile.emails?.[0]?.emailStatus,
        nextNudge: userProfile.nextNudge,
        mobilePhoneNumber: userProfile.mobilePhoneNumber,
        mobilePhoneNumberVerified: userProfile.mobilePhoneNumberVerified,
      }),
      emailNotifications: userProfile.emailNotifications,
      smsNotifications: userProfile.smsNotifications,
      lastNudge: userProfile.lastNudge,
      nextNudge: userProfile.nextNudge,
      isRestricted: false,
      onlyActionablePriorityNotifications:
        userProfile.onlyActionablePriorityNotifications,
    }

    if (
      !userProfile.lastNudge ||
      (this.config.migrationDate ?? new Date()) > userProfile.lastNudge
    ) {
      const isEmailVerified =
        userProfile.emails?.[0]?.emailStatus === DataStatus.VERIFIED

      filteredUserProfile = {
        ...filteredUserProfile,
        email: isFirstParty ? filteredUserProfile.email : null,
        mobilePhoneNumber: isFirstParty ? userProfile.mobilePhoneNumber : null,
        emailVerified: isFirstParty && isEmailVerified,
        mobilePhoneNumberVerified:
          isFirstParty && userProfile.mobilePhoneNumberVerified
            ? userProfile.mobilePhoneNumberVerified
            : false,
        isRestricted: true,
      }
    }

    return filteredUserProfile
  }
}
