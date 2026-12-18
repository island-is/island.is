import { getModelToken } from '@nestjs/sequelize'
import request from 'supertest'

import {
  ApiScopeUser,
  ApiScopeUserAccess,
  SequelizeConfigService,
} from '@island.is/auth-api-lib'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { FixtureFactory } from '@island.is/services/auth/testing'
import { createCurrentUser } from '@island.is/testing/fixtures'
import { setupApp, TestApp } from '@island.is/testing/nest'

import { AppModule } from '../../../app.module'

const tenant = '@owner.is'
const scopeName = '@owner.is/scope'
const knownUser = '0101302399'
const unknownUser = '0101307789'

const superUser = createCurrentUser({
  nationalId: '1111111111',
  scope: [AdminPortalScope.idsAdminSuperUser],
})

const path = `/v2/me/tenants/${encodeURIComponent(
  tenant,
)}/scopes/${encodeURIComponent(scopeName)}/users`

describe('MeScopeUsersController', () => {
  let app: TestApp
  let server: request.SuperTest<request.Test>

  const accessRows = () =>
    app
      .get<typeof ApiScopeUserAccess>(getModelToken(ApiScopeUserAccess))
      .findAll({ where: { scope: scopeName } })

  beforeAll(async () => {
    app = await setupApp({
      AppModule,
      SequelizeConfigService,
      user: superUser,
      dbType: 'postgres',
    })
    server = request(app.getHttpServer())

    const fixtureFactory = new FixtureFactory(app)
    await fixtureFactory.createDomain({
      name: tenant,
      nationalId: superUser.nationalId,
    })
    await fixtureFactory.createApiScope({
      name: scopeName,
      domainName: tenant,
      isAccessControlled: true,
    })
    await app
      .get<typeof ApiScopeUser>(getModelToken(ApiScopeUser))
      .create({ nationalId: knownUser, name: 'Known', email: 'known@test.is' })
  })

  afterAll(async () => {
    await app.cleanUp()
  })

  it('PATCH gives an API scope user access to the scope', async () => {
    const res = await server
      .patch(path)
      .send({ addedNationalIds: [knownUser], removedNationalIds: [] })

    expect(res.status).toEqual(200)
    expect((await accessRows()).map((row) => row.nationalId)).toEqual([
      knownUser,
    ])
  })

  it('PATCH refuses someone who is not an API scope user, and changes nothing', async () => {
    const res = await server.patch(path).send({
      addedNationalIds: [unknownUser],
      removedNationalIds: [knownUser],
    })

    expect(res.status).toEqual(400)
    expect((await accessRows()).map((row) => row.nationalId)).toEqual([
      knownUser,
    ])
  })
})
