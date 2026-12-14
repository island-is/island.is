import { getModelToken } from '@nestjs/sequelize'
import addDays from 'date-fns/addDays'
import addHours from 'date-fns/addHours'
import format from 'date-fns/format'
import startOfDay from 'date-fns/startOfDay'
import subDays from 'date-fns/subDays'
import faker from 'faker'

import {
  ApiScope,
  Delegation,
  DelegationDelegationType,
  DelegationExpiryNotificationService,
  Domain,
  NotificationsApi,
} from '@island.is/auth-api-lib'
import { FeatureFlagService } from '@island.is/nest/feature-flags'
import { FixtureFactory } from '@island.is/services/auth/testing'
import {
  AuthDelegationProvider,
  AuthDelegationType,
} from '@island.is/shared/types'
import { createNationalId } from '@island.is/testing/fixtures'
import { TestApp } from '@island.is/testing/nest'

import { setupWithAuth } from '../../../test/setup'

type HnippCall = {
  createHnippNotificationDto: {
    recipient: string
    templateId: string
    args: { key: string; value: string }[]
  }
}

describe('DelegationExpiryNotificationService', () => {
  const now = new Date()
  const tomorrow = startOfDay(addDays(now, 1))

  let app: TestApp
  let factory: FixtureFactory
  let service: DelegationExpiryNotificationService
  let domain: Domain
  let scope: ApiScope
  let otherScope: ApiScope
  let notifySpy: jest.SpyInstance

  beforeAll(async () => {
    app = await setupWithAuth()
    factory = new FixtureFactory(app)
    service = await app.resolve(DelegationExpiryNotificationService)

    domain = await factory.createDomain({ name: faker.random.word() })
    scope = await factory.createApiScope({ domainName: domain.name })
    otherScope = await factory.createApiScope({ domainName: domain.name })
    await factory.createDelegationType({
      id: AuthDelegationType.GeneralMandate,
      providerId: AuthDelegationProvider.Custom,
    })
    await factory.createTranslations(scope, 'en', {
      displayName: 'Scope in English',
    })

    // NotificationsApi is a scoped provider, so spy on the prototype.
    notifySpy = jest
      .spyOn(
        NotificationsApi.prototype,
        'notificationsControllerCreateHnippNotification',
      )
      .mockResolvedValue(undefined as never)
  })

  afterEach(async () => {
    await app
      .get(getModelToken(Delegation))
      .destroy({ where: {}, truncate: true, cascade: true, force: true })
    notifySpy.mockReset()
    notifySpy.mockResolvedValue(undefined as never)
  })

  afterAll(async () => {
    await app.cleanUp()
  })

  const createDelegation = async ({
    fromNationalId = createNationalId('person'),
    validFrom = startOfDay(subDays(now, 30)),
    scopes = [{ scopeName: scope.name, validTo: tomorrow }],
  }: {
    fromNationalId?: string
    validFrom?: Date
    scopes?: { scopeName: string; validTo: Date }[]
  } = {}) =>
    factory.createCustomDelegation({
      fromNationalId,
      toNationalId: createNationalId('person'),
      domainName: domain.name,
      scopes: scopes.map((s) => ({ ...s, validFrom })),
    })

  const createGeneralMandate = async (validTo: Date) => {
    const delegation = await app
      .get<typeof Delegation>(getModelToken(Delegation))
      .create({
        id: faker.datatype.uuid(),
        fromNationalId: createNationalId('person'),
        toNationalId: createNationalId('person'),
        fromDisplayName: faker.name.findName(),
        toName: faker.name.findName(),
      })
    await app
      .get<typeof DelegationDelegationType>(
        getModelToken(DelegationDelegationType),
      )
      .create({
        delegationId: delegation.id,
        delegationTypeId: AuthDelegationType.GeneralMandate,
        validTo,
      })
    return delegation
  }

  const calls = () =>
    notifySpy.mock.calls.map(
      ([call]: [HnippCall]) => call.createHnippNotificationDto,
    )

  const argsOf = (dto: HnippCall['createHnippNotificationDto']) =>
    Object.fromEntries(dto.args.map(({ key, value }) => [key, value]))

  it('notifies the recipient and the grantor the day before the last valid day', async () => {
    const delegation = await createDelegation()

    await service.run(now)

    expect(calls()).toHaveLength(2)
    const [toRecipient, toGrantor] = calls()
    expect(toRecipient).toMatchObject({
      recipient: delegation.toNationalId,
      templateId: 'HNIPP.UMBOD.RENNUR_UT',
    })
    expect(argsOf(toRecipient)).toMatchObject({
      name: delegation.fromDisplayName,
      scopeNamesIs: scope.displayName,
      scopeNamesEn: 'Scope in English',
      validToIs: format(tomorrow, 'dd.MM.yyyy'),
      validToEn: format(tomorrow, 'dd/MM/yyyy'),
    })
    expect(toGrantor).toMatchObject({
      recipient: delegation.fromNationalId,
      templateId: 'HNIPP.UMBOD.RENNUR_UT_VEITANDI',
    })
    expect(argsOf(toGrantor).name).toEqual(delegation.toName)
  })

  it.each([
    ['today', startOfDay(now)],
    ['the day after tomorrow', addDays(tomorrow, 1)],
  ])('does not notify when the last valid day is %s', async (_, validTo) => {
    await createDelegation({ scopes: [{ scopeName: scope.name, validTo }] })

    await service.run(now)

    expect(notifySpy).not.toHaveBeenCalled()
  })

  it('sends one notice per party listing every expiring scope', async () => {
    await createDelegation({
      scopes: [
        { scopeName: scope.name, validTo: tomorrow },
        { scopeName: otherScope.name, validTo: tomorrow },
      ],
    })

    await service.run(now)

    expect(calls()).toHaveLength(2)
    expect(argsOf(calls()[0]).scopeNamesIs.split(', ').sort()).toEqual(
      [scope.displayName, otherScope.displayName].sort(),
    )
  })

  it('lists only the expiring scopes when others stay valid', async () => {
    await createDelegation({
      scopes: [
        { scopeName: scope.name, validTo: tomorrow },
        { scopeName: otherScope.name, validTo: addDays(tomorrow, 30) },
      ],
    })

    await service.run(now)

    expect(argsOf(calls()[0]).scopeNamesIs).toEqual(scope.displayName)
  })

  it('skips grants that are valid for only a few days', async () => {
    await createDelegation({ validFrom: startOfDay(now) })

    await service.run(now)

    expect(notifySpy).not.toHaveBeenCalled()
  })

  it('notifies only the recipient when the grantor is a company', async () => {
    const delegation = await createDelegation({
      fromNationalId: createNationalId('company'),
    })

    await service.run(now)

    expect(calls()).toHaveLength(1)
    expect(calls()[0].recipient).toEqual(delegation.toNationalId)
  })

  it('sends nothing when the feature flag is off', async () => {
    const flagSpy = jest
      .spyOn(app.get(FeatureFlagService), 'getValue')
      .mockResolvedValue(false)
    await createDelegation()

    await service.run(now)

    expect(notifySpy).not.toHaveBeenCalled()
    flagSpy.mockRestore()
  })

  it('keeps sending after one notice fails', async () => {
    await createDelegation()
    await createDelegation()
    notifySpy.mockRejectedValueOnce(new Error('unavailable'))

    await service.run(now)

    expect(notifySpy).toHaveBeenCalledTimes(4)
  })

  describe('general mandates', () => {
    it('notifies both parties the day before the last valid day', async () => {
      const delegation = await createGeneralMandate(tomorrow)

      await service.run(now)

      expect(calls()).toHaveLength(2)
      const [toRecipient, toGrantor] = calls()
      expect(toRecipient).toMatchObject({
        recipient: delegation.toNationalId,
        templateId: 'HNIPP.UMBOD.ALLSHERJAR_RENNUR_UT',
      })
      expect(argsOf(toRecipient)).toEqual({
        name: delegation.fromDisplayName,
        validToIs: format(tomorrow, 'dd.MM.yyyy'),
        validToEn: format(tomorrow, 'dd/MM/yyyy'),
      })
      expect(toGrantor).toMatchObject({
        recipient: delegation.fromNationalId,
        templateId: 'HNIPP.UMBOD.ALLSHERJAR_RENNUR_UT_VEITANDI',
      })
      expect(argsOf(toGrantor).name).toEqual(delegation.toName)
    })

    it('matches any time on the last valid day', async () => {
      await createGeneralMandate(addHours(tomorrow, 18))

      await service.run(now)

      expect(calls()).toHaveLength(2)
    })

    it.each([
      ['today', startOfDay(now)],
      ['the day after tomorrow', addDays(tomorrow, 1)],
    ])('does not notify when the last valid day is %s', async (_, validTo) => {
      await createGeneralMandate(validTo)

      await service.run(now)

      expect(notifySpy).not.toHaveBeenCalled()
    })
  })
})
