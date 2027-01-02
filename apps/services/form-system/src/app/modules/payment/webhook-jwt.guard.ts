import { createHash } from 'node:crypto'
import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import type { ConfigType } from '@nestjs/config'
import jwt, {
  type JwtHeader,
  type JwtPayload,
  type SigningKeyCallback,
} from 'jsonwebtoken'
import { JwksClient } from 'jwks-rsa'
import { LOGGER_PROVIDER, type Logger } from '@island.is/logging'
import { PaymentModuleConfig } from './payment.config'

export const JwksClientProvider = {
  provide: JwksClient,
  useFactory: (config: ConfigType<typeof PaymentModuleConfig>) =>
    new JwksClient({
      jwksUri: `${config.paymentsWebUrl}/.well-known/jwks.json`,
      cache: true,
      rateLimit: true,
    }),
  inject: [PaymentModuleConfig.KEY],
}

const extractPublicKeyFromJwtHeader =
  (jwksClient: JwksClient) =>
  (header: JwtHeader, callback: SigningKeyCallback) => {
    jwksClient.getSigningKey(header.kid, (error, key) => {
      if (error || !key) {
        return callback(error || new Error('No signing key found'))
      }
      callback(null, key.getPublicKey())
    })
  }

@Injectable()
export class WebhookJwtGuard implements CanActivate {
  constructor(
    private readonly jwksClient: JwksClient,
    @Inject(PaymentModuleConfig.KEY)
    private readonly config: ConfigType<typeof PaymentModuleConfig>,
    @Inject(LOGGER_PROVIDER)
    private readonly logger: Logger,
  ) {}

  private validateIncomingJwt(
    token: string,
    body: Record<string, unknown>,
  ): Promise<JwtPayload> {
    const audience = new URL(this.config.paymentApiCallbackUrl).origin
    return new Promise((resolve, reject) => {
      jwt.verify(
        token,
        extractPublicKeyFromJwtHeader(this.jwksClient),
        {
          algorithms: ['RS256'],
          issuer: this.config.paymentsWebUrl,
          audience,
        },
        (error, decoded) => {
          if (error) {
            return reject(error)
          }
          if (typeof decoded === 'string' || !decoded?.jti) {
            return reject(new Error('Missing jti'))
          }
          if (decoded.sub !== body.paymentFlowId) {
            return reject(new Error('Payment flow id mismatch'))
          }
          if (decoded.event_type !== body.type) {
            return reject(new Error('Event type mismatch'))
          }
          const payloadHash = createHash('sha256')
            .update(JSON.stringify(body))
            .digest('hex')
          if (decoded.payload_hash !== payloadHash) {
            return reject(new Error('Payload hash mismatch'))
          }
          resolve(decoded)
        },
      )
    })
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const authHeader: string | undefined = request.headers.authorization

    if (!authHeader) {
      throw new UnauthorizedException('Missing webhook authorization header')
    }

    const [type, token] = authHeader.split(' ')
    if (type?.toLowerCase() !== 'bearer' || !token) {
      throw new UnauthorizedException('Invalid webhook authorization header')
    }

    if (!request.body || typeof request.body !== 'object') {
      throw new UnauthorizedException('Missing webhook body')
    }

    try {
      await this.validateIncomingJwt(token, request.body)
    } catch (error) {
      this.logger.warn('Webhook JWT validation error', {
        error: error instanceof Error ? error.message : error,
      })
      throw new UnauthorizedException('Invalid webhook JWT')
    }

    return true
  }
}
