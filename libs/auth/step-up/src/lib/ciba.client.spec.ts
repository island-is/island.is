import { generateKeyPairSync } from 'crypto'
import { ServiceUnavailableException } from '@nestjs/common'
import { sign } from 'jsonwebtoken'

import { Request, Response } from '@island.is/clients/middlewares'

import {
  CibaClient,
  SessionCannotStepUpError,
  StepUpTokenRejectedError,
  StepUpUnavailableError,
} from './ciba.client'
import { isCardSession, sessionLoginMethod } from './types'

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
})

jest.mock('jwks-rsa', () => ({
  JwksClient: jest.fn().mockImplementation(() => ({
    getSigningKey: jest.fn().mockResolvedValue({
      getPublicKey: () => publicKey.export({ type: 'spki', format: 'pem' }),
    }),
  })),
}))

const issuer = 'https://innskra.island.is'
const clientId = '@island.is/clients/step-up'

const fetchMock = jest.fn()

const options = {
  fetch: fetchMock,
  issuer,
  clientId,
  clientSecret: 'secret',
  scope: 'openid @island.is/auth/step-up',
  requiredAcr: 'eidas-loa-high',
}

const issueToken = (claims: Record<string, unknown> = {}) =>
  sign(
    {
      client_id: clientId,
      sub: 'subject-1',
      nationalId: '0101302989',
      acr: 'eidas-loa-high',
      amr: ['swk', 'pin'],
      auth_time: 1_800_000_000,
      ...claims,
    },
    privateKey,
    { algorithm: 'RS256', keyid: 'key-1', issuer, expiresIn: 300 },
  )

const respond = (status: number, json: Record<string, unknown>) =>
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(json), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  )

const sentRequest = (): Request => fetchMock.mock.calls[0][0]

// node-fetch's types leave out the signal.
const sentSignal = () =>
  ((sentRequest() as unknown) as { signal: AbortSignal }).signal
const sentForm = async () => new URLSearchParams(await sentRequest().text())

describe('sessionLoginMethod', () => {
  it.each([
    [{ idp: 'audkenni_app' }, 'app'],
    [{ idp: 'audkenni_sim' }, 'sim'],
    [{ idp: 'audkenni_devicelink' }, 'devicelink'],
    [{ idp: 'audkenni_card' }, 'card'],
    [{ idp: 'audkenni_newcard' }, 'card'],
    [{ idp: 'audkenni_sim', acr: 'islandis-passkey' }, 'passkey'],
    [{ idp: 'gervimadur' }, undefined],
    [{}, undefined],
  ])('%j → %s', (session, expected) => {
    expect(sessionLoginMethod(session)).toBe(expected)
  })

  it('only treats card logins as card sessions', () => {
    expect(isCardSession({ idp: 'audkenni_card' })).toBe(true)
    expect(isCardSession({ idp: 'audkenni_sim' })).toBe(false)
    expect(
      isCardSession({ idp: 'audkenni_card', acr: 'islandis-passkey' }),
    ).toBe(false)
  })
})

