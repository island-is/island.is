import {
  CodeOwners,
  Context,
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
  CriminalRecord,
  DataProtectionComplaint,
  DirectorateOfImmigration,
  DrivingLicense,
  EHIC,
  EnergyFunds,
  Finance,
  FishingLicense,
  HealthInsurance,
  Labor,
  MunicipalitiesFinancialAid,
  NationalRegistry,
  OccupationalLicenses,
  Passports,
  Payment,
  PaymentSchedule,
  Properties,
  RskCompanyInfo,
  RskCarRentalRate,
  RVKFinancialAid,
  SeminarsVer,
  SocialInsuranceAdministration,
  TransportAuthority,
  Vehicles,
  WorkMachines,
  SignatureCollection,
  ArborgWorkpoint,
  Inna,
  OfficialJournalOfIceland,
  OfficialJournalOfIcelandApplication,
  LegalGazette,
  VehiclesMileage,
  UniversityCareers,
  Frigg,
  HealthDirectorateVaccination,
  HealthDirectorateHealthService,
  WorkAccidents,
  NationalRegistryB2C,
  SecondarySchool,
  PracticalExams,
  RentalService,
  FireCompensation,
  VMSTUnemployment,
  RecyclingFund,
  DirectorateOfEquality,
  FjarskiptastofaSelfAssessment,
  DistrictCommissioners,
} from '../../../../infra/src/dsl/xroad'

export const GRAPHQL_API_URL_ENV_VAR_NAME = 'GRAPHQL_API_URL' // This property is a part of a circular dependency that is treated specially in certain deployment types

/**
 * Make sure that each feature deployment has its own bull prefix. Since each
 * feature deployment has its own database and applications, we don't want bull
 * jobs to jump between environments.
 */
const APPLICATION_SYSTEM_BULL_PREFIX = (ctx: Context) =>
  ctx.featureDeploymentName
    ? `application_system_api_bull_module.${ctx.featureDeploymentName}`
    : 'application_system_api_bull_module'

