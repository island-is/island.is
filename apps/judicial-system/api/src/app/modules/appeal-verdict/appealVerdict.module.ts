import { Module } from '@nestjs/common'

import { AppealVerdictResolver } from './appealVerdict.resolver'

@Module({
  providers: [AppealVerdictResolver],
})
export class AppealVerdictModule {}
