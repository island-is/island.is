import { NestFactory } from '@nestjs/core'

import { DelegationExpiryNotificationService } from '@island.is/auth-api-lib'
import { logger } from '@island.is/logging'

import { ExpiryNotificationsWorkerModule } from './expiry-notifications-worker.module'

export const worker = async () => {
  try {
    logger.info('Delegation expiry notifications worker starting.')
    const app = await NestFactory.createApplicationContext(
      ExpiryNotificationsWorkerModule,
    )
    app.enableShutdownHooks()

    await (await app.resolve(DelegationExpiryNotificationService)).run()

    await app.close()
    logger.info('Delegation expiry notifications worker finished.')
    process.exit(0)
  } catch (error) {
    logger.error('Delegation expiry notifications worker failed', {
      message: error instanceof Error ? error.message : String(error),
    })
    process.exit(1)
  }
}
