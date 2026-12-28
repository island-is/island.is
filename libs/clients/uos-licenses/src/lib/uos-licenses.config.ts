import { defineConfig } from '@island.is/nest/config'
import * as z from 'zod'

const schema = z.object({
  xroadPath: z.string(),
})

export const UosLicensesClientConfig = defineConfig<z.infer<typeof schema>>({
  name: 'UosLicensesClientConfig',
  schema,
  load(env) {
    return {
      xroadPath: env.required(
        'XROAD_UOS_LICENSES_PATH',
        'IS-DEV/GOV/10084/UOS-Protected/leyfi',
      ),
    }
  },
})
