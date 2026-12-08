import { lazy } from 'react'
import { ApiScope } from '@island.is/auth/scopes'
import { Features } from '@island.is/react/feature-flags'
import { UniversityCareersStudyType } from '@island.is/api/schema'
import { PortalModule } from '@island.is/portals/core'
import { EducationPaths } from './lib/paths'
import { m } from '@island.is/portals/my-pages/core'
import { primarySchoolKeyInfoMessages as kim } from './lib/messages'
import { Navigate } from 'react-router-dom'
import { EducationRootRedirect } from './screens/EducationOverview/EducationRootRedirect'
import { primarySchoolStudentLoader } from './screens/PrimarySchool/PrimarySchoolStudent/PrimarySchoolStudent.loader'
import {
  primarySchoolGateLoader,
  educationAssessmentGateLoader,
} from './screens/PrimarySchool/PrimarySchool/PrimarySchoolGate.loader'

const EducationOverview = lazy(() =>
  import('./screens/EducationOverview/EducationOverview'),
)

const EducationOverviewContactEdit = lazy(() =>
  import('./screens/EducationOverview/ContactEdit'),
)

const EducationCareer = lazy(() =>
  import('../../education-career/src/screens/EducationCareer/EducationCareer'),
)

const UniversityGraduation = lazy(() =>
  import('./screens/University/UniversityGraduation/UniversityGraduation'),
)

const UniversityGraduationDetail = lazy(() =>
  import(
    './screens/University/UniversityGraduationDetail/UniversityGraduationDetail'
  ),
)

const SecondarySchoolCareer = lazy(() =>
  import(
    './screens/SecondarySchool/SecondarySchoolCareer/SecondarySchoolCareer'
  ),
)

const SecondarySchoolGraduationOverview = lazy(() =>
  import(
    './screens/SecondarySchool/SecondarySchoolGraduationOverview/SecondarySchoolGraduationOverview'
  ),
)

const SecondarySchoolGraduationSingle = lazy(() =>
  import(
    './screens/SecondarySchool/SecondarySchoolGraduationSingle/SecondarySchoolGraduationSingle'
  ),
)

const SecondarySchoolGraduationDetail = lazy(() =>
  import(
    './screens/SecondarySchool/SecondarySchoolGraduationDetail/SecondarySchoolGraduationDetail'
  ),
)

const DrivingLessonsBook = lazy(() =>
  import('./screens/DrivingLessons/DrivingLessonsBook/DrivingLessonsBook'),
)

const PrimarySchool = lazy(() =>
  import('./screens/PrimarySchool/PrimarySchool/PrimarySchool'),
)

const PrimarySchoolStudentWrapper = lazy(() =>
  import(
    './screens/PrimarySchool/PrimarySchoolStudent/PrimarySchoolStudentWrapper'
  ),
)

const PrimarySchoolOverview = lazy(() =>
  import('./screens/PrimarySchool/PrimarySchoolOverview/PrimarySchoolOverview'),
)

const PrimarySchoolAssessment = lazy(() =>
  import(
    './screens/PrimarySchool/PrimarySchoolAssessment/PrimarySchoolAssessment'
  ),
)

const PrimarySchoolContactAdd = lazy(() =>
  import(
    './screens/PrimarySchool/PrimarySchoolOverview/keyInfo/edit/EmergencyContactAdd'
  ),
)

const PrimarySchoolContactEdit = lazy(() =>
  import(
    './screens/PrimarySchool/PrimarySchoolOverview/keyInfo/edit/EmergencyContactEdit'
  ),
)

const PrimarySchoolLanguageEdit = lazy(() =>
  import(
    './screens/PrimarySchool/PrimarySchoolOverview/keyInfo/edit/LanguageProfileEdit'
  ),
)

const PrimarySchoolHealthEdit = lazy(() =>
  import(
    './screens/PrimarySchool/PrimarySchoolOverview/keyInfo/edit/HealthProfileEdit'
  ),
)

