import { BadSubject } from '@island.is/nest/problem'
import type { ExecutionContext } from '@nestjs/common'

import { DelegationGuard } from './delegation.guard'

// Two templates: one that allows an actor's delegation and one that does not.
const templates: Record<string, { allowedDelegations: string[] }> = {
  AllowsDelegation: { allowedDelegations: ['procuration'] },
  NoDelegation: { allowedDelegations: [] },
}

jest.mock('@island.is/application/template-loader', () => ({
  getApplicationTemplateByTypeId: (typeId: string) =>
    Promise.resolve(templates[typeId]),
}))

const APPLICATION_ID = '00000000-0000-0000-0000-000000000001'

const buildGuard = (applicationTypeId?: string) => {
  const applicationService = {
    findOneById: jest
      .fn()
      .mockResolvedValue(
        applicationTypeId ? { typeId: applicationTypeId } : null,
      ),
  }
  const applicationAccessService = {
    isDelegationAllowed: jest.fn().mockResolvedValue(true),
  }
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) }
  const guard = new DelegationGuard(
    applicationService as never,
    reflector as never,
    applicationAccessService as never,
    {} as never,
  )
  return { guard, applicationService }
}

const contextFor = (request: {
  actor?: boolean
  params?: Record<string, string>
  query?: Record<string, string>
  body?: Record<string, string>
}) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({
        user: {
          nationalId: '0101302989',
          actor: request.actor === false ? undefined : { nationalId: 'x' },
        },
        params: request.params ?? {},
        query: request.query ?? {},
        body: request.body ?? {},
      }),
    }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext)

describe('DelegationGuard', () => {
  it('lets a user without an actor through', async () => {
    const { guard } = buildGuard()

    await expect(guard.canActivate(contextFor({ actor: false }))).resolves.toBe(
      true,
    )
  })

  it('uses the type the request names before the type of the application', async () => {
    const { guard } = buildGuard('NoDelegation')

    await expect(
      guard.canActivate(
        contextFor({
          params: { id: APPLICATION_ID },
          query: { typeId: 'AllowsDelegation' },
        }),
      ),
    ).resolves.toBe(true)
  })

  it('uses the type of the application on the :id route when the request names none', async () => {
    const { guard } = buildGuard('NoDelegation')

    await expect(
      guard.canActivate(contextFor({ params: { id: APPLICATION_ID } })),
    ).rejects.toBeInstanceOf(BadSubject)
  })

  it('does not read the application from an :applicationId param', async () => {
    const { guard, applicationService } = buildGuard('AllowsDelegation')

    await expect(
      guard.canActivate(
        contextFor({ params: { applicationId: APPLICATION_ID } }),
      ),
    ).rejects.toBeInstanceOf(BadSubject)
    expect(applicationService.findOneById).not.toHaveBeenCalled()
  })

  it('uses the type in the request when there is no application id, as when creating an application', async () => {
    const { guard } = buildGuard()

    await expect(
      guard.canActivate(contextFor({ body: { typeId: 'AllowsDelegation' } })),
    ).resolves.toBe(true)
    await expect(
      guard.canActivate(contextFor({ body: { typeId: 'NoDelegation' } })),
    ).rejects.toBeInstanceOf(BadSubject)
  })
})