const namespace = 'application-system'
const serviceAccount = 'application-system-api'
export const workerSetup = (services: {
  userNotificationService: ServiceBuilder<'user-notification'>
  paymentsApi: ServiceBuilder<'services-payments'>
}): ScheduledJobBuilder<'application-system-api-worker'> =>
  scheduledJob('application-system-api-worker')
    .namespace(namespace)
    .image('application-system-api')
    .db()
    .serviceAccount('application-system-api-worker')
    .redis()
    .codeOwner(CodeOwners.ApplicationsCore)
    .env({
      IDENTITY_SERVER_CLIENT_ID: '@island.is/clients/application-system',
      IDENTITY_SERVER_ISSUER_URL: {
        dev: 'https://identity-server.dev01.devland.is',
        staging: 'https://identity-server.staging01.devland.is',
        prod: 'https://innskra.island.is',
      },
      XROAD_CHARGE_FJS_V2_PATH: {
        dev: 'IS-DEV/GOV/10021/FJS-Public/chargeFJS_v2',
        staging: 'IS-TEST/GOV/10021/FJS-Public/chargeFJS_v2',
        prod: 'IS/GOV/5402697509/FJS-Public/chargeFJS_v2',
      },
      APPLICATION_ATTACHMENT_BUCKET: {
        dev: 'island-is-dev-storage-application-system',
        staging: 'island-is-staging-storage-application-system',
        prod: 'island-is-prod-storage-application-system',
      },
      FILE_SERVICE_PRESIGN_BUCKET: {
        dev: 'island-is-dev-fs-presign-bucket',
        staging: 'island-is-staging-fs-presign-bucket',
        prod: 'island-is-prod-fs-presign-bucket',
      },
      FILE_STORAGE_UPLOAD_BUCKET: {
        dev: 'island-is-dev-upload-api',
        staging: 'island-is-staging-upload-api',
        prod: 'island-is-prod-upload-api',
      },
      CLIENT_LOCATION_ORIGIN: {
        dev: 'https://beta.dev01.devland.is/umsoknir',
        staging: 'https://beta.staging01.devland.is/umsoknir',
        prod: 'https://island.is/umsoknir',
        local: 'http://localhost:4200/umsoknir',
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
      USER_NOTIFICATION_API_URL: ref(
        (h) => `http://${h.svc(services.userNotificationService)}`,
      ),
      APPLICATION_SYSTEM_BULL_PREFIX,
      PAYMENTS_API_URL: ref((h) => `http://${h.svc(services.paymentsApi)}`),
      PAYMENT_API_CALLBACK_URL: ref(
        (ctx) =>
          `http://${
            ctx.featureDeploymentName ? `${ctx.featureDeploymentName}-` : ''
          }application-system-api.application-system.svc.cluster.local`,
      ),
    })
    .xroad(
      Base,
      Client,
      Payment,
      Inna,
      EHIC,
      WorkMachines,
      NationalRegistryB2C,
      RskCompanyInfo,
    )
    .secrets({
      IDENTITY_SERVER_CLIENT_SECRET:
        '/k8s/application-system/api/IDENTITY_SERVER_CLIENT_SECRET',
      SYSLUMENN_HOST: '/k8s/application-system-api/SYSLUMENN_HOST',
      SYSLUMENN_USERNAME: '/k8s/application-system/api/SYSLUMENN_USERNAME',
      SYSLUMENN_PASSWORD: '/k8s/application-system/api/SYSLUMENN_PASSWORD',
      DRIVING_LICENSE_BOOK_XROAD_PATH:
        '/k8s/application-system-api/DRIVING_LICENSE_BOOK_XROAD_PATH',
      DRIVING_LICENSE_BOOK_USERNAME:
        '/k8s/application-system-api/DRIVING_LICENSE_BOOK_USERNAME',
      DRIVING_LICENSE_BOOK_PASSWORD:
        '/k8s/application-system-api/DRIVING_LICENSE_BOOK_PASSWORD',
      DOKOBIT_ACCESS_TOKEN: '/k8s/application-system/api/DOKOBIT_ACCESS_TOKEN',
      DOKOBIT_URL: '/k8s/application-system-api/DOKOBIT_URL',
      ARK_BASE_URL: '/k8s/application-system-api/ARK_BASE_URL',
      DOMSYSLA_PASSWORD: '/k8s/application-system-api/DOMSYSLA_PASSWORD',
      DOMSYSLA_USERNAME: '/k8s/application-system-api/DOMSYSLA_USERNAME',
      NATIONAL_REGISTRY_B2C_CLIENT_SECRET:
        '/k8s/api/NATIONAL_REGISTRY_B2C_CLIENT_SECRET',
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

export const serviceSetup = (services: {
  documentsService: ServiceBuilder<'services-documents'>
  servicesEndorsementApi: ServiceBuilder<'services-endorsement-api'>
  skilavottordWs: ServiceBuilder<'skilavottord-ws'>
  // The user profile service is named service-portal-api in infra setup
  servicePortalApi: ServiceBuilder<'service-portal-api'>
  userNotificationService: ServiceBuilder<'services-user-notification'>
  paymentsApi: ServiceBuilder<'services-payments'>
  regulationsAdminBackend: ServiceBuilder<'regulations-admin-backend'>
}): ServiceBuilder<'application-system-api'> =>
  service('application-system-api')
    .namespace(namespace)
    .serviceAccount(serviceAccount)
    .command('node')
    .redis()
    .codeOwner(CodeOwners.ApplicationsCore)
    .args('main.cjs')
    .env({
      EMAIL_REGION: 'eu-west-1',
      IDENTITY_SERVER_ISSUER_URL: {
        dev: 'https://identity-server.dev01.devland.is',
        staging: 'https://identity-server.staging01.devland.is',
        prod: 'https://innskra.island.is',
      },
      XROAD_CHARGE_FJS_V2_TIMEOUT: '20000',
      CONTENTFUL_HOST: {
        dev: 'preview.contentful.com',
        staging: 'cdn.contentful.com',
        prod: 'cdn.contentful.com',
      },
      CLIENT_LOCATION_ORIGIN: {
        dev: ref(
          (ctx) =>
            `https://${
              ctx.featureDeploymentName ? `${ctx.featureDeploymentName}-` : ''
            }beta.dev01.devland.is/umsoknir`,
        ),
        staging: `https://beta.staging01.devland.is/umsoknir`,
        prod: `https://island.is/umsoknir`,
        local: 'http://localhost:4242/umsoknir',
      },
      APPLICATION_ATTACHMENT_BUCKET: {
        dev: 'island-is-dev-storage-application-system',
        staging: 'island-is-staging-storage-application-system',
        prod: 'island-is-prod-storage-application-system',
      },
      FILE_STORAGE_UPLOAD_BUCKET: {
        dev: 'island-is-dev-upload-api',
        staging: 'island-is-staging-upload-api',
        prod: 'island-is-prod-upload-api',
      },
      FILE_SERVICE_PRESIGN_BUCKET: {
        dev: 'island-is-dev-fs-presign-bucket',
        staging: 'island-is-staging-fs-presign-bucket',
        prod: 'island-is-prod-fs-presign-bucket',
      },
      [GRAPHQL_API_URL_ENV_VAR_NAME]: 'http://api.islandis.svc.cluster.local',
      INSTITUTION_APPLICATION_RECIPIENT_EMAIL_ADDRESS: {
        dev: 'gunnar.ingi@fjr.is',
        staging: 'gunnar.ingi@fjr.is',
        prod: 'island@island.is',
      },
      INSTITUTION_APPLICATION_RECIPIENT_NAME: {
        dev: 'Gunnar Ingi',
        staging: 'Gunnar Ingi',
        prod: 'Stafrænt Ísland',
      },
      IDENTITY_SERVER_CLIENT_ID: '@island.is/clients/application-system',
      FUNDING_GOVERNMENT_PROJECTS_APPLICATION_RECIPIENT_EMAIL_ADDRESS: {
        dev: 'gunnar.ingi@fjr.is',
        staging: 'gunnar.ingi@fjr.is',
        prod: 'island@island.is',
      },
      FUNDING_GOVERNMENT_PROJECTS_APPLICATION_RECIPIENT_NAME: {
        dev: 'Gunnar Ingi',
        staging: 'Gunnar Ingi',
        prod: 'Stafrænt Ísland',
      },
      LOGIN_SERVICE_APPLICATION_RECIPIENT_EMAIL_ADDRESS: {
        dev: 'gunnar.ingi@fjr.is',
        staging: 'gunnar.ingi@fjr.is',
        prod: 'island@island.is',
      },
      LOGIN_SERVICE_APPLICATION_RECIPIENT_NAME: {
        dev: 'Gunnar Ingi',
        staging: 'Gunnar Ingi',
        prod: 'Stafrænt Ísland',
      },
      FINANCIAL_STATEMENTS_INAO_BASE_PATH: {
        dev: 'https://dev-re.crm4.dynamics.com/api/data/v9.1',
        staging: 'https://dev-re.crm4.dynamics.com/api/data/v9.1',
        prod: 'https://star-re.crm4.dynamics.com/api/data/v9.1',
      },
      FINANCIAL_STATEMENTS_INAO_ISSUER:
        'https://login.microsoftonline.com/05a20268-aaea-4bb5-bb78-960b0462185e/v2.0',
      FINANCIAL_STATEMENTS_INAO_SCOPE: {
        dev: 'https://dev-re.crm4.dynamics.com/.default',
        staging: 'https://dev-re.crm4.dynamics.com/.default',
        prod: 'https://star-re.crm4.dynamics.com/.default',
      },
      FINANCIAL_STATEMENTS_INAO_TOKEN_ENDPOINT:
        'https://login.microsoftonline.com/05a20268-aaea-4bb5-bb78-960b0462185e/oauth2/v2.0/token',
      SERVICE_DOCUMENTS_BASEPATH: ref(
        (h) => `http://${h.svc(services.documentsService)}`,
      ),
      ENDORSEMENTS_API_BASE_PATH: ref(
        (h) => `http://${h.svc(services.servicesEndorsementApi)}`,
      ),
      DOWNLOAD_SERVICE_BASE_PATH: {
        dev: 'https://api.dev01.devland.is',
        staging: 'https://api.staging01.devland.is',
        prod: 'https://api.island.is',
      },
      XROAD_COURT_BANKRUPTCY_CERT_PATH: {
        dev: 'IS-DEV/GOV/10019/Domstolasyslan/JusticePortal-v1',
        staging: 'IS-TEST/GOV/10019/Domstolasyslan/JusticePortal-v1',
        prod: 'IS/GOV/4707171140/Domstolasyslan/JusticePortal-v1',
      },
      XROAD_ALTHINGI_OMBUDSMAN_SERVICE_PATH: {
        dev: 'IS-DEV/GOV/10047/UA-Protected/kvortun-v1',
        staging: 'IS-TEST/GOV/10047/UA-Protected/kvortun-v1',
        prod: 'IS/GOV/5605882089/UA-Protected/kvortun-v1',
      },
      XROAD_FJS_BANKINFO_PATH: {
        dev: 'IS-DEV/GOV/10021/FJS-Public/TBRBankMgrService_v1',
        staging: 'IS-TEST/GOV/10021/FJS-Public/TBRBankMgrService_v1',
        prod: 'IS/GOV/5402697509/FJS-Public/TBRBankMgrService_v1',
      },
      AUTH_PUBLIC_API_URL: {
        dev: 'https://identity-server.dev01.devland.is/api',
        staging: 'https://identity-server.staging01.devland.is/api',
        prod: 'https://innskra.island.is/api',
      },
      RECYCLING_FUND_GQL_BASE_PATH: ref(
        (h) =>
          `http://${h.svc(
            services.skilavottordWs,
          )}/app/skilavottord/api/graphql`,
      ),
      UNIVERSITY_GATEWAY_API_URL: {
        dev: 'http://services-university-gateway.services-university-gateway.svc.cluster.local',
        staging:
          'http://services-university-gateway.services-university-gateway.svc.cluster.local',
        prod: 'http://services-university-gateway.services-university-gateway.svc.cluster.local',
      },
      SERVICE_USER_PROFILE_URL: ref(
        (h) => `http://${h.svc(services.servicePortalApi)}`,
      ),
      USER_NOTIFICATION_API_URL: ref(
        (h) => `http://${h.svc(services.userNotificationService)}`,
      ),
      APPLICATION_SYSTEM_BULL_PREFIX,
      PAYMENTS_API_URL: ref((h) => `http://${h.svc(services.paymentsApi)}`),
      PAYMENT_API_CALLBACK_URL: ref(
        (ctx) =>
          `http://application-system-api.${
            ctx.featureDeploymentName
              ? `feature-${ctx.featureDeploymentName}`
              : 'application-system'
          }.svc.cluster.local`,
      ),
      HMS_CONTRACTS_AUTH_TOKEN_ENDPOINT: {
        dev: 'https://login.microsoftonline.com/{TENANT_ID}/oauth2/v2.0/token',
        staging:
          'https://login.microsoftonline.com/{TENANT_ID}/oauth2/v2.0/token',
        prod: 'https://login.microsoftonline.com/{TENANT_ID}/oauth2/v2.0/token',
      },
      HMS_CONTRACTS_AUTH_TENANT_ID: {
        dev: 'c7256472-2622-417e-8955-a54eeb0a110e',
        staging: 'c7256472-2622-417e-8955-a54eeb0a110e',
        prod: 'c7256472-2622-417e-8955-a54eeb0a110e',
      },
      HMS_CONTRACTS_AUTH_CLIENT_ID: {
        dev: 'e2411f5c-436a-4c17-aa14-eab9c225bc06',
        staging: 'e2411f5c-436a-4c17-aa14-eab9c225bc06',
        prod: '44055958-a462-4ba8-bbd2-5bfedbbd18c0',
      },
      HH_COURSES_ZENDESK_SUBJECT: {
        dev: '[TEST] Skráning á námskeið - Heilsugæsla höfuðborgarsvæðisins',
        staging:
          '[TEST] Skráning á námskeið - Heilsugæsla höfuðborgarsvæðisins',
        prod: 'Skráning á námskeið - Heilsugæsla höfuðborgarsvæðisins',
      },
      HH_COURSES_ZENDESK_ENV_TAG: {
        dev: 'hh_env_dev',
        staging: 'hh_env_staging',
        prod: 'hh_env_prod',
      },
      FJS_EMPLOYMENT_CERTIFICATE_TICKET_ENV: {
        dev: 'dev',
        staging: 'staging',
        prod: 'prod',
      },
      PERSONAL_TAX_RETURN_URL: {
        dev: 'https://vefurp.rsk.is/ws/Ums/USStadgreidslaFramtalGogn.svc',
        staging: 'https://vefurp.rsk.is/ws/Ums/USStadgreidslaFramtalGogn.svc',
        prod: 'https://vefurp.rsk.is/ws/Ums/USStadgreidslaFramtalGogn.svc',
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
      NOVA_SENDER_NAME: {
        dev: 'Island Dev',
        staging: 'Island Staging',
        prod: 'Island.is',
      },
      REGULATIONS_ADMIN_URL: ref(
        (h) => `http://${h.svc(services.regulationsAdminBackend)}`,
      ),
    })
    .xroad(
      Base,
      Client,
      Labor,
      HealthInsurance,
      NationalRegistry,
      NationalRegistryB2C,
      Payment,
      DrivingLicense,
      PaymentSchedule,
      CriminalRecord,
      DataProtectionComplaint,
      FishingLicense,
      MunicipalitiesFinancialAid,
      ChargeFjsV2,
      EnergyFunds,
      Finance,
      FireCompensation,
      Properties,
      RskCompanyInfo,
      RskCarRentalRate,
      Inna,
      VehiclesMileage,
      TransportAuthority,
      Vehicles,
      Passports,
      EHIC,
      DirectorateOfImmigration,
      SocialInsuranceAdministration,
      SeminarsVer,
      OccupationalLicenses,
      SignatureCollection,
      WorkMachines,
      ArborgWorkpoint,
      OfficialJournalOfIceland,
      OfficialJournalOfIcelandApplication,
      LegalGazette,
      UniversityCareers,
      Frigg,
      HealthDirectorateVaccination,
      HealthDirectorateHealthService,
      WorkAccidents,
      SecondarySchool,
      PracticalExams,
      RentalService,
      VMSTUnemployment,
      RecyclingFund,
      DirectorateOfEquality,
      FjarskiptastofaSelfAssessment,
      RVKFinancialAid,
      DistrictCommissioners,
    )
    .secrets({
      NOVA_URL: '/k8s/NOVA_URL_V1',
      NOVA_USERNAME: '/k8s/NOVA_USERNAME_V1',
      NOVA_PASSWORD: '/k8s/NOVA_PASSWORD_V1',
      DOKOBIT_URL: '/k8s/application-system-api/DOKOBIT_URL',
      SYSLUMENN_HOST: '/k8s/application-system-api/SYSLUMENN_HOST',
      CONTENTFUL_ACCESS_TOKEN: '/k8s/api/CONTENTFUL_ACCESS_TOKEN',
      CONTENTFUL_MANAGEMENT_ACCESS_TOKEN:
        '/k8s/application-system/api/CONTENTFUL_MANAGEMENT_ACCESS_TOKEN',
      AUTH_JWT_SECRET: '/k8s/application-system/api/AUTH_JWT_SECRET',
      SI_PUBLIC_FINANCIAL_AID_VEITA_TENANTS:
        '/k8s/application-system/FINANCIAL_AID_VEITA_TENANTS',
      DOKOBIT_ACCESS_TOKEN: '/k8s/application-system/api/DOKOBIT_ACCESS_TOKEN',
      EMAIL_FROM: '/k8s/application-system/api/EMAIL_FROM',
      EMAIL_FROM_NAME: '/k8s/application-system/api/EMAIL_FROM_NAME',
      EMAIL_REPLY_TO: '/k8s/application-system/api/EMAIL_REPLY_TO',
      EMAIL_REPLY_TO_NAME: '/k8s/application-system/api/EMAIL_REPLY_TO_NAME',
      IDENTITY_SERVER_CLIENT_SECRET:
        '/k8s/application-system/api/IDENTITY_SERVER_CLIENT_SECRET',
      DOCUMENT_PROVIDER_ONBOARDING_REVIEWER:
        '/k8s/application-system/api/DOCUMENT_PROVIDER_ONBOARDING_REVIEWER',
      SYSLUMENN_USERNAME: '/k8s/application-system/api/SYSLUMENN_USERNAME',
      SYSLUMENN_PASSWORD: '/k8s/application-system/api/SYSLUMENN_PASSWORD',
      DRIVING_LICENSE_BOOK_XROAD_PATH:
        '/k8s/application-system-api/DRIVING_LICENSE_BOOK_XROAD_PATH',
      DRIVING_LICENSE_BOOK_USERNAME:
        '/k8s/application-system-api/DRIVING_LICENSE_BOOK_USERNAME',
      DRIVING_LICENSE_BOOK_PASSWORD:
        '/k8s/application-system-api/DRIVING_LICENSE_BOOK_PASSWORD',
      ARK_BASE_URL: '/k8s/application-system-api/ARK_BASE_URL',
      FINANCIAL_STATEMENTS_INAO_CLIENT_ID:
        '/k8s/api/FINANCIAL_STATEMENTS_INAO_CLIENT_ID',
      FINANCIAL_STATEMENTS_INAO_CLIENT_SECRET:
        '/k8s/api/FINANCIAL_STATEMENTS_INAO_CLIENT_SECRET',
      VMST_ID: '/k8s/application-system/VMST_ID',
      DOMSYSLA_PASSWORD: '/k8s/application-system-api/DOMSYSLA_PASSWORD',
      DOMSYSLA_USERNAME: '/k8s/application-system-api/DOMSYSLA_USERNAME',
      ALTHINGI_OMBUDSMAN_XROAD_USERNAME:
        '/k8s/api/ALTHINGI_OMBUDSMAN_XROAD_USERNAME',
      ALTHINGI_OMBUDSMAN_XROAD_PASSWORD:
        '/k8s/api/ALTHINGI_OMBUDSMAN_XROAD_PASSWORD',
      NATIONAL_REGISTRY_B2C_CLIENT_SECRET:
        '/k8s/api/NATIONAL_REGISTRY_B2C_CLIENT_SECRET',
      HMS_CONTRACTS_AUTH_CLIENT_SECRET:
        '/k8s/application-system-api/HMS_CONTRACTS_AUTH_CLIENT_SECRET',
      ZENDESK_CONTACT_FORM_TOKEN:
        '/k8s/application-system-api/ZENDESK_HEILSUGAESLA_HOFUDBORGARSVAEDISINS_CONTACT_FORM_TOKEN',
      ZENDESK_CONTACT_FORM_SUBDOMAIN:
        '/k8s/application-system-api/ZENDESK_HEILSUGAESLA_HOFUDBORGARSVAEDISINS_CONTACT_FORM_SUBDOMAIN',
      ZENDESK_CONTACT_FORM_EMAIL:
        '/k8s/application-system-api/ZENDESK_HEILSUGAESLA_HOFUDBORGARSVAEDISINS_CONTACT_FORM_TOKEN_EMAIL',
      FJS_EMPLOYMENT_CERTIFICATE_TICKET_API_KEY:
        '/k8s/application-system-api/FJS_EMPLOYMENT_CERTIFICATE_TICKET_API_KEY',
      FJS_EMPLOYMENT_CERTIFICATE_TICKET_BRAND_ID:
        '/k8s/application-system-api/FJS_EMPLOYMENT_CERTIFICATE_TICKET_BRAND_ID',
      FJS_EMPLOYMENT_CERTIFICATE_DIRECT_URL:
        '/k8s/application-system-api/FJS_EMPLOYMENT_CERTIFICATE_DIRECT_URL',
      REGULATIONS_API_URL: '/k8s/api/REGULATIONS_API_URL',
      REGULATIONS_FILE_UPLOAD_KEY_DRAFT:
        '/k8s/api/REGULATIONS_FILE_UPLOAD_KEY_DRAFT',
      REGULATIONS_FILE_UPLOAD_KEY_PUBLISH:
        '/k8s/api/REGULATIONS_FILE_UPLOAD_KEY_PUBLISH',
      REGULATIONS_FILE_UPLOAD_KEY_PRESIGNED:
        '/k8s/api/REGULATIONS_FILE_UPLOAD_KEY_PRESIGNED',
      PERSONAL_TAX_RETURN_AGENT_NATIONAL_ID:
        '/k8s/application-system/api/PERSONAL_TAX_RETURN_AGENT_NATIONAL_ID',
      PERSONAL_TAX_RETURN_AGENT_ID:
        '/k8s/application-system/api/PERSONAL_TAX_RETURN_AGENT_ID',
    })
    .db()
    .migrations()
    .liveness({ path: '/liveness', initialDelaySeconds: 20 })
    .readiness({ path: '/liveness', initialDelaySeconds: 20 })
    .resources({
      limits: { cpu: '600m', memory: '1536Mi' },
      requests: { cpu: '200m', memory: '768Mi' },
    })
    .replicaCount({
      default: 2,
      max: 60,
      min: 2,
    })
    .ingress({
      primary: {
        host: {
          dev: ['application-payment-callback-xrd', 'application-callback-xrd'],
          staging: [
            'application-payment-callback-xrd',
            'application-callback-xrd',
          ],
          prod: [
            'application-payment-callback-xrd',
            'application-callback-xrd',
          ],
        },
        paths: ['/application-payment', '/applications'],
        public: false,
        extraAnnotations: {
          dev: {
            'nginx.ingress.kubernetes.io/proxy-buffering': 'on',
            'nginx.ingress.kubernetes.io/proxy-buffer-size': '8k',
          },
          staging: {
            'nginx.ingress.kubernetes.io/proxy-buffering': 'on',
            'nginx.ingress.kubernetes.io/proxy-buffer-size': '8k',
          },
          prod: {
            'nginx.ingress.kubernetes.io/proxy-buffering': 'on',
            'nginx.ingress.kubernetes.io/proxy-buffer-size': '8k',
          },
        },
      },
    })
    .grantNamespaces('services-payments', 'nginx-ingress-internal', 'islandis')
