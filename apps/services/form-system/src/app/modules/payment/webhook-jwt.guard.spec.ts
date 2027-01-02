import { createHash, generateKeyPairSync } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { WebhookJwtGuard } from './webhook-jwt.guard'

const issuer = 'https://payments.test/greida'
const callbackUrl = 'http://form-system.local/form/'
const audience = 'http://form-system.local'

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
})

const jwksClient = {
  getSigningKey: (_kid: string, callback: (error: Error | null, key: unknown) => void) =>
    callback(null, { getPublicKey: () => publicKey }),
} as never

const logger = {
  warn: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
} as never

const guard = new WebhookJwtGuard(
  jwksClient,
  { paymentsWebUrl: issuer, paymentApiCallbackUrl: callbackUrl } as never,
  logger,
)

const body = {
  type: 'success',
  paymentFlowId: 'flow-1',
  paymentFlowMetadata: {
    paymentId: 'payment-1',
    applicationId: 'app-1',
  },
  occurredAt: '2026-12-31T11:00:00.000Z',
  details: {
    paymentMethod: 'card',
    reason: '',
    message: '',
    eventMetadata: {},
  },
}

const payloadHash = createHash('sha256')
  .update(JSON.stringify(body))
  .digest('hex')

const sign = (overrides: Record<string, unknown> = {}, payload = body) =>
  jwt.sign(
    {
      iss: issuer,
      aud: audience,
      sub: 'flow-1',
      jti: 'jti-1',
      event_type: body.type,
      payload_hash: payloadHash,
      ...overrides,
    },
    privateKey,
    {
      algorithm: 'RS256',
      header: { alg: 'RS256', kid: 'key-1' },
      expiresIn: '5m',
    },
  )

const context = (headers: Record<string, string>, requestBody: unknown) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ headers, body: requestBody }),
    }),
  }) as never

describe('WebhookJwtGuard', () => {
  it('accepts a valid signed webhook with matching flow, type, and payload hash', async () => {
    await expect(
      guard.canActivate(
        context({ authorization: `Bearer ${sign()}` }, body),
      ),
    ).resolves.toBe(true)
  })

  it('rejects missing authorization and unsigned requests', async () => {
    await expect(guard.canActivate(context({}, body))).rejects.toThrow(
      'Missing webhook authorization header',
    )
  })

  it('rejects a token signed for another audience', async () => {
    await expect(
      guard.canActivate(
        context(
          { authorization: `Bearer ${sign({ aud: 'https://other.test' })}` },
          body,
        ),
      ),
    ).rejects.toThrow('Invalid webhook JWT')
  })

  it('rejects a token whose flow id does not match the body', async () => {
    await expect(
      guard.canActivate(
        context(
          { authorization: `Bearer ${sign({ sub: 'flow-2' })}` },
          body,
        ),
      ),
    ).rejects.toThrow('Invalid webhook JWT')
  })

  it('rejects a tampered body that does not match the payload hash', async () => {
    await expect(
      guard.canActivate(
        context(
          { authorization: `Bearer ${sign()}` },
          { ...body, type: 'success', paymentFlowMetadata: { ...body.paymentFlowMetadata, applicationId: 'app-2' } },
        ),
      ),
    ).rejects.toThrow('Invalid webhook JWT')
  })
})