const PRIMARY_SCHOOL_FLAG = 'PrimarySchool'
// Key information (lykilupplýsingar) has its own flag, so the edit screens can
// stay unreachable while the rest of the primary-school page is live.
const KEY_INFO_FLAG = Features.isServicePortalPrimarySchoolKeyInfoEnabled
const MICRO_CREDENTIALS_FLAG = 'UniversityMicroCredentials'
const OVERVIEW_FLAG = Features.isServicePortalEducationOverviewPageEnabled

export const educationModule: PortalModule = {
  name: 'Menntun',
  enabled: ({ isCompany }) => !isCompany,
  routes: ({ userInfo, ...rest }) => [
    {
      name: 'Menntun',
      path: EducationPaths.EducationRoot,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <EducationRootRedirect isActor={!!userInfo.profile.actor} />,
    },

    {
      name: m.myEducation,
      path: EducationPaths.EducationOverview,
      key: OVERVIEW_FLAG,
      enabled:
        userInfo.scopes.includes(ApiScope.education) && !userInfo.profile.actor,
      requiredScopes: [ApiScope.education],
      notAvailableForActors: true,
      navHide: !!userInfo.profile.actor,
      element: <EducationOverview />,
    },
    {
      name: m.educationContactEdit,
      path: EducationPaths.EducationOverviewContactEdit,
      key: OVERVIEW_FLAG,
      enabled:
        userInfo.scopes.includes(ApiScope.education) && !userInfo.profile.actor,
      requiredScopes: [ApiScope.education],
      notAvailableForActors: true,
      element: <EducationOverviewContactEdit />,
    },

    // Grunnskóli - Primary school
    {
      name: 'Grunnskóli',
      path: EducationPaths.EducationPrimarySchool,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolGateLoader({ userInfo, ...rest }),
      element: <PrimarySchool />,
    },
    {
      name: 'Námsmat',
      path: EducationPaths.EducationAssessment,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: educationAssessmentGateLoader({ userInfo, ...rest }),
      element: <EducationCareer />,
    },

    // Primary school (guardian-facing)
    {
      name: 'Nemendur',
      path: EducationPaths.PrimarySchoolList,
      key: PRIMARY_SCHOOL_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <PrimarySchool />,
    },
    {
      name: 'Nemandi',
      path: EducationPaths.PrimarySchoolStudent,
      key: PRIMARY_SCHOOL_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <Navigate to="yfirlit" replace />,
    },
    {
      name: 'Yfirlit',
      path: EducationPaths.PrimarySchoolOverview,
      key: PRIMARY_SCHOOL_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolStudentLoader({ userInfo, ...rest }),
      element: (
        <PrimarySchoolStudentWrapper>
          <PrimarySchoolOverview />
        </PrimarySchoolStudentWrapper>
      ),
    },
    {
      name: 'Bæta við aðstandanda',
      path: EducationPaths.PrimarySchoolContactAdd,
      key: KEY_INFO_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolStudentLoader({ userInfo, ...rest }),
      element: (
        <PrimarySchoolStudentWrapper
          hideTabs
          title={kim.contactAddTitle}
          intro={kim.contactAddIntro}
        >
          <PrimarySchoolContactAdd />
        </PrimarySchoolStudentWrapper>
      ),
    },
    {
      name: 'Breyta tengslum',
      path: EducationPaths.PrimarySchoolContactEdit,
      key: KEY_INFO_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolStudentLoader({ userInfo, ...rest }),
      element: (
        <PrimarySchoolStudentWrapper
          hideTabs
          title={kim.contactEditTitle}
          intro={kim.contactEditIntro}
        >
          <PrimarySchoolContactEdit />
        </PrimarySchoolStudentWrapper>
      ),
    },
    {
      name: 'Breyta tungumálaumhverfi',
      path: EducationPaths.PrimarySchoolLanguageEdit,
      key: KEY_INFO_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolStudentLoader({ userInfo, ...rest }),
      element: (
        <PrimarySchoolStudentWrapper
          hideTabs
          title={kim.languageEditTitle}
          intro={kim.languageEditIntro}
        >
          <PrimarySchoolLanguageEdit />
        </PrimarySchoolStudentWrapper>
      ),
    },
    {
      name: 'Breyta heilsufarsupplýsingum',
      path: EducationPaths.PrimarySchoolHealthEdit,
      key: KEY_INFO_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolStudentLoader({ userInfo, ...rest }),
      element: (
        <PrimarySchoolStudentWrapper
          hideTabs
          title={kim.healthEditTitle}
          intro={kim.healthEditIntro}
        >
          <PrimarySchoolHealthEdit />
        </PrimarySchoolStudentWrapper>
      ),
    },
    {
      name: 'Námsmat',
      path: EducationPaths.PrimarySchoolAssessment,
      key: PRIMARY_SCHOOL_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      loader: primarySchoolStudentLoader({ userInfo, ...rest }),
      element: (
        <PrimarySchoolStudentWrapper>
          <PrimarySchoolAssessment />
        </PrimarySchoolStudentWrapper>
      ),
    },

    // Framhaldsskóli - Secondary education
    {
      name: 'Framhaldsskóli',
      path: EducationPaths.EducationFramhskoli,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: (
        <Navigate to={EducationPaths.EducationFramhskoliCareer} replace />
      ),
    },
    {
      name: 'Framhaldsskóli - Námsferill',
      path: EducationPaths.EducationFramhskoliCareer,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <SecondarySchoolCareer />,
    },
    {
      name: 'Útskriftaryfirlit',
      path: EducationPaths.EducationFramhskoliGraduationOverview,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <SecondarySchoolGraduationOverview />,
    },
    {
      name: 'Útskriftarferill',
      path: EducationPaths.EducationFramhskoliGraduationSingle,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <SecondarySchoolGraduationSingle />,
    },
    {
      name: 'Útskriftarferill nánar',
      path: EducationPaths.EducationFramhskoliGraduationDetail,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: <SecondarySchoolGraduationDetail />,
    },

    // Haskoli - University
    {
      name: 'Háskóli',
      path: EducationPaths.EducationHaskoli,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: (
        <Navigate to={EducationPaths.EducationHaskoliGraduation} replace />
      ),
    },
    {
      name: 'Brautskráning',
      path: EducationPaths.EducationHaskoliGraduation,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: (
        <UniversityGraduation
          studyType={UniversityCareersStudyType.UNIVERSITY_STUDIES}
        />
      ),
    },
    {
      name: 'Brautskráning - nánar ',
      path: EducationPaths.EducationHaskoliGraduationDetail,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: (
        <UniversityGraduationDetail
          studyType={UniversityCareersStudyType.UNIVERSITY_STUDIES}
        />
      ),
    },

    // Haskoli - Örnám (micro-credentials)
    {
      name: 'Örnám',
      path: EducationPaths.EducationHaskoliMicroCredentials,
      key: MICRO_CREDENTIALS_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: (
        <UniversityGraduation
          studyType={UniversityCareersStudyType.MICRO_CREDENTIALS}
        />
      ),
    },
    {
      name: 'Örnám - nánar',
      path: EducationPaths.EducationHaskoliMicroCredentialsDetail,
      key: MICRO_CREDENTIALS_FLAG,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      element: (
        <UniversityGraduationDetail
          studyType={UniversityCareersStudyType.MICRO_CREDENTIALS}
        />
      ),
    },

    // Driving lessons
    {
      name: 'Ökunám',
      path: EducationPaths.EducationDrivingLessons,
      enabled: userInfo.scopes.includes(ApiScope.education),
      requiredScopes: [ApiScope.education],
      dynamic: true,
      element: <DrivingLessonsBook />,
    },
  ],
}
