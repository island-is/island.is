import { Module } from '@nestjs/common'
import { ConfigType } from '@nestjs/config'

import { LoggingModule } from '@island.is/logging'
import { ConfigModule } from '@island.is/nest/config'

import { NotionClient } from '../repositories/notion/notion.client'
import { MyPagesNotionConfig } from './my-pages-notion.config'
import { MyPagesNotionService } from './my-pages-notion.service'

@Module({
  imports: [
    LoggingModule,
    ConfigModule.forRoot({
      isGlobal: true,
      load: [MyPagesNotionConfig],
    }),
  ],
  providers: [
    MyPagesNotionService,
    {
      provide: NotionClient,
      useFactory: (config: ConfigType<typeof MyPagesNotionConfig>) =>
        new NotionClient({ apiKey: config.notionApiKey }),
      inject: [MyPagesNotionConfig.KEY],
    },
  ],
})
export class MyPagesNotionModule {}
