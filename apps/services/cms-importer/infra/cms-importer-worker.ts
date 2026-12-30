import {
  ref,
  scheduledJob,
  ScheduledJobBuilder,
  service,
  ServiceBuilder,
} from '../../../../infra/src/dsl/dsl'

export const workerSetup = (): ScheduledJobBuilder<'cms-importer-worker'> =>
  scheduledJob('cms-importer-worker')
    .image('services-cms-importer')
    .namespace('cms-importer')
    .env({
      RANNIS_GRANTS_URL: {
        dev: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
        staging: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
        prod: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
      },
    })
    .secrets({
      CONTENTFUL_MANAGEMENT_ACCESS_TOKEN:
        '/k8s/contentful-entry-tagger/CONTENTFUL_MANAGEMENT_ACCESS_TOKEN',
    })
    .command('node')
    .args('main.cjs', '--job', 'grant-import')
    .schedule({
      // Schedule to run daily at 15:00 and midnight, every 3 hours on dev.
      dev: '0 */3 * * *',
      staging: '0 15,0 * * *',
      prod: '0 15,0 * * *',
    })

export const energyFundImportSetup =
  (): ScheduledJobBuilder<'cms-importer-energy-fund-import'> =>
    scheduledJob('cms-importer-energy-fund-import')
      .image('services-cms-importer')
      .namespace('cms-importer')
      .env({
        RANNIS_GRANTS_URL: {
          dev: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
          staging: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
          prod: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
        },
      })
      .secrets({
        CONTENTFUL_MANAGEMENT_ACCESS_TOKEN:
          '/k8s/contentful-entry-tagger/CONTENTFUL_MANAGEMENT_ACCESS_TOKEN',
      })
      .command('node')
      .schedule({
        dev: '0 8 * * 1',
        staging: '0 8 * * 1',
        prod: '0 8 * * 1',
      })
      .args('main.cjs')

export const fsreBuildingsImportSetup =
  (): ScheduledJobBuilder<'cms-importer-fsre-buildings-import'> =>
    scheduledJob('cms-importer-fsre-buildings-import')
      .image('services-cms-importer')
      .namespace('cms-importer')
      .env({
        RANNIS_GRANTS_URL: {
          dev: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
          staging: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
          prod: 'https://sjodir.rannis.is/statistics/fund_schedule.php',
        },
      })
      .secrets({
        CONTENTFUL_MANAGEMENT_ACCESS_TOKEN:
          '/k8s/contentful-entry-tagger/CONTENTFUL_MANAGEMENT_ACCESS_TOKEN',
      })
      .command('node')
      .schedule({
        dev: '0 8 * * 1',
        staging: '0 8 * * 1',
        prod: '0 8 * * 1',
      })
      .args('main.cjs')

export const webSitemapImportSetup =
  (): ScheduledJobBuilder<'cms-importer-web-sitemap'> =>
    scheduledJob('cms-importer-web-sitemap')
      .image('services-cms-importer')
      .namespace('cms-importer')
      .serviceAccount('cms-importer-web-sitemap')
      .env({
        S3_BUCKET: {
          dev: 'island-is-dev-cms-importer',
          staging: 'island-is-staging-cms-importer',
          prod: 'island-is-prod-cms-importer',
        },
      })
      .secrets({
        CONTENTFUL_MANAGEMENT_ACCESS_TOKEN:
          '/k8s/contentful-entry-tagger/CONTENTFUL_MANAGEMENT_ACCESS_TOKEN',
      })
      .command('node')
      .args('main.cjs', '--job', 'web-sitemap')
      .schedule({
        dev: '0 3 */2 * *',
        staging: '0 4 * * 0',
        prod: '0 0 * * *',
      })

export const cmsCleanupSetup =
  (): ScheduledJobBuilder<'cms-importer-cms-cleanup'> =>
    scheduledJob('cms-importer-cms-cleanup')
      .image('services-cms-importer')
      .namespace('cms-importer')
      .secrets({
        CONTENTFUL_MANAGEMENT_ACCESS_TOKEN:
          '/k8s/contentful-entry-tagger/CONTENTFUL_MANAGEMENT_ACCESS_TOKEN',
      })
      .command('node')
      .args('main.cjs', '--job', 'cms-cleanup')
      .resources({
        limits: { cpu: '400m', memory: '4096Mi' },
        requests: { cpu: '100m', memory: '1024Mi' },
      })
      .schedule({
        dev: '0 0 * * 0',
        staging: '0 0 * * 0',
        prod: '0 0 * * 0',
      })

export const myPagesNotionSetup = (services: {
  api: ServiceBuilder<'api'>
  servicePortal: ServiceBuilder<'service-portal'>
}): ScheduledJobBuilder<'cms-importer-my-pages-notion'> =>
  scheduledJob('cms-importer-my-pages-notion')
    .image('services-cms-importer')
    .namespace('cms-importer')
    .env({
      MY_PAGES_NAVIGATION_URL: ref(
        (h) =>
          `http://${h.svc(services.servicePortal)}/minarsidur/navigation.json`,
      ),
      GRAPHQL_API_URL: ref((h) => `http://${h.svc(services.api)}/api/graphql`),
      MY_PAGES_PUBLIC_URL: {
        dev: 'https://beta.dev01.devland.is/minarsidur',
        staging: 'https://beta.staging01.devland.is/minarsidur',
        prod: 'https://island.is/minarsidur',
      },
      NOTION_PAGE_LIST_DATA_SOURCE_ID: {
        dev: '6b05a767-01d6-8370-b306-87daa93604cc',
        staging: '6b05a767-01d6-8370-b306-87daa93604cc',
        prod: 'fbb5a767-01d6-83b4-8f2a-0791ec3895f1',
      },
      NOTION_CHANGE_HISTORY_DATA_SOURCE_ID: {
        dev: 'c115a767-01d6-8356-b77b-87b53d37055c',
        staging: 'c115a767-01d6-8356-b77b-87b53d37055c',
        prod: '42b5a767-01d6-8087-8c29-000bd1aca4ff',
      },
    })
    .secrets({
      MY_PAGES_NOTION_IMPORT_API_KEY:
        '/k8s/cms-importer/MY_PAGES_NOTION_IMPORT_API_KEY',
    })
    .command('node')
    .args('main.cjs', '--job', 'my-pages-notion')
    .concurrencyPolicy('Forbid')
    .schedule({
      dev: '0 6 * * *',
      staging: '0 6 * * *',
      prod: '0 6 * * *',
    })
