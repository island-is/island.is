import { BadRequestException } from '@nestjs/common'
import { getModelToken } from '@nestjs/sequelize'
import addDays from 'date-fns/addDays'
import addYears from 'date-fns/addYears'
import startOfDay from 'date-fns/startOfDay'
import subDays from 'date-fns/subDays'
import faker from 'faker'
import request from 'supertest'

import {
  ApiScope,
  DelegationRequest,
  DelegationRequestError,
  DelegationRequestKind,
  DelegationRequestScope,
  DelegationRequestService,
  DelegationRequestStatus,
  Delegation,
  DelegationScope,
  DelegationsOutgoingService,
  Domain,
  EXTENSION_DAYS_AFTER_EXPIRY,
  EXTENSION_DAYS_BEFORE_EXPIRY,
  NamesService,
  NotificationsApi,
} from '@island.is/auth-api-lib'
import { AuthScope } from '@island.is/auth/scopes'
import { AuthDelegationType } from '@island.is/shared/types'
import {
  createCurrentUser,
  createNationalId,
} from '@island.is/testing/fixtures'
import { FixtureFactory } from '@island.is/services/auth/testing'
import { TestApp } from '@island.is/testing/nest'
import { User } from '@island.is/auth-nest-tools'

import { setupWithAuth } from '../../../../test/setup'

const path = '/v1/me/delegation-requests'

const waitForCall = async (spy: jest.SpyInstance, times = 1) => {
  for (let i = 0; i < 50 && spy.mock.calls.length < times; i++) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
}

