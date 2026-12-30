import { PCardClientModule } from '@island.is/clients/district-commissioners'
import { PCardClient } from './pCardClient.service'
import { Module } from '@nestjs/common'

@Module({
  imports: [PCardClientModule],
  providers: [PCardClient],
  exports: [PCardClient],
})
export class PCardModule {}
