import { DistrictCommissionersScope } from '@island.is/auth/scopes'
import { defineConfig } from '@island.is/nest/config'
import { z } from 'zod'

const schema = z.object({
  xRoadServicePath: z.string(),
  scope: z.array(z.string()),
})

export const DistrictCommissionersHomeLodgingsClientConfig = defineConfig<
  z.infer<typeof schema>
>({
  name: 'DistrictCommissionersHomeLodgingsClient',
  schema,
  load: (env) => ({
    // Path to Sýslumenn's IslandMinarSidur service, shared with the P-card and
    // licenses clients despite its name.
    xRoadServicePath: env.required(
      'XROAD_DISTRICT_COMMISSIONERS_P_CARD_PATH',
      'IS-DEV/GOV/10016/Syslumenn-Protected/IslandMinarSidur',
    ),
    scope: [DistrictCommissionersScope.homeLodgingsScope],
  }),
})
