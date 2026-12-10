import type { ExecutionContext } from '@nestjs/common'
import type { Reflector } from '@nestjs/core'
import { GraphQLError } from 'graphql'

import type { User } from '@island.is/auth-nest-tools'
import {
  Features,
  type FeatureFlagService,
} from '@island.is/nest/feature-flags'

import { PasskeyRestrictionGuard } from './passkey-restriction.guard'
import {
  PASSKEY_NOT_ALLOWED,
  PasskeyRestrictionService,
} from './passkey-restriction.service'

const flag = Features.isHealthPasskeyStepUpRequired

const passkeyUser = {
  sub: 'sub-1',
  sid: 'session-1',
  nationalId: '0101302399',
  scope: [],
  acr: 'islandis-passkey',
} as unknown as User

const electronicIdUser = { ...passkeyUser, acr: 'eidas-loa-high' } as User
const biometricsUser = {
  ...passkeyUser,
  acr: 'islandis-app-biometrics',
} as User

const setup = ({ flagOn = true }: { flagOn?: boolean } = {}) => {
  const flags = { getValue: jest.fn().mockResolvedValue(flagOn) }
  const service = new PasskeyRestrictionService(
    flags as unknown as FeatureFlagService,
  )
  return { service, flags }
}

describe('PasskeyRestrictionService', () => {
  it('restricts a passkey session while the flag is on, failing closed', async () => {
    const { service, flags } = setup()

    expect(await service.isRestricted(passkeyUser, flag)).toBe(true)
    expect(flags.getValue).toHaveBeenCalledWith(
      flag,
      true,
      expect.objectContaining({ nationalId: passkeyUser.nationalId }),
    )
  })

  it.each([
    ['electronic ID', electronicIdUser],
    ['the app with biometrics', biometricsUser],
  ])('does not restrict a session logged in with %s', async (_, user) => {
    const { service, flags } = setup()

    expect(await service.isRestricted(user, flag)).toBe(false)
    expect(flags.getValue).not.toHaveBeenCalled()
  })

  it('does not restrict a passkey session while the flag is off', async () => {
    const { service } = setup({ flagOn: false })

    expect(await service.isRestricted(passkeyUser, flag)).toBe(false)
  })

  it('reads the flag for the person at the keyboard', async () => {
    const { service, flags } = setup()
    const acting = {
      ...passkeyUser,
      nationalId: '5005005000',
      actor: { nationalId: passkeyUser.nationalId, scope: [] },
    } as User

    expect(await service.isRestricted(acting, flag)).toBe(true)
    expect(flags.getValue).toHaveBeenCalledWith(
      flag,
      true,
      expect.objectContaining({ nationalId: passkeyUser.nationalId }),
    )
  })
})

describe('PasskeyRestrictionGuard', () => {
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
    service: PasskeyRestrictionService,
    { restricted = true }: { restricted?: boolean } = {},
  ) => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue(restricted ? flag : undefined),
    } as unknown as Reflector
    return new PasskeyRestrictionGuard(reflector, service)
  }

  it('refuses a passkey session with a clear code', async () => {
    const { service } = setup()

    const error = await guardFor(service)
      .canActivate(contextFor(passkeyUser))
      .catch((e) => e)

    expect(error).toBeInstanceOf(GraphQLError)
    expect(error.extensions.code).toBe(PASSKEY_NOT_ALLOWED)
  })

  it('lets a session logged in with electronic ID through', async () => {
    const { service } = setup()

    await expect(
      guardFor(service).canActivate(contextFor(electronicIdUser)),
    ).resolves.toBe(true)
  })

  it('lets a passkey session through while the flag is off', async () => {
    const { service } = setup({ flagOn: false })

    await expect(
      guardFor(service).canActivate(contextFor(passkeyUser)),
    ).resolves.toBe(true)
  })

  it('does nothing where data is not restricted', async () => {
    const { service } = setup()

    await expect(
      guardFor(service, { restricted: false }).canActivate(
        contextFor(passkeyUser),
      ),
    ).resolves.toBe(true)
  })
})
