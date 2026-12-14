import { defineConfig } from '@island.is/nest/config'
import { z } from 'zod'

const schema = z.object({
  xRoadServicePath: z.string(),
})

/** Sýslumenn's `IslandMinarSidur` X-Road service, shared by every API here. */
export const DistrictCommissionersClientConfig = defineConfig<
  z.infer<typeof schema>
>({
  name: 'DistrictCommissionersClient',
  schema,
  load: (env) => ({
    xRoadServicePath: env.required(
      'XROAD_DISTRICT_COMMISSIONERS_API_PATH',
      'IS-DEV/GOV/10016/Syslumenn-Protected/IslandMinarSidur',
    ),
  }),
})
