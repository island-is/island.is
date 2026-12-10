import { ForbiddenException, type ExecutionContext } from '@nestjs/common'
import type { Reflector } from '@nestjs/core'

import type { User } from '@island.is/auth-nest-tools'
import {
  Features,
  type FeatureFlagService,
} from '@island.is/nest/feature-flags'

import { PasskeyRestrictedGuard } from './passkey-restricted.guard'

const flag = Features.isHealthPasskeyRestricted

const passkeyUser = {
  nationalId: '0101302399',
  scope: [],
  acr: 'islandis-passkey',
} as unknown as User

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

const setup = ({
  flagOn = true,
  restricted = true,
}: { flagOn?: boolean; restricted?: boolean } = {}) => {
  const flags = { getValue: jest.fn().mockResolvedValue(flagOn) }
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(restricted ? flag : undefined),
  } as unknown as Reflector
  const guard = new PasskeyRestrictedGuard(
    reflector,
    flags as unknown as FeatureFlagService,
  )
  return { guard, flags }
}

describe('PasskeyRestrictedGuard', () => {
  it('refuses a passkey session while the flag is on, failing closed', async () => {
    const { guard, flags } = setup()

    await expect(
      guard.canActivate(contextFor(passkeyUser)),
    ).rejects.toBeInstanceOf(ForbiddenException)
    expect(flags.getValue).toHaveBeenCalledWith(
      flag,
      true,
      expect.objectContaining({ nationalId: passkeyUser.nationalId }),
    )
  })

  it.each([
    ['electronic ID', 'eidas-loa-high'],
    ['the app with biometrics', 'islandis-app-biometrics'],
  ])('lets a session logged in with %s through', async (_, acr) => {
    const { guard, flags } = setup()

    await expect(
      guard.canActivate(contextFor({ ...passkeyUser, acr } as User)),
    ).resolves.toBe(true)
    expect(flags.getValue).not.toHaveBeenCalled()
  })

  it('lets a passkey session through while the flag is off', async () => {
    const { guard } = setup({ flagOn: false })

    await expect(guard.canActivate(contextFor(passkeyUser))).resolves.toBe(
      true,
    )
  })

  it('reads the flag for the person at the keyboard', async () => {
    const { guard, flags } = setup()
    const acting = {
      ...passkeyUser,
      nationalId: '5005005000',
      actor: { nationalId: passkeyUser.nationalId, scope: [] },
    } as User

    await expect(guard.canActivate(contextFor(acting))).rejects.toBeInstanceOf(
      ForbiddenException,
    )
    expect(flags.getValue).toHaveBeenCalledWith(
      flag,
      true,
      expect.objectContaining({ nationalId: passkeyUser.nationalId }),
    )
  })

  it('does nothing where data is not restricted', async () => {
    const { guard } = setup({ restricted: false })

    await expect(guard.canActivate(contextFor(passkeyUser))).resolves.toBe(
      true,
    )
  })
})
