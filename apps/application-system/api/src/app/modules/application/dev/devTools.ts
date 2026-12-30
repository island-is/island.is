import { isRunningOnEnvironment } from '@island.is/shared/utils'

/**
 * Application dev tools (act as another party, etc), meant for local use.
 * These deliberately bypass auth, scope and delegation checks. What is
 * enforced is an explicit opt-in (APPLICATION_DEV_TOOLS=true) AND "not a known
 * deployed environment" (production, staging, dev). An environment with any
 * other name would be allowed if the variable is set, so never set it there:
 *
 *   APPLICATION_DEV_TOOLS=true yarn nx serve application-system-api
 *
 * See libs/application/docs/mock-system/README.md.
 */
export const isApplicationDevToolsEnabled = (): boolean =>
  process.env.APPLICATION_DEV_TOOLS === 'true' &&
  !(['production', 'staging', 'dev'] as const).some((env) =>
    isRunningOnEnvironment(env),
  )
