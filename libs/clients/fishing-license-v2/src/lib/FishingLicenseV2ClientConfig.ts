import { defineConfig } from '@island.is/nest/config'
import { z } from 'zod'
import { FishingLicenseScope } from '@island.is/auth/scopes'

const schema = z.object({
  scope: z.array(z.string()),
  xRoadServicePath: z.string(),
})

export const FishingLicenseV2ClientConfig = defineConfig<
  z.infer<typeof schema>
>({
  name: 'FishingLicenseV2Client',
  schema,
  load(env) {
    return {
      scope: env.optionalJSON('XROAD_FISHING_LICENSE_V2_SCOPE') ?? [
        FishingLicenseScope.fishingLicenseV2,
      ],
      xRoadServicePath: env.required(
        'FISHING_LICENSE_V2_XROAD_PROVIDER_ID',
        'IS-DEV/GOV/10115/STAV-Protected/veidileyfi-v1',
      ),
    }
  },
})
