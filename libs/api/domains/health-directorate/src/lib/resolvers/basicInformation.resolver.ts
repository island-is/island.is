import {
  Args,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql'

import { UseGuards } from '@nestjs/common'

import type { User } from '@island.is/auth-nest-tools'
import {
  CurrentUser,
  IdsUserGuard,
  Scopes,
  ScopesGuard,
} from '@island.is/auth-nest-tools'
import { ApiScope } from '@island.is/auth/scopes'
import { Audit } from '@island.is/nest/audit'
import {
  FeatureFlag,
  FeatureFlagGuard,
  Features,
} from '@island.is/nest/feature-flags'
import type { Locale } from '@island.is/shared/types'

import { HealthDirectorateReferralInput } from '.././dto/referral.input'
import { HealthDirectorateWaitlistInput } from '.././dto/waitlist.input'
import { HealthDirectorateService } from '.././health-directorate.service'
import {
  DonorInput,
  Organ,
  OrganDonation,
} from '../models/organ-donation.model'

import { ReferralDetail } from '.././models/referral.model'
import { Referrals } from '.././models/referrals.model'
import { Vaccinations } from '.././models/vaccinations.model'
import { WaitlistDetail } from '.././models/waitlist.model'
import { Waitlists } from '.././models/waitlists.model'
import { Appointments } from '../models/appointments.model'
import { AppointmentDetail } from '../models/appointmentDetail.model'
import { CancelAppointmentResponse } from '../models/cancelAppointmentResponse.model'
import {
  HealthDirectorateAppointmentInput,
  HealthDirectorateAppointmentsInput,
} from '../dto/appointments.input'
import { HealthDirectoratePaginatedAppointmentsInput } from '../dto/paginatedAppointments.input'
import { HealthDirectoratePaginatedAppointments } from '../models/paginatedAppointments.model'
import { PasskeyRestricted } from '@island.is/api/domains/passkey-restriction'

@PasskeyRestricted(Features.isHealthPasskeyStepUpRequired)
@UseGuards(IdsUserGuard, ScopesGuard, FeatureFlagGuard)
@Audit({ namespace: '@island.is/api/health-directorate' })
@Resolver(() => OrganDonation)
export class BasicInformationResolver {
  constructor(private api: HealthDirectorateService) {}

  /* Organ Donation */
  @Query(() => OrganDonation, {
    name: 'healthDirectorateOrganDonation',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  async getDonorStatus(
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<OrganDonation> {
    const data = await this.api.getDonorStatus(user, locale)
    return { donor: data, locale: locale }
  }

  @ResolveField('organList', () => [Organ], {
    nullable: true,
  })
  async resolveOrganList(
    @Parent() organDonation: OrganDonation,
    @CurrentUser() user: User,
  ): Promise<Array<Organ>> {
    return this.api.getDonationExceptions(user, organDonation.locale ?? 'is')
  }

  @Mutation(() => Boolean, {
    nullable: true,
    name: 'healthDirectorateOrganDonationUpdateDonorStatus',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  async updateDonorStatus(
    @Args('input') input: DonorInput,
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<void> {
    return this.api.updateDonorStatus(user, input, locale)
  }

  /* Vaccinations */
  @Query(() => Vaccinations, {
    name: 'healthDirectorateVaccinations',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.health)
  getVaccinations(
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<Vaccinations | null> {
    return this.api.getVaccinations(user, locale)
  }

  /* Waitlists */
  @Query(() => Waitlists, {
    name: 'healthDirectorateWaitlists',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.healthLists)
  @FeatureFlag(Features.servicePortalHealthWaitlistsPageEnabled)
  getWaitlists(
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<Waitlists | null> {
    return this.api.getWaitlists(user, locale)
  }

  /* Waitlist */
  @Query(() => WaitlistDetail, {
    name: 'healthDirectorateWaitlist',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.healthLists)
  @FeatureFlag(Features.servicePortalHealthWaitlistsPageEnabled)
  getWaitlist(
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @Args('input') input: HealthDirectorateWaitlistInput,
    @CurrentUser() user: User,
  ): Promise<WaitlistDetail | null> {
    return this.api.getWaitlist(user, locale, input.id)
  }

  /* Referrals */
  @Query(() => Referrals, {
    name: 'healthDirectorateReferrals',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.healthLists)
  @FeatureFlag(Features.servicePortalHealthReferralsPageEnabled)
  getReferrals(
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @CurrentUser() user: User,
  ): Promise<Referrals | null> {
    return this.api.getReferrals(user, locale)
  }

  /* Referral */
  @Query(() => ReferralDetail, {
    name: 'healthDirectorateReferral',
  })
  @Audit()
  @Scopes(ApiScope.internal, ApiScope.healthLists)
  @FeatureFlag(Features.servicePortalHealthReferralsPageEnabled)
  getReferral(
    @Args('locale', { type: () => String, nullable: true })
    locale: Locale = 'is',
    @Args('input') input: HealthDirectorateReferralInput,
    @CurrentUser() user: User,
  ): Promise<ReferralDetail | null> {
    return this.api.getReferral(user, locale, input.id)
  }

  /* Appointments */
  @Query(() => Appointments, {
    name: 'healthDirectorateAppointments',
    nullable: true,
    deprecationReason: 'Use healthDirectoratePaginatedAppointments.',
  })
  @Audit()
  @FeatureFlag(Features.isServicePortalHealthAppointmentsPageEnabled)
  @Scopes(ApiScope.internal, ApiScope.healthAppointments)
  async getAppointments(
    @Args() input: HealthDirectorateAppointmentsInput,
    @CurrentUser() user: User,
  ): Promise<Appointments | null> {
    return this.api.getAppointments(user, input)
  }

  @Query(() => HealthDirectoratePaginatedAppointments, {
    name: 'healthDirectoratePaginatedAppointments',
    nullable: true,
  })
  @Audit()
  @FeatureFlag(Features.isServicePortalHealthAppointmentsPageEnabled)
  @Scopes(ApiScope.internal, ApiScope.healthAppointments)
  async getPaginatedAppointments(
    @Args('input', { type: () => HealthDirectoratePaginatedAppointmentsInput })
    input: HealthDirectoratePaginatedAppointmentsInput,
    @CurrentUser() user: User,
  ): Promise<HealthDirectoratePaginatedAppointments | null> {
    return this.api.getPaginatedAppointments(user, input)
  }

  @Query(() => AppointmentDetail, {
    name: 'healthDirectorateAppointment',
    nullable: true,
  })
  @Audit()
  @FeatureFlag(Features.isServicePortalHealthAppointmentsPageEnabled)
  @Scopes(ApiScope.internal, ApiScope.healthAppointments)
  async getAppointment(
    @Args() input: HealthDirectorateAppointmentInput,
    @CurrentUser() user: User,
  ): Promise<AppointmentDetail | null> {
    return this.api.getAppointmentById(user, input)
  }

  @Mutation(() => Boolean, {
    name: 'healthDirectorateCancelAppointment',
    deprecationReason:
      'Use healthDirectorateRequestAppointmentCancellation, which reports the provider’s actual answer. Kept for deployed native app versions.',
  })
  @Audit()
  @FeatureFlag(Features.isServicePortalHealthAppointmentsPageEnabled)
  @Scopes(ApiScope.internal, ApiScope.healthAppointments)
  async cancelAppointment(
    @Args() input: HealthDirectorateAppointmentInput,
    @CurrentUser() user: User,
  ): Promise<boolean> {
    return this.api.cancelAppointment(user, input)
  }

  @Mutation(() => CancelAppointmentResponse, {
    name: 'healthDirectorateRequestAppointmentCancellation',
  })
  @Audit()
  @FeatureFlag(Features.isServicePortalHealthAppointmentsPageEnabled)
  @Scopes(ApiScope.internal, ApiScope.healthAppointments)
  async requestAppointmentCancellation(
    @Args() input: HealthDirectorateAppointmentInput,
    @CurrentUser() user: User,
  ): Promise<CancelAppointmentResponse> {
    return this.api.requestAppointmentCancellation(user, input)
  }
}
