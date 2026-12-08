import { defineTemplateApi } from '@island.is/application/types'
import { ApiActions } from '../lib/constants'

export {
  NationalRegistryV3UserApi,
  NationalRegistryV3SpouseApi,
  ChildrenCustodyInformationApiV3,
} from '@island.is/application/types'

export const CurrentApplicationApi = defineTemplateApi({
  action: ApiActions.CURRENTAPPLICATION,
  order: 2, // After municipality so the backend is pinned before looking up a current application
})

export const CreateApplicationApi = defineTemplateApi({
  action: ApiActions.CREATEAPPLICATION,
  externalDataId: 'currentApplication',
})

export const MunicipalityApi = defineTemplateApi({
  action: ApiActions.MUNICIPALITY,
  order: 1, // Make this action run after the national registry actions to have access to the municipality code
})

export const TaxDataApi = defineTemplateApi({
  action: ApiActions.TAXDATA,
  order: 2, // After municipality so the backend is pinned before fetching tax data
})

export const TaxDataSpouseApi = defineTemplateApi({
  action: ApiActions.TAXDATA,
  externalDataId: 'taxDataSpouse',
  order: 1,
})

export const SendSpouseEmailApi = defineTemplateApi({
  action: ApiActions.SENDSPOUSEEMAIL,
})

// Runs when the applicant leaves the additional documents state. Throws so a
// failed delivery keeps the applicant in the state to try again.
export const SubmitAdditionalDocumentsApi = defineTemplateApi({
  action: ApiActions.SUBMITADDITIONALDOCUMENTS,
  throwOnError: true,
})
