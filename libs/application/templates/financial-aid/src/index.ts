import FinancialAidTemplate from './lib/FinancialAidTemplate'

export * from './lib/FinancialAidTemplate'

export const getDataProviders = () => import('./dataProviders/')

export const getFields = () => import('./fields/')

export * from './lib/types'

export * from './lib/utils'

export {
  VEITA_TENANTS_ENV_VAR,
  getVeitaTenants,
  getVeitaTenant,
  isVeitaMunicipalityCode,
  ADDITIONAL_DOCUMENTS_FILE_TYPE,
} from './lib/constants'

export * as messages from './lib/messages'

export default FinancialAidTemplate
