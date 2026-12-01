import { Module } from '@nestjs/common'

import { FeatureModule } from '../feature/feature.module'
import {
  AppealVerdictResolver,
  DefendantAppealVerdictResolver,
} from './appealVerdict.resolver'

@Module({
  imports: [FeatureModule],
  providers: [AppealVerdictResolver, DefendantAppealVerdictResolver],
})
export class AppealVerdictModule {}
