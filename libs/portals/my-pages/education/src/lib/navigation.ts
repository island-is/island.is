import { PortalNavigationItem } from '@island.is/portals/core'
import { m, searchTagsMessages as s } from '@island.is/portals/my-pages/core'
import { EducationPaths } from './paths'
import {
  primarySchoolMessages as psm,
  primarySchoolKeyInfoMessages as kim,
  educationOverviewMessages as om,
} from './messages'

export const educationNavigation: PortalNavigationItem = {
  name: m.education,
  description: m.educationDescription,
  searchTags: [s.educationDegree, s.educationTest],
  path: EducationPaths.EducationRoot,
  icon: {
    icon: 'school',
  },
  children: [
    {
      name: m.myEducation,
      searchHide: true,
      path: EducationPaths.EducationOverview,
      children: [
        {
          name: om.contactEditTitle,
          navHide: true,
          searchHide: true,
          path: EducationPaths.EducationOverviewContactEdit,
        },
      ],
    },
    {
      name: m.educationGrunnskoli,
      description: m.educationPrimarySchoolIntro,
      searchTags: [m.educationAssessment],
      path: EducationPaths.EducationPrimarySchool,
      // No subnav in sidebar for grunnskóli
      children: [
        {
          // Old assessment screen — hidden from nav/search, accessible for breadcrumbs
          name: m.educationAssessment,
          navHide: true,
          searchHide: true,
          path: EducationPaths.EducationAssessment,
        },
        {
          // Student list — same content as grunnskoli root via wrapper, hide from both
          name: m.educationGrunnskoli,
          navHide: true,
          breadcrumbHide: true,
          searchHide: true,
          path: EducationPaths.PrimarySchoolList,
          children: [
            {
              // Student hub — "Nemandi" in breadcrumb
              name: psm.studentLabel,
              navHide: true,
              searchHide: true,
              path: EducationPaths.PrimarySchoolStudent,
              children: [
                {
                  name: m.overview,
                  navHide: true,
                  searchHide: true,
                  path: EducationPaths.PrimarySchoolOverview,
                  children: [
                    {
                      // Edit screens — breadcrumb only
                      name: kim.contactAddTitle,
                      navHide: true,
                      searchHide: true,
                      path: EducationPaths.PrimarySchoolContactAdd,
                    },
                    {
                      name: kim.contactEditTitle,
                      navHide: true,
                      searchHide: true,
                      path: EducationPaths.PrimarySchoolContactEdit,
                    },
                    {
                      name: kim.languageEditTitle,
                      navHide: true,
                      searchHide: true,
                      path: EducationPaths.PrimarySchoolLanguageEdit,
                    },
                    {
                      name: kim.healthEditTitle,
                      navHide: true,
                      searchHide: true,
                      path: EducationPaths.PrimarySchoolHealthEdit,
                    },
                  ],
                },
                {
                  name: psm.assessmentTitle,
                  navHide: true,
                  searchHide: true,
                  path: EducationPaths.PrimarySchoolAssessment,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: m.educationFramhskoli,
      description: m.educationSecondarySchoolIntro,
      searchTags: [
        m.educationFramhskoliCareer,
        m.educationFramhskoliGraduation,
      ],
      breadcrumbHide: false,
      path: EducationPaths.EducationFramhskoli,
      children: [
        {
          name: m.educationFramhskoliCareer,
          breadcrumbHide: false,
          searchHide: true,
          path: EducationPaths.EducationFramhskoliCareer,
        },
        {
          name: m.educationFramhskoliGraduation,
          searchHide: true,
          breadcrumbHide: false,
          path: EducationPaths.EducationFramhskoliGraduationOverview,
          children: [
            {
              name: m.educationFramhskoliGraduation,
              breadcrumbHide: true,
              navHide: true,
              path: EducationPaths.EducationFramhskoliGraduationSingle,
            },
            {
              name: m.educationFramhskoliGraduation,
              breadcrumbHide: true,
              navHide: true,
              path: EducationPaths.EducationFramhskoliGraduationDetail,
            },
          ],
        },
      ],
    },
    {
      name: m.educationHaskoli,
      description: m.educationUniversityIntro,
      searchTags: [m.educationGraduation],
      path: EducationPaths.EducationHaskoli,
      breadcrumbHide: false,
      navHide: false,
      children: [
        {
          name: m.educationGraduation,
          searchHide: true,
          path: EducationPaths.EducationHaskoliGraduation,
          children: [
            {
              name: m.overview,
              navHide: true,
              path: EducationPaths.EducationHaskoliGraduationDetail,
            },
          ],
        },
        {
          name: m.educationMicroCredentials,
          searchHide: true,
          path: EducationPaths.EducationHaskoliMicroCredentials,
          children: [
            {
              name: m.overview,
              navHide: true,
              path: EducationPaths.EducationHaskoliMicroCredentialsDetail,
            },
          ],
        },
      ],
    },
    {
      name: m.vehiclesDrivingLessons,
      path: EducationPaths.EducationDrivingLessons,
      navHide: false,
    },
  ],
}
