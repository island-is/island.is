import { defineConfig } from '@island.is/nest/config'
import { z } from 'zod'

const schema = z.object({
  scope: z.string(),
  requiredAcr: z.string(),
  allowFakeLogin: z.boolean(),
  maxAgeInSeconds: z.number(),
})

export const MedicineDelegationStepUpConfig = defineConfig({
  name: 'MedicineDelegationStepUpConfig',
  schema,
  load: (env) => ({
    scope:
      env.optional('STEP_UP_CIBA_SCOPE') ?? 'openid @island.is/auth/step-up',
    requiredAcr: env.optional('STEP_UP_REQUIRED_ACR') ?? 'eidas-loa-high',
    // Only set for dev in infra: fake logins (gervimenn) can't reach the required acr.
    allowFakeLogin:
      (env.optionalJSON('STEP_UP_ALLOW_FAKE_LOGIN') ?? false) === true,
    maxAgeInSeconds:
      env.optionalJSON('MEDICINE_DELEGATION_STEP_UP_MAX_AGE_IN_SECONDS') ?? 600,
  }),
})
