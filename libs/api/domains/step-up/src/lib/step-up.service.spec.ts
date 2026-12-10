import { ForbiddenException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { ExecutionContext } from '@nestjs/common'
import { GraphQLError } from 'graphql'

import type { User } from '@island.is/auth-nest-tools'
import type { CibaClient, StepUpClaims } from '@island.is/auth/step-up'
import {
  Features,
  type FeatureFlagService,
} from '@island.is/nest/feature-flags'

import { StepUpGuard } from './step-up.guard'
import { BINDING_MESSAGE, hashSession, StepUpService } from './step-up.service'
import type { Unlock, UnlockStore } from './step-up.store'

const flag = Features.isHealthPasskeyStepUpRequired

const config = {
  scope: 'openid @island.is/auth/step-up',
  requiredAcr: 'eidas-loa-high',
  allowFakeLogin: false,
  maxAgeInSeconds: 600,
  unlockSeconds: 900,
  redis: { nodes: [], ssl: false },
  isConfigured: true,
}

const passkeyUser = {
  sub: 'sub-1',
  sid: 'session-1',
  nationalId: '0101302399',
  client: '@island.is/web',
  authorization: 'Bearer user-token',
  scope: [],
  idp: 'audkenni_app',
  acr: 'islandis-passkey',
} as unknown as User

const electronicIdUser = {
  ...passkeyUser,
  acr: 'eidas-loa-high',
} as User

class MemoryUnlockStore implements UnlockStore {
  readonly entries = new Map<string, Unlock>()

  async get(key: string) {
    return this.entries.get(key) ?? null
  }

  async set(key: string, unlock: Unlock) {
    this.entries.set(key, unlock)
  }
}

const claimsFor = (
  user: User,
  overrides: Partial<StepUpClaims> = {},
): StepUpClaims => ({
  sub: 'sub-1',
  nationalId: user.nationalId,
  acr: 'eidas-loa-high',
  amr: ['swk', 'pin'],
  authTime: new Date(),
  contextHash: hashSession(user),
  ...overrides,
})

const setup = ({ flagOn = true }: { flagOn?: boolean } = {}) => {
  const ciba = { start: jest.fn(), poll: jest.fn() }
  const flags = { getValue: jest.fn().mockResolvedValue(flagOn) }
  const store = new MemoryUnlockStore()
  const service = new StepUpService(
    config,
    ciba as unknown as CibaClient,
    store,
    flags as unknown as FeatureFlagService,
  )
  const confirm = async (user: User, claims = claimsFor(user)) => {
    ciba.poll.mockResolvedValue({ status: 'authenticated', claims })
    return service.check(user, 'req-1')
  }
  return { service, ciba, flags, store, confirm }
}

describe('StepUpService', () => {
  describe('isRequired', () => {
    it('is required for a passkey session while the flag is on', async () => {
      const { service, flags } = setup()

      expect(await service.isRequired(passkeyUser, flag)).toBe(true)
      expect(flags.getValue).toHaveBeenCalledWith(
        flag,
        true,
        expect.objectContaining({ nationalId: passkeyUser.nationalId }),
      )
    })

    it('is not required for a session logged in with electronic ID', async () => {
      const { service, flags } = setup()

      expect(await service.isRequired(electronicIdUser, flag)).toBe(false)
      expect(flags.getValue).not.toHaveBeenCalled()
    })

    it('is not required while the flag is off', async () => {
      const { service } = setup({ flagOn: false })

      expect(await service.isRequired(passkeyUser, flag)).toBe(false)
    })

    it('reads the flag for the person at the keyboard', async () => {
      const { service, flags } = setup()
      const acting = {
        ...passkeyUser,
        nationalId: '5005005000',
        actor: { nationalId: passkeyUser.nationalId, scope: [] },
      } as User

      await service.isRequired(acting, flag)

      expect(flags.getValue).toHaveBeenCalledWith(
        flag,
        true,
        expect.objectContaining({ nationalId: passkeyUser.nationalId }),
      )
    })
  })

  describe('start', () => {
    it('binds the step-up to the session', async () => {
      const { service, ciba } = setup()
      ciba.start.mockResolvedValue({ authReqId: 'req-1' })

      await service.start(passkeyUser)

      expect(ciba.start).toHaveBeenCalledWith({
        userToken: passkeyUser.authorization,
        bindingMessage: BINDING_MESSAGE,
        contextHash: hashSession(passkeyUser),
      })
    })

    it.each([
      ['a session logged in with electronic ID', electronicIdUser],
      ['a session without an id', { ...passkeyUser, sid: undefined } as User],
    ])('refuses %s', async (_, user) => {
      const { service, ciba } = setup()

      await expect(service.start(user)).rejects.toBeInstanceOf(GraphQLError)
      expect(ciba.start).not.toHaveBeenCalled()
    })
  })

  describe('check', () => {
    it('unlocks the session once the person confirms', async () => {
      const { service, confirm } = setup()
      expect(await service.isUnlocked(passkeyUser)).toBe(false)

      expect((await confirm(passkeyUser)).status).toBe('confirmed')

      expect(await service.isUnlocked(passkeyUser)).toBe(true)
    })

    it('keeps no national id in the store', async () => {
      const { store, confirm } = setup()

      await confirm(passkeyUser)

      const [[key, value]] = [...store.entries]
      expect(`${key}${JSON.stringify(value)}`).not.toContain(
        passkeyUser.nationalId,
      )
      expect(key).not.toContain(passkeyUser.sid)
    })

    it.each(['pending', 'denied', 'expired'])(
      'leaves the session locked while %s',
      async (status) => {
        const { service, ciba } = setup()
        ciba.poll.mockResolvedValue({ status })

        expect((await service.check(passkeyUser, 'req-1')).status).toBe(status)
        expect(await service.isUnlocked(passkeyUser)).toBe(false)
      },
    )

    it.each([
      ['another person', { nationalId: '0101307789' }],
      ['a lower assurance level', { acr: 'eidas-loa-substantial' }],
      ['another session', { contextHash: 'something-else' }],
      ['an old authentication', { authTime: new Date(Date.now() - 601_000) }],
    ])('refuses an authentication by %s', async (_, overrides) => {
      const { service, confirm } = setup()

      await expect(
        confirm(passkeyUser, claimsFor(passkeyUser, overrides)),
      ).rejects.toBeInstanceOf(ForbiddenException)
      expect(await service.isUnlocked(passkeyUser)).toBe(false)
    })

    it('tells how many seconds are left of the unlock', async () => {
      const { service, confirm } = setup()
      await confirm(passkeyUser)

      expect(await service.session(passkeyUser, flag)).toEqual({
        required: true,
        unlocked: true,
        expiresIn: 900,
      })
    })

    it('does not unlock another session of the same person', async () => {
      const { service, confirm } = setup()
      await confirm(passkeyUser)

      const otherSession = { ...passkeyUser, sid: 'session-2' } as User
      expect(await service.isUnlocked(otherSession)).toBe(false)
    })

    it('does not unlock the session for another subject', async () => {
      const { service, confirm } = setup()
      await confirm(passkeyUser)

      const otherSubject = { ...passkeyUser, sub: 'sub-2' } as User
      expect(await service.isUnlocked(otherSubject)).toBe(false)
    })

    it('locks again when the unlock runs out', async () => {
      const { service, confirm } = setup()
      await confirm(passkeyUser)

      jest.useFakeTimers({ now: Date.now() + 901_000 })
      try {
        expect(await service.isUnlocked(passkeyUser)).toBe(false)
      } finally {
        jest.useRealTimers()
      }
    })
  })
})

describe('StepUpGuard', () => {
  const contextFor = (user?: User) => {
    const request = { user }
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
      getType: () => 'graphql',
      getArgs: () => [undefined, undefined, { req: request }, undefined],
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext
  }

  const guardFor = (
    service: StepUpService,
    { required = true }: { required?: boolean } = {},
  ) => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(required ? flag : undefined),
    } as unknown as Reflector
    return new StepUpGuard(reflector, service)
  }

  it('lets a session logged in with electronic ID through', async () => {
    const { service } = setup()

    await expect(
      guardFor(service).canActivate(contextFor(electronicIdUser)),
    ).resolves.toBe(true)
  })

  it('stops a passkey session until it is unlocked', async () => {
    const { service, confirm } = setup()
    const guard = guardFor(service)

    const error = await guard
      .canActivate(contextFor(passkeyUser))
      .catch((e) => e)
    expect(error).toBeInstanceOf(GraphQLError)
    expect(error.extensions.code).toBe('STEP_UP_REQUIRED')

    await confirm(passkeyUser)
    await expect(guard.canActivate(contextFor(passkeyUser))).resolves.toBe(true)
  })

  it('lets a passkey session through while the flag is off', async () => {
    const { service } = setup({ flagOn: false })

    await expect(
      guardFor(service).canActivate(contextFor(passkeyUser)),
    ).resolves.toBe(true)
  })

  it('does nothing where no step-up is required', async () => {
    const { service } = setup()

    await expect(
      guardFor(service, { required: false }).canActivate(
        contextFor(passkeyUser),
      ),
    ).resolves.toBe(true)
  })
})