describe('CibaClient', () => {
  afterEach(() => fetchMock.mockReset())

  describe('start', () => {
    it("names the person only through the user's own token", async () => {
      // Arrange
      respond(200, {
        auth_req_id: 'req-1',
        expires_in: 300,
        interval: 5,
        verification_code: '4821',
        login_method: 'sim',
      })

      // Act
      const started = await new CibaClient(options).start({
        userToken: 'Bearer user-access-token',
        bindingMessage: 'Opna heilsu í appinu',
        contextHash: 'abc123',
      })

      // Assert
      expect(sentRequest().url).toBe(`${issuer}/connect/ciba`)
      const form = await sentForm()
      expect(form.get('login_hint_token')).toBe('user-access-token')
      expect(form.has('login_hint')).toBe(false)
      expect(form.get('binding_message')).toBe('Opna heilsu í appinu')
      expect(form.get('acr_values')).toBe('eidas-loa-high')
      expect(form.has('login_method')).toBe(false)
      expect(form.has('login_method_hint')).toBe(false)
      expect(form.get('context_hash')).toBe('abc123')
      expect(form.get('client_id')).toBe(clientId)
      expect(started).toEqual({
        authReqId: 'req-1',
        method: 'sim',
        expiresIn: 300,
        interval: 5,
        verificationCode: '4821',
      })
    })

    it('refuses to start without a client secret', async () => {
      await expect(
        new CibaClient({ ...options, clientSecret: '' }).start({
          userToken: 'token',
          bindingMessage: 'x',
        }),
      ).rejects.toThrow('no client secret')
    })

    it('gives up on an identity server that does not answer', async () => {
      fetchMock.mockRejectedValue(new Error('network timeout'))

      await expect(
        new CibaClient(options).start({ userToken: 't', bindingMessage: 'x' }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException)
    })

    it('gives up on an answer whose body does not arrive', async () => {
      const response = new Response('{}', { status: 200 })
      response.json = () => Promise.reject(new Error('network timeout'))
      fetchMock.mockResolvedValue(response)

      await expect(
        new CibaClient(options).start({ userToken: 't', bindingMessage: 'x' }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException)
    })

    it('aborts a body that stalls past the timeout', async () => {
      const response = new Response('{}', { status: 200 })
      response.json = () =>
        new Promise((_, reject) =>
          sentSignal().addEventListener('abort', () =>
            reject(new Error('aborted')),
          ),
        )
      fetchMock.mockResolvedValue(response)

      await expect(
        new CibaClient({ ...options, timeoutMs: 20 }).start({
          userToken: 't',
          bindingMessage: 'x',
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException)
      expect(sentSignal().aborted).toBe(true)
    })

    it('does not accept a success it cannot read', async () => {
      fetchMock.mockResolvedValue(new Response('<html>', { status: 200 }))

      await expect(
        new CibaClient(options).start({ userToken: 't', bindingMessage: 'x' }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException)
    })

    it.each([
      [{ expires_in: 120 }],
      [{ auth_req_id: 'r', expires_in: 0 }],
      [{ auth_req_id: 'r' }],
    ])(
      'does not accept a start without an id or a lifetime: %j',
      async (json) => {
        respond(200, json)

        await expect(
          new CibaClient(options).start({
            userToken: 't',
            bindingMessage: 'x',
          }),
        ).rejects.toBeInstanceOf(ServiceUnavailableException)
      },
    )

    it('reports why the identity server refused', async () => {
      respond(400, { error: 'unknown_user_id' })

      await expect(
        new CibaClient(options).start({ userToken: 't', bindingMessage: 'x' }),
      ).rejects.toThrow('unknown_user_id')
    })

    it('says when the session can never be stepped up', async () => {
      respond(400, {
        error: 'access_denied',
        error_description:
          'session_cannot_step_up: Step-up is not available for this session.',
      })

      await expect(
        new CibaClient(options).start({ userToken: 't', bindingMessage: 'x' }),
      ).rejects.toBeInstanceOf(SessionCannotStepUpError)
    })

    it('says when step-up is not available for the person', async () => {
      respond(400, {
        error: 'access_denied',
        error_description:
          'step_up_unavailable: Step-up authentication is not enabled.',
      })

      await expect(
        new CibaClient(options).start({ userToken: 't', bindingMessage: 'x' }),
      ).rejects.toBeInstanceOf(StepUpUnavailableError)
    })

    it('does not mistake a passing refusal for it', async () => {
      respond(400, {
        error: 'access_denied',
        error_description: 'Too many step-ups are waiting for this person.',
      })

      const error = await new CibaClient(options)
        .start({ userToken: 't', bindingMessage: 'x' })
        .catch((e) => e)
      expect(error).not.toBeInstanceOf(SessionCannotStepUpError)
    })
  })

  describe('poll', () => {
    it.each([
      ['authorization_pending', 'pending'],
      ['slow_down', 'pending'],
      ['access_denied', 'denied'],
      ['expired_token', 'expired'],
      ['invalid_grant', 'expired'],
    ])('maps %s to %s', async (error, status) => {
      respond(400, { error })

      await expect(new CibaClient(options).poll('req-1')).resolves.toEqual({
        status,
      })
    })

    it('returns what the verified token vouches for', async () => {
      respond(200, {
        access_token: issueToken({ step_up_context_hash: 'abc123' }),
      })

      const result = await new CibaClient(options).poll('req-1')

      expect(result).toEqual({
        status: 'authenticated',
        claims: {
          sub: 'subject-1',
          nationalId: '0101302989',
          acr: 'eidas-loa-high',
          amr: ['swk', 'pin'],
          authTime: new Date(1_800_000_000 * 1000),
          certificateThumbprint: undefined,
          contextHash: 'abc123',
        },
      })
    })

    it('refuses a token issued to another client', async () => {
      respond(200, { access_token: issueToken({ client_id: 'someone-else' }) })

      await expect(new CibaClient(options).poll('req-1')).rejects.toThrow(
        'different client',
      )
    })

    it('refuses a token from another issuer', async () => {
      respond(200, {
        access_token: sign(
          { client_id: clientId, sub: 's', nationalId: 'n', auth_time: 1 },
          privateKey,
          { algorithm: 'RS256', keyid: 'key-1', issuer: 'https://evil' },
        ),
      })

      await expect(new CibaClient(options).poll('req-1')).rejects.toThrow(
        'jwt issuer invalid',
      )
    })

    it('refuses a token without an authentication time', async () => {
      respond(200, { access_token: issueToken({ auth_time: undefined }) })

      await expect(new CibaClient(options).poll('req-1')).rejects.toThrow(
        'when the person authenticated',
      )
    })

    it('tells a rejected token apart from an outage', async () => {
      respond(200, { access_token: issueToken({ client_id: 'someone-else' }) })
      await expect(
        new CibaClient(options).poll('req-1'),
      ).rejects.toBeInstanceOf(StepUpTokenRejectedError)

      fetchMock.mockRejectedValue(new Error('ECONNRESET'))
      await expect(
        new CibaClient(options).poll('req-1'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException)
    })
  })
})
