import { isRunningOnEnvironment } from '@island.is/shared/utils'

/**
 * Local-only application dev tools (act as another party, etc).
 * These deliberately bypass auth, scope and delegation checks, so they need an
 * explicit opt-in on top of "not a known deployed environment":
 *
 *   APPLICATION_DEV_TOOLS=true yarn nx serve application-system-api
 *
 * See libs/application/docs/mock-system/DECISIONS.md.
 */
export const isApplicationDevToolsEnabled = (): boolean =>
  process.env.APPLICATION_DEV_TOOLS === 'true' &&
  !(['production', 'staging', 'dev'] as const).some((env) =>
    isRunningOnEnvironment(env),
  )
