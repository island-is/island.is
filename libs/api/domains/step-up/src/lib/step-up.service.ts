import { createHash } from 'crypto'
import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { GraphQLError } from 'graphql'

import type { User } from '@island.is/auth-nest-tools'
import {
  CibaClient,
  sessionLoginMethod,
  type CibaStartResult,
  type StepUpClaims,
} from '@island.is/auth/step-up'
import type { ConfigType } from '@island.is/nest/config'
import {
  FeatureFlagService,
  type Features,
} from '@island.is/nest/feature-flags'

import { StepUpConfig } from './step-up.config'
import { STEP_UP_UNLOCK_STORE, type UnlockStore } from './step-up.store'

const FAKE_LOGIN_ACR = '0'

export const BINDING_MESSAGE = 'Mínar síður: opna heilsufarsupplýsingar'

export const StepUpErrorCode = {
  Required: 'STEP_UP_REQUIRED',
  NotAvailable: 'STEP_UP_NOT_AVAILABLE',
} as const

export type StepUpCheckStatus = 'pending' | 'confirmed' | 'denied' | 'expired'

export interface StepUpSessionState {
  required: boolean
  unlocked: boolean
  /** Seconds left, so the client's clock doesn't matter. */
  expiresIn?: number
}

/**
 * A session opened with a passkey proves the account, not the person, so data
 * behind @StepUpRequired waits until the person confirms with electronic ID.
 * The confirmation unlocks that one session for a while.
 */
@Injectable()
export class StepUpService {
  constructor(
    @Inject(StepUpConfig.KEY)
    private readonly config: ConfigType<typeof StepUpConfig>,
    private readonly cibaClient: CibaClient,
    @Inject(STEP_UP_UNLOCK_STORE) private readonly store: UnlockStore,
    private readonly featureFlagService: FeatureFlagService,
  ) {}

  async isRequired(user: User, flag: Features): Promise<boolean> {
    if (sessionLoginMethod(user) !== 'passkey') {
      return false
    }
    // Defaults to required: an outage must not open the data.
    return this.featureFlagService.getValue(flag, true, {
      ...user,
      nationalId: person(user),
    })
  }

  async session(user: User, flag: Features): Promise<StepUpSessionState> {
    if (!(await this.isRequired(user, flag))) {
      return { required: false, unlocked: true }
    }
    const unlock = await this.currentUnlock(user)
    return {
      required: true,
      unlocked: !!unlock,
      expiresIn: unlock
        ? Math.ceil((unlock.expiresAt - Date.now()) / 1000)
        : undefined,
    }
  }

  async isUnlocked(user: User): Promise<boolean> {
    return !!(await this.currentUnlock(user))
  }

  async start(user: User): Promise<CibaStartResult> {
    if (sessionLoginMethod(user) !== 'passkey' || !user.sid || !user.sub) {
      throw new GraphQLError('This session has nothing to unlock.', {
        extensions: { code: StepUpErrorCode.NotAvailable },
      })
    }

    return this.cibaClient.start({
      userToken: user.authorization,
      bindingMessage: BINDING_MESSAGE,
      contextHash: hashSession(user),
    })
  }

  /** Confirmed only when the authentication was made by this person, now, for this session. */
  async check(
    user: User,
    authReqId: string,
  ): Promise<{ status: StepUpCheckStatus; claims?: StepUpClaims }> {
    const result = await this.cibaClient.poll(authReqId)
    if (result.status !== 'authenticated') {
      return { status: result.status }
    }

    this.assertStepUp(user, result.claims)

    const expiresAt = Date.now() + this.config.unlockSeconds * 1000
    await this.store.set(
      unlockKey(user),
      { sub: user.sub as string, expiresAt },
      this.config.unlockSeconds,
    )
    return { status: 'confirmed', claims: result.claims }
  }

  private async currentUnlock(user: User) {
    if (!user.sid || !user.sub) {
      return null
    }
    const unlock = await this.store.get(unlockKey(user))
    if (!unlock || unlock.sub !== user.sub || unlock.expiresAt <= Date.now()) {
      return null
    }
    return unlock
  }

  private assertStepUp(user: User, claims: StepUpClaims): void {
    if (!user.sid || !user.sub) {
      throw new ForbiddenException('This session has nothing to unlock.')
    }

    if (claims.nationalId !== person(user)) {
      throw new ForbiddenException(
        'The authentication was made by another person.',
      )
    }

    const acrSatisfied =
      claims.acr === this.config.requiredAcr ||
      (this.config.allowFakeLogin && claims.acr === FAKE_LOGIN_ACR)
    if (!acrSatisfied) {
      throw new ForbiddenException(
        `Insufficient authentication: ${this.config.requiredAcr} is required.`,
      )
    }

    if (claims.contextHash !== hashSession(user)) {
      throw new ForbiddenException(
        'The authentication was not made for this session.',
      )
    }

    const ageInSeconds = (Date.now() - claims.authTime.getTime()) / 1000
    if (ageInSeconds > this.config.maxAgeInSeconds) {
      throw new ForbiddenException(
        'Insufficient authentication: the authentication is too old.',
      )
    }
  }
}

/** The person at the keyboard: the actor when acting for someone else. */
const person = (user: User): string => user.actor?.nationalId ?? user.nationalId

const sha256 = (...parts: string[]) =>
  createHash('sha256').update(JSON.stringify(parts), 'utf8').digest('hex')

export const hashSession = (user: User): string =>
  sha256('step-up-session', person(user), user.sid ?? '')

// The session id is random and not personal, and only its hash is stored.
const unlockKey = (user: User): string =>
  `api:step-up:unlock:${sha256('step-up-unlock', user.sid ?? '')}`
