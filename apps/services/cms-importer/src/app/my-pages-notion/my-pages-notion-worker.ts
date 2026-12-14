import { NestFactory } from '@nestjs/core'

import { logger } from '@island.is/logging'

import { MyPagesNotionModule } from './my-pages-notion.module'
import { MyPagesNotionService } from './my-pages-notion.service'

export const myPagesNotionWorker = async () => {
  try {
    logger.info('My Pages Notion worker job initiating...')
    const app = await NestFactory.createApplicationContext(MyPagesNotionModule)
    app.enableShutdownHooks()
    await app.get(MyPagesNotionService).run()
    await app.close()
    logger.info('My Pages Notion worker finished successfully.')
    process.exit(0)
  } catch (error) {
    logger.error('My Pages Notion worker encountered an error:', error)
    process.exit(1)
  }
}
