import { processJob } from './app/utils'
import '@island.is/infra-tracing'

const job = processJob()

switch (job) {
  case 'energy-fund-import': {
    import(
      './app/organizations/energy-fund/jobs/energy-fund/energy-fund.worker'
    )
      .then((app) => app.energyFundWorker())
      .catch((error) => {
        console.error(
          'Failed to import or execute the energy fund import worker:',
          error,
        )
      })
    break
  }
  case 'fsre-buildings-import': {
    import(
      './app/organizations/fsre-buildings/jobs/fsre-buildings/fsre-buildings.worker'
    )
      .then((app) => app.fsreBuildingsWorker())
      .catch((error) => {
        console.error(
          'Failed to import or execute the fsre buildings import worker:',
          error,
        )
      })
    break
  }
  case 'grant-import': {
    import('./app/grants/jobs/grant-import/grant-import-worker')
      .then((app) => app.worker())
      .catch((error) => {
        console.error(
          'Failed to import or execute the cms grant import worker:',
          error,
        )
      })
    break
  }
  case 'web-sitemap': {
    import('./app/web-sitemap/web-sitemap-worker')
      .then((app) => app.webSitemapWorker())
      .catch((error) => {
        console.error(
          'Failed to import or execute the web sitemap worker:',
          error,
        )
      })
    break
  }
  case 'cms-cleanup': {
    import('./app/cms-cleanup/cms-cleanup-worker')
      .then((app) => app.cmsCleanupWorker())
      .catch((error) => {
        console.error(
          'Failed to import or execute the cms cleanup worker:',
          error,
        )
      })
    break
  }
  case 'my-pages-notion': {
    import('./app/my-pages-notion/my-pages-notion-worker')
      .then((app) => app.myPagesNotionWorker())
      .catch((error) => {
        console.error(
          'Failed to import or execute the my pages notion worker:',
          error,
        )
        process.exitCode = 1
      })
    break
  }
  default: {
    console.debug('No argument provided, nothing executed')
  }
}
