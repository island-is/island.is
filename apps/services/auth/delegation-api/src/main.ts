import { bootstrap, processJob } from '@island.is/infra-nest-server'

import { AppModule } from './app/app.module'
import { environment } from './environments'
import { openApi } from './openApi'

const job = processJob()

if (job === 'worker') {
  import('./app/expiry-notifications/expiry-notifications-worker')
    .then((app) => app.worker())
    .catch((error) => {
      console.error('Failed to start the expiry notifications worker:', error)
      process.exit(1)
    })
} else {
  bootstrap({
    appModule: AppModule,
    name: 'auth-delegation-api',
    openApi,
    port: environment.port,
    enableVersioning: true,
    healthCheck: {
      database: true,
    },
  })
}