describe('DelegationRequestsController', () => {
  const requester: User = createCurrentUser({
    scope: [AuthScope.delegations],
  })
  const granterNationalId = createNationalId('person')

  let app: TestApp
  let server: request.SuperTest<request.Test>
  let factory: FixtureFactory
  let domain: Domain
  let scope: ApiScope
  let notifySpy: jest.SpyInstance
  let svc: DelegationRequestService

  beforeAll(async () => {
    app = await setupWithAuth({ user: requester })
    server = request(app.getHttpServer())
    factory = new FixtureFactory(app)
    svc = await app.resolve(DelegationRequestService)

    domain = await factory.createDomain({ name: faker.random.word() })
    scope = await factory.createApiScope({
      domainName: domain.name,
      allowExplicitDelegationGrant: true,
    })

    const namesService = app.get(NamesService)
    jest
      .spyOn(namesService, 'getUserName')
      .mockResolvedValue(faker.name.findName())
    jest
      .spyOn(namesService, 'validateRecipientNotDeceased')
      .mockResolvedValue(faker.name.findName())

    // NotificationsApi is a scoped provider, so spy on the prototype.
    notifySpy = jest
      .spyOn(
        NotificationsApi.prototype,
        'notificationsControllerCreateHnippNotification',
      )
      .mockResolvedValue(undefined as never)
  })

  afterEach(async () => {
    await app.get(getModelToken(DelegationRequestScope)).destroy({
      where: {},
      truncate: true,
      cascade: true,
      force: true,
    })
    await app
      .get(getModelToken(DelegationRequest))
      .destroy({ where: {}, truncate: true, cascade: true, force: true })
    notifySpy.mockClear()
  })

  afterAll(async () => {
    await app.cleanUp()
  })

  const inOneYear = () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)

  const expireRequest = (id: string) =>
    app
      .get(getModelToken(DelegationRequest))
      .update({ expiresAt: new Date(Date.now() - 1000) }, { where: { id } })

  const validBody = () => ({
    toGranterNationalId: granterNationalId,
    relationship: 'Ættingi',
    reason: 'Þarf að sinna málum',
    scopes: [{ scopeName: scope.name }],
  })

  it('creates a pending request and notifies the grantor', async () => {
    const res = await server.post(path).send(validBody())

    expect(res.status).toEqual(201)
    expect(res.body).toMatchObject({
      fromNationalId: granterNationalId,
      toNationalId: requester.nationalId,
      status: DelegationRequestStatus.Pending,
    })
    expect(res.body.scopes).toHaveLength(1)
    expect(res.body.scopes[0].scopeName).toEqual(scope.name)
    await waitForCall(notifySpy)
    expect(notifySpy).toHaveBeenCalledTimes(1)
  })

  it('stores the relationship key', async () => {
    const res = await server
      .post(path)
      .send({ ...validBody(), relationship: 'parent' })

    expect(res.status).toEqual(201)
    expect(res.body.relationship).toEqual('parent')
    expect(res.body.resolvedAt).toBeNull()
  })

  it('stores a repeated scope only once', async () => {
    const res = await server.post(path).send({
      ...validBody(),
      scopes: [{ scopeName: scope.name }, { scopeName: scope.name }],
    })

    expect(res.status).toEqual(201)
    expect(res.body.scopes).toHaveLength(1)
  })

  it('accepts relationship and reason up to the validated length', async () => {
    const res = await server.post(path).send({
      ...validBody(),
      relationship: 'a'.repeat(64),
      reason: 'b'.repeat(1024),
    })

    expect(res.status).toEqual(201)
  })

  it.each(['a'.repeat(65), 'island-is.example', 'https://example', 'a@b'])(
    'rejects a relationship the grantor could read as a link or address: %s',
    async (relationship) => {
      const res = await server.post(path).send({ ...validBody(), relationship })

      expect(res.status).toEqual(400)
    },
  )

  it('still creates the request when the notification fails', async () => {
    jest
      .spyOn(app.get(NamesService), 'getUserName')
      .mockRejectedValueOnce(new Error('userinfo down'))

    const res = await server.post(path).send(validBody())

    expect(res.status).toEqual(201)
    expect(res.body.status).toEqual(DelegationRequestStatus.Pending)
  })

  it('lists outgoing requests for the requester', async () => {
    await server.post(path).send(validBody())

    const res = await server.get(path).query({ direction: 'outgoing' })

    expect(res.status).toEqual(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].toNationalId).toEqual(requester.nationalId)
  })

  it('rejects a request to self', async () => {
    const res = await server
      .post(path)
      .send({ ...validBody(), toGranterNationalId: requester.nationalId })

    expect(res.status).toEqual(400)
  })

  it('rejects a non-delegatable scope', async () => {
    const nonDelegatable = await factory.createApiScope({
      domainName: domain.name,
      allowExplicitDelegationGrant: false,
    })
    const res = await server.post(path).send({
      ...validBody(),
      scopes: [{ scopeName: nonDelegatable.name }],
    })

    expect(res.status).toEqual(400)
  })

  it('rejects a duplicate pending request', async () => {
    const first = await server.post(path).send(validBody())
    expect(first.status).toEqual(201)
    // Move the first request outside the daily rate-limit window.
    await app
      .get(getModelToken(DelegationRequest))
      .sequelize.query(
        `UPDATE delegation_request SET created = now() - interval '25 hours' WHERE id = :id`,
        { replacements: { id: first.body.id } },
      )

    const second = await server.post(path).send(validBody())

    expect(second.status).toEqual(400)
    expect(second.body.detail).toEqual(DelegationRequestError.DuplicatePending)
  })

  it('caps the number of simultaneously pending requests', async () => {
    // Default cap is 2 pending requests per requester.
    const first = await server
      .post(path)
      .send({ ...validBody(), toGranterNationalId: createNationalId('person') })
    expect(first.status).toEqual(201)
    const second = await server
      .post(path)
      .send({ ...validBody(), toGranterNationalId: createNationalId('person') })
    expect(second.status).toEqual(201)

    const third = await server
      .post(path)
      .send({ ...validBody(), toGranterNationalId: createNationalId('person') })

    expect(third.status).toEqual(400)
    expect(third.body.detail).toEqual(DelegationRequestError.TooManyPending)
  })

  it('holds the pending cap when requests are sent at the same time', async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        server.post(path).send({
          ...validBody(),
          toGranterNationalId: createNationalId('person'),
        }),
      ),
    )

    expect(results.map((res) => res.status).sort()).toEqual([
      201, 201, 400, 400,
    ])
  })

  it('blocks a requester with too many recent rejections', async () => {
    // Default lock threshold is 2 rejections within the lock window.
    for (let i = 0; i < 2; i++) {
      const created = await server.post(path).send({
        ...validBody(),
        toGranterNationalId: createNationalId('person'),
      })
      expect(created.status).toEqual(201)
      await app
        .get(getModelToken(DelegationRequest))
        .update(
          { status: DelegationRequestStatus.Rejected },
          { where: { id: created.body.id } },
        )
    }

    const res = await server.post(path).send(validBody())

    expect(res.status).toEqual(403)
    expect(res.body.detail).toEqual(DelegationRequestError.Blocked)
  })

  it('limits requests to the same grantor per day', async () => {
    const created = await server.post(path).send(validBody())
    await app
      .get(getModelToken(DelegationRequest))
      .update(
        { status: DelegationRequestStatus.Approved },
        { where: { id: created.body.id } },
      )

    const res = await server.post(path).send(validBody())

    expect(res.status).toEqual(400)
    expect(res.body.detail).toEqual(DelegationRequestError.GrantorRateLimited)
  })

  it('lets a cancelled request be resent to the same grantor the same day', async () => {
    const created = await server.post(path).send(validBody())
    await server.post(`${path}/${created.body.id}/cancel`)

    const res = await server.post(path).send(validBody())

    expect(res.status).toEqual(201)
  })

  it('limits the number of requests created per day', async () => {
    // Default limit is 5 requests per requester per day.
    for (let i = 0; i < 5; i++) {
      const created = await server.post(path).send({
        ...validBody(),
        toGranterNationalId: createNationalId('person'),
      })
      expect(created.status).toEqual(201)
      await server.post(`${path}/${created.body.id}/cancel`)
    }

    const res = await server.post(path).send({
      ...validBody(),
      toGranterNationalId: createNationalId('person'),
    })

    expect(res.status).toEqual(400)
    expect(res.body.detail).toEqual(DelegationRequestError.RateLimited)
  })

  it('does not count expired requests towards the pending cap', async () => {
    for (let i = 0; i < 2; i++) {
      const created = await server.post(path).send({
        ...validBody(),
        toGranterNationalId: createNationalId('person'),
      })
      await expireRequest(created.body.id)
    }

    const res = await server.post(path).send({
      ...validBody(),
      toGranterNationalId: createNationalId('person'),
    })

    expect(res.status).toEqual(201)
  })

  it('rejects creating a request while acting on behalf of someone', async () => {
    const actingUser = createCurrentUser({
      nationalId: createNationalId('person'),
      actor: { nationalId: requester.nationalId },
    })

    await expect(
      svc.createRequest(actingUser, validBody()),
    ).rejects.toMatchObject({ status: 403 })
  })

  describe('as grantor', () => {
    const granter = createCurrentUser({ nationalId: granterNationalId })

    it('approves by creating the delegation and linking only it', async () => {
      const created = await server.post(path).send(validBody())
      const unrelated = await factory.createCustomDelegation({
        fromNationalId: granterNationalId,
        toNationalId: requester.nationalId,
        domainName: (
          await factory.createDomain({ name: faker.random.word() })
        ).name,
      })

      const result = await svc.approve(granter, created.body.id, {
        scopes: [{ name: scope.name, validTo: inOneYear() }],
      })

      expect(result.status).toEqual(DelegationRequestStatus.Approved)
      const delegation = await app
        .get(getModelToken(Delegation))
        .findByPk(result.resolvedDelegationId)
      expect(delegation).toMatchObject({
        fromNationalId: granterNationalId,
        toNationalId: requester.nationalId,
        domainName: domain.name,
      })
      expect(result.resolvedDelegationId).not.toEqual(unrelated.id)
    })

    it('tells the requester with the approval notification only', async () => {
      const created = await server.post(path).send(validBody())
      await waitForCall(notifySpy)
      notifySpy.mockClear()
      const delegationNotifySpy = jest.spyOn(
        DelegationsOutgoingService.prototype as never,
        'notifyByRecipient',
      )

      const result = await svc.approve(granter, created.body.id, {
        scopes: [{ name: scope.name, validTo: inOneYear() }],
      })

      expect(result.resolvedAt).toBeTruthy()
      expect(delegationNotifySpy).not.toHaveBeenCalled()
      await waitForCall(notifySpy)
      expect(
        notifySpy.mock.calls.map(([arg]) => arg.createHnippNotificationDto),
      ).toEqual([
        expect.objectContaining({
          recipient: requester.nationalId,
          templateId: 'HNIPP.UMBOD.BEIDNI_UM_UMBOD_SAMTHYKKT',
        }),
      ])
      delegationNotifySpy.mockRestore()
    })

    it('cannot approve a request twice', async () => {
      const created = await server.post(path).send(validBody())
      const input = { scopes: [{ name: scope.name, validTo: inOneYear() }] }
      await svc.approve(granter, created.body.id, input)

      await expect(
        svc.approve(granter, created.body.id, input),
      ).rejects.toMatchObject({ status: 400 })
    })

    it('only approves scopes that were requested', async () => {
      const created = await server.post(path).send(validBody())
      const unrequested = await factory.createApiScope({
        domainName: domain.name,
        allowExplicitDelegationGrant: true,
      })

      await expect(
        svc.approve(granter, created.body.id, {
          scopes: [{ name: unrequested.name, validTo: inOneYear() }],
        }),
      ).rejects.toMatchObject({ status: 400 })
    })

    it('grants a scope repeated in the approval once', async () => {
      const created = await server.post(path).send(validBody())

      const result = await svc.approve(granter, created.body.id, {
        scopes: [
          { name: scope.name, validTo: inOneYear() },
          { name: scope.name, validTo: inOneYear() },
        ],
      })

      const delegationScopes = await app
        .get(getModelToken(DelegationScope))
        .findAll({ where: { delegationId: result.resolvedDelegationId } })
      expect(delegationScopes).toHaveLength(1)
    })

    it('cannot act on an expired request', async () => {
      const created = await server.post(path).send(validBody())
      await expireRequest(created.body.id)

      await expect(
        svc.approve(granter, created.body.id, {
          scopes: [{ name: scope.name, validTo: inOneYear() }],
        }),
      ).rejects.toMatchObject({ status: 400 })
      await expect(svc.reject(granter, created.body.id)).rejects.toMatchObject({
        status: 400,
      })
    })

    it('cannot cancel a request addressed to them', async () => {
      const created = await server.post(path).send(validBody())

      await expect(svc.cancel(granter, created.body.id)).rejects.toMatchObject({
        status: 404,
      })
    })
  })

  describe('authorization', () => {
    const outsider = createCurrentUser({
      nationalId: createNationalId('person'),
    })

    it('hides the request from anyone who is not a party to it', async () => {
      const created = await server.post(path).send(validBody())
      const { id } = created.body

      for (const call of [
        () => svc.findById(outsider, id),
        () => svc.reject(outsider, id),
        () => svc.cancel(outsider, id),
        () =>
          svc.approve(outsider, id, {
            scopes: [{ name: scope.name, validTo: inOneYear() }],
          }),
      ]) {
        await expect(call()).rejects.toMatchObject({ status: 404 })
      }
    })

    it('does not let the requester approve or reject their own request', async () => {
      const created = await server.post(path).send(validBody())
      const { id } = created.body

      await expect(svc.reject(requester, id)).rejects.toMatchObject({
        status: 404,
      })
      await expect(
        svc.approve(requester, id, {
          scopes: [{ name: scope.name, validTo: inOneYear() }],
        }),
      ).rejects.toMatchObject({ status: 404 })
    })
  })

  describe('company grantor', () => {
    const companyNationalId = createNationalId('company')
    const procurationHolder = createCurrentUser({
      nationalId: companyNationalId,
      actor: { nationalId: createNationalId('person') },
      delegationType: [AuthDelegationType.ProcurationHolder],
      scope: [AuthScope.delegations],
    })

    const createCompanyRequest = async (...scopeNames: string[]) => {
      const created = await app.get(getModelToken(DelegationRequest)).create({
        id: faker.datatype.uuid(),
        fromNationalId: companyNationalId,
        toNationalId: requester.nationalId,
        relationship: 'Starfsmaður',
        reason: 'Þarf að sinna málum',
        status: DelegationRequestStatus.Pending,
        createdByNationalId: requester.nationalId,
        expiresAt: inOneYear(),
      })
      await app.get(getModelToken(DelegationRequestScope)).bulkCreate(
        scopeNames.map((scopeName) => ({
          id: faker.datatype.uuid(),
          delegationRequestId: created.id,
          scopeName,
        })),
      )
      return created.id as string
    }

    it('lets a procuration holder who can grant the scopes reject', async () => {
      const companyScope = await factory.createApiScope({
        domainName: domain.name,
        allowExplicitDelegationGrant: true,
        grantToProcuringHolders: true,
      })
      const id = await createCompanyRequest(companyScope.name)

      const result = await svc.reject(procurationHolder, id)

      expect(result.status).toEqual(DelegationRequestStatus.Rejected)
    })

    it('does not let an actor reject scopes they could not grant', async () => {
      const personalScope = await factory.createApiScope({
        domainName: domain.name,
        allowExplicitDelegationGrant: true,
        grantToProcuringHolders: false,
      })
      const id = await createCompanyRequest(personalScope.name)

      await expect(svc.reject(procurationHolder, id)).rejects.toMatchObject({
        status: 403,
      })
    })

    it('lets an actor approve the part of a request they can grant', async () => {
      const [companyScope, personalScope] = await Promise.all([
        factory.createApiScope({
          domainName: domain.name,
          allowExplicitDelegationGrant: true,
          grantToProcuringHolders: true,
        }),
        factory.createApiScope({
          domainName: domain.name,
          allowExplicitDelegationGrant: true,
          grantToProcuringHolders: false,
        }),
      ])
      const id = await createCompanyRequest(
        companyScope.name,
        personalScope.name,
      )

      await expect(
        svc.approve(procurationHolder, id, {
          scopes: [{ name: personalScope.name, validTo: inOneYear() }],
        }),
      ).rejects.toMatchObject({ status: 400 })

      const result = await svc.approve(procurationHolder, id, {
        scopes: [{ name: companyScope.name, validTo: inOneYear() }],
      })

      expect(result.status).toEqual(DelegationRequestStatus.Approved)
      const granted = await app
        .get(getModelToken(DelegationScope))
        .findAll({ where: { delegationId: result.resolvedDelegationId } })
      expect(granted.map((s: DelegationScope) => s.scopeName)).toEqual([
        companyScope.name,
      ])
    })
  })

  describe('eligibility', () => {
    const eligibility = (granter?: string) =>
      server.get(
        `${path}/eligibility${
          granter ? `?toGranterNationalId=${granter}` : ''
        }`,
      )

    it('lets a requester without limits send a request', async () => {
      const res = await eligibility(granterNationalId)

      expect(res.status).toEqual(200)
      expect(res.body).toEqual({ canRequest: true })
    })

    it('reports the open request cap before a grantor is chosen', async () => {
      for (let i = 0; i < 2; i++) {
        await server.post(path).send({
          ...validBody(),
          toGranterNationalId: createNationalId('person'),
        })
      }

      const res = await eligibility()

      expect(res.body).toEqual({
        canRequest: false,
        reason: DelegationRequestError.TooManyPending,
      })
    })

    it('reports an open request to the same grantor', async () => {
      await server.post(path).send(validBody())

      const res = await eligibility(granterNationalId)

      expect(res.body).toEqual({
        canRequest: false,
        reason: DelegationRequestError.DuplicatePending,
      })
    })

    it('reports a request already sent to the grantor today', async () => {
      const created = await server.post(path).send(validBody())
      await app
        .get(getModelToken(DelegationRequest))
        .update(
          { status: DelegationRequestStatus.Approved },
          { where: { id: created.body.id } },
        )

      const [toGranter, toSomeoneElse] = await Promise.all([
        eligibility(granterNationalId),
        eligibility(createNationalId('person')),
      ])

      expect(toGranter.body).toEqual({
        canRequest: false,
        reason: DelegationRequestError.GrantorRateLimited,
      })
      expect(toSomeoneElse.body).toEqual({ canRequest: true })
    })

    it('treats a formatted grantor national id as the same grantor', async () => {
      await server.post(path).send(validBody())

      const res = await eligibility(
        `${granterNationalId.slice(0, 6)}-${granterNationalId.slice(6)}`,
      )

      expect(res.body).toEqual({
        canRequest: false,
        reason: DelegationRequestError.DuplicatePending,
      })
    })

    it('rejects an invalid grantor national id', async () => {
      const res = await eligibility('123')

      expect(res.status).toEqual(400)
    })
  })

  it('only accepts an unformatted grantor national id', async () => {
    const res = await server.post(path).send({
      ...validBody(),
      toGranterNationalId: `${granterNationalId.slice(
        0,
        6,
      )}-${granterNationalId.slice(6)}`,
    })

    expect(res.status).toEqual(400)
  })

  describe('acting on behalf of the requester', () => {
    const actingForRequester = createCurrentUser({
      nationalId: requester.nationalId,
      actor: { nationalId: createNationalId('person') },
      delegationType: [AuthDelegationType.Custom],
      scope: [AuthScope.delegations],
    })

    it("cannot see, cancel or check the requester's requests", async () => {
      const created = await server.post(path).send(validBody())
      const { id } = created.body

      expect(await svc.findAllOutgoing(actingForRequester)).toEqual([])
      await expect(svc.findById(actingForRequester, id)).rejects.toMatchObject({
        status: 404,
      })
      await expect(svc.cancel(actingForRequester, id)).rejects.toMatchObject({
        status: 403,
      })
      await expect(
        svc.checkEligibility(actingForRequester),
      ).rejects.toMatchObject({ status: 403 })
      expect((await svc.findById(requester, id)).status).toEqual(
        DelegationRequestStatus.Pending,
      )
    })
  })

  describe('acting on behalf of a person who was asked', () => {
    const actingForGrantor = (delegationType: AuthDelegationType) =>
      createCurrentUser({
        nationalId: granterNationalId,
        actor: { nationalId: createNationalId('person') },
        delegationType: [delegationType],
        scope: [AuthScope.delegations],
      })

    it('hides and blocks the request for a custom delegation holder', async () => {
      const created = await server.post(path).send(validBody())
      const { id } = created.body
      const actor = actingForGrantor(AuthDelegationType.Custom)

      expect(await svc.findAllIncoming(actor)).toEqual([])
      for (const call of [
        () => svc.findById(actor, id),
        () => svc.reject(actor, id),
        () =>
          svc.approve(actor, id, {
            scopes: [{ name: scope.name, validTo: inOneYear() }],
          }),
      ]) {
        await expect(call()).rejects.toMatchObject({ status: 404 })
      }
    })

    it('shows the request to a legal representative', async () => {
      const created = await server.post(path).send(validBody())

      const incoming = await svc.findAllIncoming(
        actingForGrantor(AuthDelegationType.LegalRepresentative),
      )

      expect(incoming.map((r) => r.id)).toEqual([created.body.id])
    })
  })

  describe('extension requests', () => {
    const extensionPath = `${path}/extension`
    const granter = createCurrentUser({ nationalId: granterNationalId })
    const today = startOfDay(new Date())
    let otherScope: ApiScope

    beforeAll(async () => {
      otherScope = await factory.createApiScope({
        domainName: domain.name,
        allowExplicitDelegationGrant: true,
      })
    })

    beforeEach(async () => {
      await app
        .get(getModelToken(Delegation))
        .destroy({ where: {}, truncate: true, cascade: true, force: true })
    })

    const giveDelegation = (
      validTo: Date,
      fromNationalId = granterNationalId,
    ) =>
      factory.createCustomDelegation({
        fromNationalId,
        toNationalId: requester.nationalId,
        domainName: domain.name,
        scopes: [
          { scopeName: scope.name, validTo },
          { scopeName: otherScope.name, validTo: addYears(today, 2) },
        ],
      })

    const extensionBody = (validTo?: Date) => ({
      toGranterNationalId: granterNationalId,
      scopes: [{ scopeName: scope.name, validTo }],
    })

    it('asks to extend an expiring scope by a year and notifies the grantor', async () => {
      const expiring = addDays(today, 5)
      await giveDelegation(expiring)

      const res = await server.post(extensionPath).send(extensionBody())

      expect(res.status).toEqual(201)
      expect(res.body).toMatchObject({
        kind: DelegationRequestKind.Extension,
        status: DelegationRequestStatus.Pending,
        fromNationalId: granterNationalId,
        relationship: null,
        reason: null,
      })
      expect(res.body.scopes).toHaveLength(1)
      expect(res.body.scopes[0]).toMatchObject({ scopeName: scope.name })
      expect(new Date(res.body.scopes[0].previousValidTo)).toEqual(expiring)
      expect(new Date(res.body.scopes[0].validTo)).toEqual(addYears(today, 1))
      await waitForCall(notifySpy)
      expect(notifySpy).toHaveBeenCalledWith({
        createHnippNotificationDto: expect.objectContaining({
          recipient: granterNationalId,
          templateId: 'HNIPP.UMBOD.BEIDNI_FRAMLENGING',
        }),
      })
    })

    it('accepts a scope that expired recently', async () => {
      await giveDelegation(subDays(today, EXTENSION_DAYS_AFTER_EXPIRY))

      const res = await server.post(extensionPath).send(extensionBody())

      expect(res.status).toEqual(201)
    })

    it.each([
      [
        'does not expire soon',
        addDays(today, EXTENSION_DAYS_BEFORE_EXPIRY + 1),
      ],
      ['expired too long ago', subDays(today, EXTENSION_DAYS_AFTER_EXPIRY + 1)],
    ])('rejects a scope that %s', async (_, validTo) => {
      await giveDelegation(validTo)

      const res = await server.post(extensionPath).send(extensionBody())

      expect(res.status).toEqual(400)
    })

    it('rejects a scope given by someone else', async () => {
      await giveDelegation(addDays(today, 5), createNationalId('person'))

      const res = await server.post(extensionPath).send(extensionBody())

      expect(res.status).toEqual(400)
    })

    it('rejects a new end date that does not extend the scope', async () => {
      const expiring = addDays(today, 5)
      await giveDelegation(expiring)

      const res = await server.post(extensionPath).send(extensionBody(expiring))

      expect(res.status).toEqual(400)
    })

    it('blocks a new request to the same grantor while it is pending', async () => {
      await giveDelegation(addDays(today, 5))
      await server.post(extensionPath).send(extensionBody())

      const res = await server.post(path).send(validBody())

      expect(res.status).toEqual(400)
      expect(res.body.detail).toEqual(DelegationRequestError.DuplicatePending)
    })

    it('approving extends only the approved scope on the existing delegation', async () => {
      const delegation = await giveDelegation(addDays(today, 5))
      const created = await server.post(extensionPath).send(extensionBody())
      const newValidTo = addYears(today, 2)

      const result = await svc.approve(granter, created.body.id, {
        scopes: [{ name: scope.name, validTo: newValidTo }],
      })

      expect(result.status).toEqual(DelegationRequestStatus.Approved)
      expect(result.resolvedDelegationId).toEqual(delegation.id)
      const scopes = await app
        .get(getModelToken(DelegationScope))
        .findAll({ where: { delegationId: delegation.id } })
      expect(
        Object.fromEntries(scopes.map((s) => [s.scopeName, s.validTo])),
      ).toEqual({
        [scope.name]: newValidTo,
        [otherScope.name]: addYears(today, 2),
      })
    })

    it('approving does not move back an end date the grantor already extended', async () => {
      const delegation = await giveDelegation(addDays(today, 5))
      const created = await server.post(extensionPath).send(extensionBody())
      const extendedDirectly = addYears(today, 3)
      await app
        .get(getModelToken(DelegationScope))
        .update(
          { validTo: extendedDirectly },
          { where: { delegationId: delegation.id, scopeName: scope.name } },
        )

      await svc.approve(granter, created.body.id, {
        scopes: [{ name: scope.name, validTo: addYears(today, 1) }],
      })

      const updated = await app.get(getModelToken(DelegationScope)).findOne({
        where: { delegationId: delegation.id, scopeName: scope.name },
      })
      expect(updated?.validTo).toEqual(extendedDirectly)
    })

    it('rejects approving an extension for a scope the grantor removed', async () => {
      const delegation = await giveDelegation(addDays(today, 5))
      const created = await server.post(extensionPath).send(extensionBody())
      await app.get(getModelToken(DelegationScope)).destroy({
        where: { delegationId: delegation.id, scopeName: scope.name },
      })

      await expect(
        svc.approve(granter, created.body.id, {
          scopes: [{ name: scope.name, validTo: addYears(today, 1) }],
        }),
      ).rejects.toThrow(BadRequestException)
      const recreated = await app.get(getModelToken(DelegationScope)).findOne({
        where: { delegationId: delegation.id, scopeName: scope.name },
      })
      expect(recreated).toBeNull()
    })
  })

  it('lets the requester cancel their own pending request', async () => {
    const created = await server.post(path).send(validBody())
    const { id } = created.body

    const res = await server.post(`${path}/${id}/cancel`)

    expect(res.status).toEqual(200)
    expect(res.body.status).toEqual(DelegationRequestStatus.Cancelled)
    expect(res.body.resolvedAt).toBeTruthy()
  })
})
