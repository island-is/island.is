import { defineConfig } from '@island.is/nest/config'
import { z } from 'zod'

const DEFAULT_BASE_URL = 'https://milli-mala.tooling.island.is'

const schema = z.object({
  baseUrl: z.string(),
  apiKey: z.string().optional(),
  brandId: z.string().optional(),
  environment: z.string(),
})

/**
 * Digital Iceland's milli-mála gateway, which creates tickets in Fjársýsla
 * ríkisins' brand of the Zendesk. Every value is optional, so this config can
 * never stop the app from starting. Without the key or the brand, the sender
 * throws when it is called.
 */
export const EmploymentCertificateTicketConfig = defineConfig<
  z.infer<typeof schema>
>({
  name: 'EmploymentCertificateTicketConfig',
  schema,
  load: (env) => ({
    // Overridden only to point a local run at a fake gateway. Deployed
    // environments run with NODE_ENV=production and ignore it.
    baseUrl:
      (process.env.NODE_ENV !== 'production'
        ? env.optional('FJS_EMPLOYMENT_CERTIFICATE_TICKET_URL')
        : undefined) ?? DEFAULT_BASE_URL,
    apiKey: env.optional('FJS_EMPLOYMENT_CERTIFICATE_TICKET_API_KEY'),
    // The brand differs between the Zendesk sandbox and production.
    brandId: env.optional('FJS_EMPLOYMENT_CERTIFICATE_TICKET_BRAND_ID'),
    // dev, staging or prod; unset in a local run.
    environment:
      env.optional('FJS_EMPLOYMENT_CERTIFICATE_TICKET_ENV') ?? 'local',
  }),
})
