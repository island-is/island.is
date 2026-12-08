import { PortalModule } from '@island.is/portals/core'
import { airDiscountModule } from '@island.is/portals/my-pages/air-discount'
import { applicationsModule } from '@island.is/portals/my-pages/applications'
import { assetsModule } from '@island.is/portals/my-pages/assets'
import { consentModule } from '@island.is/portals/my-pages/consent'
import { directorateOfEqualityModule } from '@island.is/portals/my-pages/directorate-of-equality'
import { documentsModule } from '@island.is/portals/my-pages/documents'
import { educationModule } from '@island.is/portals/my-pages/education'
import { educationCareerModule } from '@island.is/portals/my-pages/education-career'
import { educationStudentAssessmentModule } from '@island.is/portals/my-pages/education-student-assessment'
import { estatesModule } from '@island.is/portals/my-pages/estates'
import { financeModule } from '@island.is/portals/my-pages/finance'
import { healthModule } from '@island.is/portals/my-pages/health'
import {
  companyInformationModule,
  informationModule,
} from '@island.is/portals/my-pages/information'
import { lawAndOrderModule } from '@island.is/portals/my-pages/law-and-order'
import { licensesModule } from '@island.is/portals/my-pages/licenses'
import { occupationalLicensesModule } from '@island.is/portals/my-pages/occupational-licenses'
import { petitionsModule } from '@island.is/portals/my-pages/petitions'
import { restrictionsModule } from '@island.is/portals/my-pages/restrictions'
import { sessionsModule } from '@island.is/portals/my-pages/sessions'
import { signatureCollectionModule } from '@island.is/portals/my-pages/signature-collection'
import { socialBenefitsModule } from '@island.is/portals/my-pages/social-benefits'
import { uosLicensesModule } from '@island.is/portals/my-pages/uos-licenses'
import { createDelegationsModule } from '@island.is/portals/shared-modules/delegations'

import { indexModule } from '../module'

/**
 * NOTE:
 * Modules should only be here if they are production ready
 * or if they are ready for beta testing. Modules that are ready
 * for beta testing should be featured flagged.
 */
export const modules: PortalModule[] = [
  airDiscountModule,
  applicationsModule,
  assetsModule,
  consentModule,
  createDelegationsModule('my-pages'),
  documentsModule,
  educationCareerModule,
  educationModule,
  educationStudentAssessmentModule,
  financeModule,
  healthModule,
  indexModule,
  informationModule,
  companyInformationModule,
  directorateOfEqualityModule,
  uosLicensesModule,
  licensesModule,
  occupationalLicensesModule,
  restrictionsModule,
  sessionsModule,
  socialBenefitsModule,
  signatureCollectionModule,
  petitionsModule,
  lawAndOrderModule,
  estatesModule,
]
