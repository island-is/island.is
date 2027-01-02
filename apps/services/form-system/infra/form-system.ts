import {
  CodeOwners,
  json,
  ref,
  service,
  ServiceBuilder,
  scheduledJob,
  ScheduledJobBuilder,
} from '../../../../infra/src/dsl/dsl'
import {
  Base,
  ChargeFjsV2,
  Client,
  NationalRegistryB2C,
  Payment,
} from '../../../../infra/src/dsl/xroad'

const serviceName = 'services-form-system-api'
const workerName = `${serviceName}-worker`

export const serviceSetup = (services: {
  paymentsApi: ServiceBuilder<'services-payments'>
}): ServiceBuilder<typeof serviceName> =>
  service(serviceName)
    .image(serviceName)
    .namespace(serviceName)
    .serviceAccount('form-system-api')
    .codeOwner(CodeOwners.Advania)
    .db()
    .migrations()
    .env({
      IDENTITY_SERVER_ISSUER_URL: {
        dev: 'https://identity-server.dev01.devland.is',
        staging: 'https://identity-server.staging01.devland.is',
        prod: 'https://innskra.island.is',
      },
      S3_REGION: 'eu-west-1',
      S3_TIME_TO_LIVE_POST: '15',
      S3_TIME_TO_LIVE_GET: '5',
      FILE_STORAGE_UPLOAD_BUCKET: {
        dev: 'island-is-dev-upload-api',
        staging: 'island-is-staging-upload-api',
        prod: 'island-is-prod-upload-api',
      },
      FORM_SYSTEM_BUCKET: {
        dev: 'island-is-dev-form-system-presign-bucket',
        staging: 'island-is-staging-form-system-presign-bucket',
        prod: 'island-is-prod-form-system-presign-bucket',
      },
      COMPANY_REGISTRY_XROAD_PROVIDER_ID: {
        dev: 'IS-DEV/GOV/10006/Skatturinn/ft-v1',
        staging: 'IS-TEST/GOV/5402696029/Skatturinn/ft-v1',
        prod: 'IS/GOV/5402696029/Skatturinn/ft-v1',
      },
      CLIENT_LOCATION_ORIGIN: {
        dev: 'https://beta.dev01.devland.is/form',
        staging: 'https://beta.staging01.devland.is/form',
        prod: 'https://island.is/form',
        local: 'http://localhost:4200/form',
      },
      REDIS_NODES: {
        dev: json([
          'clustercfg.general-redis-cluster-group.5fzau3.euw1.cache.amazonaws.com:6379',
        ]),
        staging: json([
          'clustercfg.general-redis-cluster-group.ab9ckb.euw1.cache.amazonaws.com:6379',
        ]),
        prod: json([
          'clustercfg.general-redis-cluster-group.whakos.euw1.cache.amazonaws.com:6379',
        ]),
      },
      PAYMENTS_API_URL: ref((h) => `http://${h.svc(services.paymentsApi)}`),
      PAYMENTS_WEB_URL: {
        dev: ref(
          (ctx) =>
            `https://${
              ctx.featureDeploymentName ? `${ctx.featureDeploymentName}-` : ''
            }beta.dev01.devland.is/greida`,
        ),
        staging: `https://beta.staging01.devland.is/greida`,
        prod: `https://island.is/greida`,
      },
      PAYMENT_API_CALLBACK_URL: ref(
        (ctx) =>
          `http://${serviceName}.${
            ctx.featureDeploymentName
              ? `${ctx.featureDeploymentName}`
              : serviceName
          }.svc.cluster.local`,
      ),
    })
    .secrets({
      FORM_SYSTEM_ZENDESK_TENANT_ID_SANDBOX:
        '/k8s/form-system/FORM_SYSTEM_ZENDESK_TENANT_ID_SANDBOX',
      FORM_SYSTEM_ZENDESK_TENANT_ID_PROD:
        '/k8s/form-system/FORM_SYSTEM_ZENDESK_TENANT_ID_PROD',
      FORM_SYSTEM_ZENDESK_API_KEY_SANDBOX:
        '/k8s/form-system/FORM_SYSTEM_ZENDESK_API_KEY_SANDBOX',
      FORM_SYSTEM_ZENDESK_API_KEY_PROD:
        '/k8s/form-system/FORM_SYSTEM_ZENDESK_API_KEY_PROD',
      HEILSA_API_KEY: '/k8s/form-system/HEILSA_API_KEY',
      HASKOLI_ISLANDS_API_KEY: '/k8s/form-system/HASKOLI_ISLANDS_API_KEY',
      SYSLUMENN_HOST: '/k8s/form-system/SYSLUMENN_HOST',
      SYSLUMENN_USERNAME: '/k8s/form-system/SYSLUMENN_USERNAME',
      SYSLUMENN_PASSWORD: '/k8s/form-system/SYSLUMENN_PASSWORD',
      NTI_USERNAME: '/k8s/form-system/NTI_USERNAME',
      NTI_PASSWORD: '/k8s/form-system/NTI_PASSWORD',
      NATIONAL_REGISTRY_B2C_CLIENT_SECRET:
        '/k8s/api/NATIONAL_REGISTRY_B2C_CLIENT_SECRET',
    })
    .resources({
      limits: { cpu: '400m', memory: '512Mi' },
      requests: { cpu: '50m', memory: '256Mi' },
    })
    .xroad(Base, Client, NationalRegistryB2C, ChargeFjsV2, Payment)
    .ingress({
      primary: {
        host: {
          dev: serviceName,
          staging: serviceName,
          prod: serviceName,
        },
        paths: ['/api'],
        public: false,
      },
    })
    .liveness('/liveness')
    .readiness('/liveness')
    .grantNamespaces(
      'services-payments',
      'islandis',
      'nginx-ingress-external',
      'nginx-ingress-internal',
    )

export const workerSetup = (): ScheduledJobBuilder<typeof workerName> =>
  scheduledJob(workerName)
    .image(serviceName)
    .namespace(serviceName)
    .serviceAccount(workerName)
    .codeOwner(CodeOwners.Advania)
    .redis()
    .db()
    .env({
      S3_REGION: 'eu-west-1',
      S3_TIME_TO_LIVE_POST: '15',
      S3_TIME_TO_LIVE_GET: '5',
      FILE_STORAGE_UPLOAD_BUCKET: {
        dev: 'island-is-dev-upload-api',
        staging: 'island-is-staging-upload-api',
        prod: 'island-is-prod-upload-api',
      },
      FORM_SYSTEM_BUCKET: {
        dev: 'island-is-dev-form-system-presign-bucket',
        staging: 'island-is-staging-form-system-presign-bucket',
        prod: 'island-is-prod-form-system-presign-bucket',
      },
    })
    .args('main.cjs', '--job', 'worker')
    .command('node')
    .schedule({
      dev: '*/30 * * * *',
      staging: '*/30 * * * *',
      prod: '*/30 * * * *',
    })
    .resources({
      limits: { cpu: '400m', memory: '768Mi' },
      requests: { cpu: '150m', memory: '384Mi' },
    })
