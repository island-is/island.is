import {
  buildAlertMessageField,
  buildDescriptionField,
  buildForm,
  buildMultiField,
  buildSubmitField,
  getValueViaPath,
} from '@island.is/application/core'
import {
  Application,
  ExternalData,
  Field,
  Form,
  FormText,
} from '@island.is/application/types'
import { createElement } from 'react'
import type { MessageDescriptor } from 'react-intl'
import { getMonth } from '@island.is/financial-aid/shared/lib'

import { Routes } from '../lib/constants'
import * as m from '../lib/messages'
import { getAppliedMonthIndex, getRejectionMessage } from '../lib/utils'
import { Logo } from '../components/Logo/Logo'

// Veita only: the approved and rejected states. Veita sends no texts with an
// approval. With a rejection it sends the counsellor's reason
// (answers.rejection); everything else is static apart from the
// municipality's links.

type MunicipalityLink = 'rulesHomepage' | 'homepage' | 'email'

const getMunicipalityLink = (
  externalData: ExternalData,
  key: MunicipalityLink,
): string | undefined =>
  getValueViaPath<string>(externalData, `municipality.data.${key}`) || undefined

// Same fallback as the old rejection screen: the rules page, else the homepage.
const getRulesPage = (externalData: ExternalData) =>
  getMunicipalityLink(externalData, 'rulesHomepage') ??
  getMunicipalityLink(externalData, 'homepage')

const withValues =
  (
    message: MessageDescriptor,
    getValues: (externalData: ExternalData) => Record<string, string>,
  ): FormText =>
  (application: Application) => ({
    ...message,
    values: getValues(application.externalData),
  })

// The old flow's "Frekari aðgerðir í boði" section.
const moreActionsFields = (id: string): Field[] => [
  buildDescriptionField({
    id: `${id}.moreActionsTitle`,
    title: m.moreActions.title,
    titleVariant: 'h3',
    marginTop: 3,
    condition: (_, externalData) =>
      Boolean(
        getMunicipalityLink(externalData, 'rulesHomepage') ||
          getMunicipalityLink(externalData, 'email'),
      ),
  }),
  buildDescriptionField({
    id: `${id}.moreActionsRules`,
    description: withValues(m.moreActions.rulesLink, (externalData) => ({
      rulesPage: getMunicipalityLink(externalData, 'rulesHomepage') ?? '',
    })),
    condition: (_, externalData) =>
      Boolean(getMunicipalityLink(externalData, 'rulesHomepage')),
  }),
  buildDescriptionField({
    id: `${id}.moreActionsEmail`,
    description: withValues(m.moreActions.emailLink, (externalData) => ({
      email: `mailto:${getMunicipalityLink(externalData, 'email') ?? ''}`,
    })),
    condition: (_, externalData) =>
      Boolean(getMunicipalityLink(externalData, 'email')),
  }),
]

// The old appeal text points to the municipality's email. Without one, use
// the same text minus that sentence.
export const getAppealDescription = (externalData: ExternalData) => {
  const email = getMunicipalityLink(externalData, 'email')
  return email
    ? { ...m.rejectionMessage.appealDescription, values: { email } }
    : m.decision.rejected.appealDescriptionWithoutEmail
}

// An empty submit field hides all buttons in the footer.
const noButtons = () => buildSubmitField({ id: '', actions: [] })

const buildDecisionForm = (
  title: FormText,
  id: string,
  children: Field[],
): Form =>
  buildForm({
    id: 'FinancialAidApplication',
    title: m.status.sectionTitle,
    logo: (application: Application) => {
      const logo = createElement(Logo, { application })
      return () => logo
    },
    children: [
      buildMultiField({
        id,
        title,
        children: [...children, noButtons()],
      }),
    ],
  })

export const ApplicantApproved: Form = buildDecisionForm(
  m.status.pageTitle,
  Routes.RVKAPPROVED,
  [
    buildAlertMessageField({
      id: `${Routes.RVKAPPROVED}.alert`,
      title: m.header.approved,
      message: (application, locale) => {
        const email = getMunicipalityLink(application.externalData, 'email')
        const month = getMonth(getAppliedMonthIndex(application), locale)
        return email
          ? { ...m.decision.approved.message, values: { month, email } }
          : {
              ...m.decision.approved.messageWithoutEmail,
              values: { month },
            }
      },
      alertType: 'success',
    }),
    ...moreActionsFields(Routes.RVKAPPROVED),
  ],
)

export const ApplicantRejected: Form = buildDecisionForm(
  m.status.pageTitle,
  Routes.RVKREJECTED,
  [
    buildAlertMessageField({
      id: `${Routes.RVKREJECTED}.alert`,
      title: m.header.rejected,
      message: (application, locale) => ({
        ...m.decision.rejected.message,
        values: { month: getMonth(getAppliedMonthIndex(application), locale) },
      }),
      alertType: 'warning',
    }),
    // The counsellor's reason, in the viewer's language. Hidden if Veita sent
    // none.
    buildDescriptionField({
      id: `${Routes.RVKREJECTED}.reason`,
      description: (application, locale) =>
        getRejectionMessage(application.answers, locale),
      marginTop: 3,
      condition: (answers) => getRejectionMessage(answers, 'is').length > 0,
    }),
    buildDescriptionField({
      id: `${Routes.RVKREJECTED}.rules`,
      description: m.decision.rejected.rulesInfo,
      marginTop: 3,
      condition: (_, externalData) => Boolean(getRulesPage(externalData)),
    }),
    buildDescriptionField({
      id: `${Routes.RVKREJECTED}.rulesLink`,
      description: withValues(
        m.decision.rejected.rulesLink,
        (externalData) => ({
          rulesPage: getRulesPage(externalData) ?? '',
        }),
      ),
      condition: (_, externalData) => Boolean(getRulesPage(externalData)),
    }),
    buildDescriptionField({
      id: `${Routes.RVKREJECTED}.appeal`,
      title: m.rejectionMessage.appealTitle,
      titleVariant: 'h3',
      marginTop: 3,
      description: (application: Application) =>
        getAppealDescription(application.externalData),
    }),
    ...moreActionsFields(Routes.RVKREJECTED),
  ],
)

export const SpouseApproved: Form = buildDecisionForm(
  m.status.spousePageTitle,
  Routes.RVKSPOUSEAPPROVED,
  [
    buildAlertMessageField({
      id: `${Routes.RVKSPOUSEAPPROVED}.alert`,
      title: m.header.approved,
      message: m.decision.approved.spouseMessage,
      alertType: 'success',
    }),
  ],
)

export const SpouseRejected: Form = buildDecisionForm(
  m.status.spousePageTitle,
  Routes.RVKSPOUSEREJECTED,
  [
    buildAlertMessageField({
      id: `${Routes.RVKSPOUSEREJECTED}.alert`,
      title: m.header.rejected,
      message: m.decision.rejected.spouseMessage,
      alertType: 'warning',
    }),
  ],
)
