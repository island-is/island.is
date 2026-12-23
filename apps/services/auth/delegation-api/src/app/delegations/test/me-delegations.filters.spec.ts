import addDays from 'date-fns/addDays'
import request from 'supertest'

import {
  CreateDelegationDTO,
  Delegation,
  DelegationsIndexService,
  DelegationValidity,
  PatchDelegationDTO,
} from '@island.is/auth-api-lib'
import {
  expectMatchingDelegations,
  findExpectedDelegationModels,
  findExpectedDelegationModelsOld,
  FixtureFactory,
} from '@island.is/services/auth/testing'
import { AuthDelegationType } from '@island.is/shared/types'
import { createNationalId } from '@island.is/testing/fixtures'
import { TestApp } from '@island.is/testing/nest'

import { setupWithAuth } from '../../../../test/setup'
import {
  testCompanyActorNationalId,
  testCompanyDelegations,
  testCompanyUser,
  testDelegations,
  testDomains,
  testScopes,
  testUser,
} from './test-data'

describe('MeDelegationsController filters', () => {
  let app: TestApp
  let server: request.SuperTest<request.Test>
  let factory: FixtureFactory
  let delegations: Record<keyof typeof testDelegations, Delegation>

  beforeAll(async () => {
    app = await setupWithAuth({
      user: testUser,
    })
    server = request(app.getHttpServer())
    factory = new FixtureFactory(app)

    // Stub fire-and-forget indexing so stray queries don't outlive the suite
    // and hit the shared test database while it is being recreated.
    const delegationIndexService = app.get(DelegationsIndexService)
    jest.spyOn(delegationIndexService, 'indexDelegations').mockImplementation()
    jest
      .spyOn(delegationIndexService, 'indexCustomDelegations')
      .mockImplementation()

    await Promise.all(
      Object.values(testDomains).map((domain) => factory.createDomain(domain)),
    )

    delegations = Object.fromEntries(
      await Promise.all(
        Object.entries(testDelegations).map(([key, delegation]) =>
          factory
            .createCustomDelegation(delegation)
            .then((delegation) => [key, delegation]),
        ),
      ),
    )
  })

  it('GET /v1/me/delegations returns all outgoing delegations across domains with all scopes', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [
        delegations.validOutgoing.id,
        delegations.futureValidOutgoing.id,
        delegations.expiredOutgoing.id,
        delegations.variedValidity.id,
        delegations.withOneNotAllowedOutgoing.id,
        delegations.validOutgoingInOtherDomain.id,
      ],
      [
        testScopes.mainValid,
        testScopes.mainFuture,
        testScopes.mainExpired,
        testScopes.otherValid,
      ],
    )

    // Act
    const res = await server.get(`/v1/me/delegations`)

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?validity=now returns valid outgoing delegations across domains with filtered scopes', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [
        delegations.validOutgoing.id,
        delegations.variedValidity.id,
        delegations.withOneNotAllowedOutgoing.id,
        delegations.validOutgoingInOtherDomain.id,
      ],
      [testScopes.mainValid, testScopes.otherValid],
    )

    // Act
    const res = await server.get(
      `/v1/me/delegations?validity=${DelegationValidity.NOW}`,
    )

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?validity=includeFuture returns future valid outgoing delegations across domains with filtered scopes', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [
        delegations.validOutgoing.id,
        delegations.futureValidOutgoing.id,
        delegations.variedValidity.id,
        delegations.withOneNotAllowedOutgoing.id,
        delegations.validOutgoingInOtherDomain.id,
      ],
      [testScopes.mainValid, testScopes.mainFuture, testScopes.otherValid],
    )

    // Act
    const res = await server.get(
      `/v1/me/delegations?validity=${DelegationValidity.INCLUDE_FUTURE}`,
    )

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?validity=past returns expired delegations across domains', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [delegations.expiredOutgoing.id, delegations.variedValidity.id],
      [testScopes.mainExpired],
    )

    // Act
    const res = await server.get(
      `/v1/me/delegations?validity=${DelegationValidity.PAST}`,
    )

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  describe('validity=includeRecentlyExpired', () => {
    const domainName = 'recentlyExpired'
    const scopeNames = {
      valid: `${domainName}.VALID`,
      recentlyExpired: `${domainName}.RECENTLY_EXPIRED`,
      longExpired: `${domainName}.LONG_EXPIRED`,
    }
    const fromNationalId = createNationalId('person')
    const scopes = [
      { scopeName: scopeNames.valid, validTo: addDays(new Date(), 30) },
      {
        scopeName: scopeNames.recentlyExpired,
        validTo: addDays(new Date(), -5),
      },
      { scopeName: scopeNames.longExpired, validTo: addDays(new Date(), -40) },
    ]
    const scopeNamesIn = (delegation?: { scopes?: { scopeName: string }[] }) =>
      delegation?.scopes?.map((scope) => scope.scopeName).sort()

    beforeAll(async () => {
      await factory.createDomain({
        name: domainName,
        apiScopes: Object.values(scopeNames).map((name) => ({
          name,
          allowExplicitDelegationGrant: true,
          supportedDelegationTypes: [AuthDelegationType.Custom],
        })),
      })
      await factory.createCustomDelegation({
        fromNationalId: testUser.nationalId,
        domainName,
        scopes,
      })
      await factory.createCustomDelegation({
        fromNationalId,
        toNationalId: testUser.nationalId,
        domainName,
        scopes,
      })
    })

    it('includes outgoing scopes that expired within the extension window', async () => {
      const res = await server.get(
        `/v1/me/delegations?validity=${DelegationValidity.INCLUDE_RECENTLY_EXPIRED}&domain=${domainName}`,
      )

      expect(res.status).toEqual(200)
      expect(res.body).toHaveLength(1)
      expect(scopeNamesIn(res.body[0])).toEqual(
        [scopeNames.recentlyExpired, scopeNames.valid].sort(),
      )
    })

    it('includes incoming scopes that expired within the extension window', async () => {
      const res = await server.get(
        `/v1/me/delegations?direction=incoming&validity=${DelegationValidity.INCLUDE_RECENTLY_EXPIRED}`,
      )

      expect(res.status).toEqual(200)
      expect(
        scopeNamesIn(
          res.body.find(
            (d: { fromNationalId: string }) =>
              d.fromNationalId === fromNationalId,
          ),
        ),
      ).toEqual([scopeNames.recentlyExpired, scopeNames.valid].sort())
    })

    it('keeps listing only valid incoming scopes for other validity values', async () => {
      const res = await server.get(
        `/v1/me/delegations?direction=incoming&validity=${DelegationValidity.ALL}`,
      )

      expect(res.status).toEqual(200)
      expect(
        scopeNamesIn(
          res.body.find(
            (d: { fromNationalId: string }) =>
              d.fromNationalId === fromNationalId,
          ),
        ),
      ).toEqual([scopeNames.valid])
    })
  })

  it('GET /v1/me/delegations?domain=domainName returns delegation for a specific domain', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [delegations.validOutgoingInOtherDomain.id],
      [testScopes.otherValid],
    )

    // Act
    const res = await server.get(
      `/v1/me/delegations?domain=${delegations.validOutgoingInOtherDomain.domainName}`,
    )

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?domain=domainName with X-Query-OtherUser returns delegation for a specific individual', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [delegations.validOutgoing.id],
      [testScopes.mainValid],
    )

    // Act
    const res = await server
      .get(`/v1/me/delegations?domain=${delegations.validOutgoing.domainName}`)
      .set('X-Query-OtherUser', delegations.validOutgoing.toNationalId)

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?domain=domainName with X-Query-OtherUser returns empty array if no delegation exists for a specific individual', async () => {
    // Act
    const res = await server
      .get(`/v1/me/delegations?domain=${delegations.validOutgoing.domainName}`)
      .set('X-Query-OtherUser', createNationalId('person'))

    // Assert
    expect(res.status).toEqual(200)
    expect(res.body).toEqual([])
  })

  it('GET /v1/me/delegations with X-Query-OtherUser fails without domainName', async () => {
    // Act
    const res = await server
      .get(`/v1/me/delegations`)
      .set('X-Query-OtherUser', delegations.validOutgoing.toNationalId)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": "Domain name is required when fetching delegation by other user.",
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it('GET /v1/me/delegations should return 400 Bad Request when direction has invalid value', async () => {
    // Act
    const res = await server.get(`/v1/me/delegations?direction=asdf`)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": "direction must be either 'incoming' or 'outgoing'.",
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it('GET /v1/me/delegations/:id should not filter expired scopes', async () => {
    // Arrange
    const expectedModel = await findExpectedDelegationModelsOld(
      factory.get(Delegation),
      delegations.variedValidity.id,
    )

    // Act
    const res = await server.get(
      `/v1/me/delegations/${delegations.variedValidity.id}`,
    )

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModel)
  })

  it('GET /v1/me/delegations/:id should return 204 if delegation belongs to another user', async () => {
    // Act
    const res = await server.get(
      `/v1/me/delegations/${delegations.otherUsers.id}`,
    )

    // Assert
    expect(res.status).toEqual(204)
  })

  it('POST /v1/me/delegations should return 400 when scopes have a validTo in the past', async () => {
    // Arrange
    const dto: CreateDelegationDTO = {
      domainName: testDomains.main.name,
      toNationalId: createNationalId('person'),
      scopes: [
        { name: testScopes.mainValid, validTo: addDays(new Date(), -3) },
      ],
    }
    // Act
    const res = await server.post(`/v1/me/delegations`).send(dto)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": "When scope validTo property is provided it must be in the future",
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it("POST /v1/me/delegations should return 400 when scopes don't have validTo set", async () => {
    // Arrange
    const dto: CreateDelegationDTO = {
      domainName: testDomains.main.name,
      toNationalId: createNationalId('person'),
      scopes: [{ name: testScopes.mainValid } as never],
    }
    // Act
    const res = await server.post(`/v1/me/delegations`).send(dto)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": Array [
          "scopes.0.validTo must be a Date instance",
        ],
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it('PATCH /v1/me/delegations/:id should return 400 when scopes have a validTo in the past', async () => {
    // Arrange
    const dto: PatchDelegationDTO = {
      updateScopes: [
        { name: testScopes.mainValid, validTo: addDays(new Date(), -3) },
      ],
    }

    // Act
    const res = await server
      .patch(`/v1/me/delegations/${delegations.validOutgoing.id}`)
      .send(dto)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": "If scope validTo property is provided it must be in the future",
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it("PATCH /v1/me/delegations/:id should return 400 when scopes don't have validTo set", async () => {
    // Arrange
    const dto: PatchDelegationDTO = {
      updateScopes: [{ name: testScopes.mainValid } as never],
    }

    // Act
    const res = await server
      .patch(`/v1/me/delegations/${delegations.validOutgoing.id}`)
      .send(dto)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": Array [
          "updateScopes.0.validTo must be a Date instance",
        ],
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it('PATCH /v1/me/delegations/:id should return 204 if delegation belongs to another user', async () => {
    // Arrange
    const dto: PatchDelegationDTO = {
      updateScopes: [
        { name: testScopes.mainValid, validTo: addDays(new Date(), 30) },
      ],
    }

    // Act
    const res = await server
      .patch(`/v1/me/delegations/${delegations.otherUsers.id}`)
      .send(dto)

    // Assert
    expect(res.status).toEqual(204)
  })

  it('PATCH /v1/me/delegations/:id should return 204 for incoming delegations', async () => {
    // Arrange
    const dto: PatchDelegationDTO = {
      updateScopes: [
        { name: testScopes.mainValid, validTo: addDays(new Date(), 30) },
      ],
    }

    // Act
    const res = await server
      .patch(`/v1/me/delegations/${delegations.incomingValid.id}`)
      .send(dto)

    // Assert:
    expect(res.status).toEqual(204)
  })

  it('DELETE /v1/me/delegations/:id should return 204 if delegation belongs to another user', async () => {
    // Act
    const res = await server.delete(
      `/v1/me/delegations/${delegations.otherUsers.id}`,
    )

    // Assert
    expect(res.status).toEqual(204)
  })

  it('DELETE /v1/me/delegations/:id/scopes returns 400 when a scope is grantable in the domain but not on this delegation', async () => {
    // Arrange
    const res = await server
      .delete(`/v1/me/delegations/${delegations.incomingValid.id}/scopes`)
      .send({ scopeNames: [testScopes.mainFuture] })

    // Assert
    expect(res.status).toEqual(400)
  })

  it('DELETE /v1/me/delegations/:id/scopes returns 400 when scopeNames is empty', async () => {
    const res = await server
      .delete(`/v1/me/delegations/${delegations.incomingValid.id}/scopes`)
      .send({ scopeNames: [] })

    // Assert
    expect(res.status).toEqual(400)
  })

  it('DELETE /v1/me/delegations/:id/scopes returns 204 when the recipient is not the to-user of the delegation', async () => {
    const res = await server
      .delete(`/v1/me/delegations/${delegations.validOutgoing.id}/scopes`)
      .send({ scopeNames: [testScopes.mainValid] })

    // Assert
    expect(res.status).toEqual(204)
  })

  it('DELETE /v1/me/delegations/:id/scopes returns 204 when the recipient revokes the only scope on an incoming delegation', async () => {
    // Act
    const res = await server
      .delete(`/v1/me/delegations/${delegations.incomingValid.id}/scopes`)
      .send({ scopeNames: [testScopes.mainValid] })

    // Assert
    expect(res.status).toEqual(204)
  })

  it('DELETE /v1/me/delegations/:id/scopes returns 204 if delegation does not belong to the user', async () => {
    // Act
    const res = await server
      .delete(`/v1/me/delegations/${delegations.otherUsers.id}/scopes`)
      .send({ scopeNames: [testScopes.mainValid] })

    // Assert
    expect(res.status).toEqual(204)
  })
})

describe('MeDelegationController company filters', () => {
  let app: TestApp
  let server: request.SuperTest<request.Test>
  let factory: FixtureFactory
  let delegations: Record<keyof typeof testCompanyDelegations, Delegation>

  beforeAll(async () => {
    app = await setupWithAuth({
      user: testCompanyUser,
    })
    server = request(app.getHttpServer())
    factory = new FixtureFactory(app)

    // Stub fire-and-forget indexing so stray queries don't outlive the suite
    // and hit the shared test database while it is being recreated.
    const delegationIndexService = app.get(DelegationsIndexService)
    jest.spyOn(delegationIndexService, 'indexDelegations').mockImplementation()
    jest
      .spyOn(delegationIndexService, 'indexCustomDelegations')
      .mockImplementation()

    await Promise.all(
      Object.values(testDomains).map((domain) => factory.createDomain(domain)),
    )

    delegations = Object.fromEntries(
      await Promise.all(
        Object.entries(testCompanyDelegations).map(([key, delegation]) =>
          factory
            .createCustomDelegation(delegation)
            .then((delegation) => [key, delegation]),
        ),
      ),
    )
  })

  it('GET /v1/me/delegations should not return delegations to the actor', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [delegations.validOutgoing.id],
    )

    // Act
    const res = await server.get(`/v1/me/delegations`)

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?domain=domainName with X-Query-OtherUser returns empty delegation array if user has access to domain but no delegation scopes', async () => {
    // Arrange
    const expectedModels = await findExpectedDelegationModels(
      factory.get(Delegation),
      [delegations.otherScope.id],
      [],
    )

    // Act
    const res = await server
      .get(`/v1/me/delegations?domain=${delegations.otherScope.domainName}`)
      .set('X-Query-OtherUser', delegations.otherScope.toNationalId)

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModels)
  })

  it('GET /v1/me/delegations?domain=domainName with X-Query-OtherUser returns empty array if user has no access in domain', async () => {
    // Act
    const res = await server
      .get(`/v1/me/delegations?domain=${delegations.otherDomain.domainName}`)
      .set('X-Query-OtherUser', delegations.otherDomain.toNationalId)

    // Assert
    expect(res.status).toEqual(200)
    expect(res.body).toEqual([])
  })

  it('GET /v1/me/delegations?domain=domainName with X-Query-OtherUser should return 400 when actor searches for self', async () => {
    // Act
    const res = await server
      .get(
        `/v1/me/delegations?domain=${delegations.actorDelegation.domainName}`,
      )
      .set('X-Query-OtherUser', delegations.actorDelegation.toNationalId)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": "Cannot fetch delegations for yourself as actor.",
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it('POST /v1/me/delegations should return 400 when creating delegation to actor', async () => {
    // Arrange
    const dto: CreateDelegationDTO = {
      domainName: testDomains.main.name,
      toNationalId: testCompanyActorNationalId,
      scopes: [
        { name: testScopes.mainValid, validTo: addDays(new Date(), 30) },
      ],
    }
    // Act
    const res = await server.post(`/v1/me/delegations`).send(dto)

    // Assert
    expect(res.status).toEqual(400)
    expect(res.body).toMatchInlineSnapshot(`
      Object {
        "detail": "Cannot create delegation to self or actor.",
        "status": 400,
        "title": "Bad Request",
        "type": "https://httpstatuses.org/400",
      }
    `)
  })

  it('GET /v1/me/delegations/:id should return empty delegation if user has access to domain but no delegation scopes', async () => {
    // Arrange
    const expectedModel = await findExpectedDelegationModelsOld(
      factory.get(Delegation),
      delegations.otherScope.id,
      [],
    )

    // Act
    const res = await server.get(
      `/v1/me/delegations/${delegations.otherScope.id}`,
    )

    // Assert
    expect(res.status).toEqual(200)
    expectMatchingDelegations(res.body, expectedModel)
  })

  it('PATCH /v1/me/delegations/:id should return 204 when updating delegation to actor', async () => {
    // Arrange
    const dto: PatchDelegationDTO = {
      updateScopes: [
        { name: testScopes.mainValid, validTo: addDays(new Date(), 30) },
      ],
    }

    // Act
    const res = await server
      .patch(`/v1/me/delegations/${delegations.actorDelegation.id}`)
      .send(dto)

    // Assert
    expect(res.status).toEqual(204)
  })
})
