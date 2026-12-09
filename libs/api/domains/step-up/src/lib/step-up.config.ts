import { z } from 'zod'

import { defineConfig } from '@island.is/nest/config'
import { isRunningOnEnvironment } from '@island.is/shared/utils'

const schema = z.object({
  scope: z.string(),
  requiredAcr: z.string(),
  allowFakeLogin: z.boolean(),
  maxAgeInSeconds: z.number(),
  unlockSeconds: z.number().min(60),
  redis: z.object({
    nodes: z.array(z.string()),
    ssl: z.boolean(),
  }),
})

export const StepUpConfig = defineConfig({
  name: 'StepUpConfig',
  schema,
  load: (env) => ({
    scope:
      env.optional('STEP_UP_CIBA_SCOPE') ?? 'openid @island.is/auth/step-up',
    requiredAcr: env.optional('STEP_UP_REQUIRED_ACR') ?? 'eidas-loa-high',
    // Only set for dev in infra: fake logins (gervimenn) can't reach the required acr.
    allowFakeLogin:
      (env.optionalJSON('STEP_UP_ALLOW_FAKE_LOGIN') ?? false) === true,
    maxAgeInSeconds:
      env.optionalJSON<number>('STEP_UP_MAX_AGE_IN_SECONDS') ?? 600,
    unlockSeconds:
      env.optionalJSON<number>('STEP_UP_UNLOCK_SECONDS') ?? 15 * 60,
    redis: {
      nodes: env.requiredJSON('REDIS_NODES', [
        'localhost:7010',
        'localhost:7011',
        'localhost:7012',
        'localhost:7013',
        'localhost:7014',
        'localhost:7015',
      ]),
      ssl: !isRunningOnEnvironment('local'),
    },
  }),
})
