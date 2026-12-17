import { parsePhoneNumberFromString } from 'libphonenumber-js'
import * as kennitala from 'kennitala'
import { getValueViaPath } from '@island.is/application/core'
import {
  ApplicantChildCustodyInformation,
  Application,
  ApplicationContext,
  ExternalData,
  FormValue,
} from '@island.is/application/types'

import {
  FamilyStatus,
  MartialStatusType,
  martialStatusTypeFromMartialCode,
  Municipality,
} from '@island.is/financial-aid/shared/lib'

import {
  ApproveOptions,
  CurrentApplication,
  FAApplication,
  FinancialAidRouting,
  OverrideAnswerSchema,
  UploadFileType,
} from './types'
import { UploadFileDeprecated } from '@island.is/island-ui/core'
import { ApplicationStates } from './constants'
import sortBy from 'lodash/sortBy'
import { EMAIL_REGEX } from '@island.is/application/core'

export const getFinancialAidRouting = (
  externalData: ExternalData,
): FinancialAidRouting => {
  const routing = getValueViaPath<FinancialAidRouting>(
    externalData,
    'municipality.data',
  )
  return routing?.backend === 'veita'
    ? { backend: 'veita', veitaTenant: routing.veitaTenant }
    : { backend: 'municipalities' }
}

export const isVeitaRoute = (context: ApplicationContext) =>
  getFinancialAidRouting(context.application.externalData).backend === 'veita'

export const isNotVeitaRoute = (context: ApplicationContext) =>
  !isVeitaRoute(context)

// Financial aid is granted per calendar month, so an application that has not
// been submitted by the end of the month it was created in should be started
// again with fresh data. Iceland uses UTC all year, so UTC midnight is local
// midnight. Based on `created`, so re-entering a state never moves the date.
export const startOfMonthAfterCreation = (
  application: Pick<Application, 'created'>,
): Date => {
  const created = new Date(application.created)
  return new Date(
    Date.UTC(created.getUTCFullYear(), created.getUTCMonth() + 1, 1),
  )
}

// Starts a new additional documents round: tags Veita's request with an id we
// generate and clears the applicant's files and comment from earlier rounds.
// Runs as a transition action, not an entry action, so it runs once per
// request. Veita's own keys are already merged into `answers` at this point.
export const startAdditionalDocumentsRound = (
  answers: FormValue,
  requestId: string,
): FormValue => ({
  ...answers,
  additionalDocumentsRequest: {
    ...((answers.additionalDocumentsRequest as FormValue | undefined) ?? {}),
    requestId,
  },
  additionalDocuments: { files: [], comment: '' },
})

// A message from Veita ({ is, en }) in the viewer's language, falling back to
// Icelandic. Blank lines separate paragraphs, so single line breaks are kept
// as paragraphs too.
const getVeitaMessage = (
  answers: FormValue,
  path: string,
  locale: string,
): string => {
  const message = getValueViaPath<{ is?: string; en?: string }>(answers, path)
  const text = ((locale === 'en' && message?.en?.trim()) || message?.is || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  return text.join('\n\n')
}

export const getAdditionalDocumentsMessage = (
  answers: FormValue,
  locale: string,
): string =>
  getVeitaMessage(answers, 'additionalDocumentsRequest.message', locale)

export const getRejectionMessage = (
  answers: FormValue,
  locale: string,
): string => getVeitaMessage(answers, 'rejection.message', locale)

// The month the aid was applied for. Drafts are pruned at the start of the
// next month (UTC), so it is the month the application was created in.
export const getAppliedMonthIndex = (
  application: Pick<Application, 'created'>,
): number => new Date(application.created).getUTCMonth()

export const isValidEmail = (value: string) => EMAIL_REGEX.test(value)
export const isValidPhone = (value: string) => {
  const phone = parsePhoneNumberFromString(value, 'IS')
  return Boolean(phone && phone.isValid())
}
export const isValidNationalId = (value: string) => kennitala.isValid(value)

export const hasSpouseCheck = (context: ApplicationContext) => {
  const { externalData, answers } =
    context.application as unknown as FAApplication
  return hasSpouse(answers, externalData)
}

export const hasSpouse = (
  answers: FAApplication['answers'],
  externalData: FAApplication['externalData'],
) => {
  const nationalRegistrySpouse = externalData.nationalRegistrySpouse.data

  const unregisteredCohabitation =
    answers?.relationshipStatus?.unregisteredCohabitation

  return (
    Boolean(nationalRegistrySpouse) ||
    unregisteredCohabitation === ApproveOptions.Yes
  )
}

export const isMuncipalityNotRegistered = (context: ApplicationContext) => {
  const { externalData } = context.application

  const municipality = getValueViaPath(
    externalData,
    `municipality.data`,
  ) as Municipality | null
  return municipality == null || !municipality.active
}

export const encodeFilenames = (filename: string) =>
  filename && encodeURI(filename.normalize().replace(/ +/g, '_'))

export const findFamilyStatus = (
  answers: FAApplication['answers'],
  externalData: FAApplication['externalData'],
) => {
  switch (true) {
    case martialStatusTypeFromMartialCode(
      externalData.nationalRegistrySpouse.data?.maritalStatus,
    ) === MartialStatusType.MARRIED:
      return FamilyStatus.MARRIED
    case externalData.nationalRegistrySpouse.data != null:
      return FamilyStatus.COHABITATION
    case answers?.relationshipStatus?.unregisteredCohabitation ===
      ApproveOptions.Yes:
      return FamilyStatus.UNREGISTERED_COBAHITATION
    default:
      return FamilyStatus.NOT_COHABITATION
  }
}

export const hasActiveCurrentApplication = (context: ApplicationContext) => {
  const { externalData } = context.application
  const currentApplication = getValueViaPath(
    externalData,
    'currentApplication.data',
  ) as CurrentApplication

  return currentApplication?.currentApplicationId != null
}

export const hasFiles = (
  fileType: UploadFileType,
  answers: OverrideAnswerSchema,
) => {
  const files = answers[
    fileType as keyof OverrideAnswerSchema
  ] as UploadFileDeprecated[]
  return files && files.length > 0
}

export const waitingForSpouse = (state: string) => {
  return (
    state === ApplicationStates.SPOUSE ||
    state === ApplicationStates.PREREQUISITESSPOUSE
  )
}

// SUBMITTED is only persisted after createApplication has delivered the
// application to the municipality's backend.
export const isSubmittedToMunicipality = (state: string) =>
  state === ApplicationStates.SUBMITTED

export const sortChildrenUnderAgeByAge = (
  children: ApplicantChildCustodyInformation[],
): ApplicantChildCustodyInformation[] => {
  const childrenUnderAge = children.filter(
    (child) => kennitala.info(child.nationalId)?.age < 18,
  )
  return sortBy(childrenUnderAge, (child) => {
    return kennitala.info(child.nationalId)?.birthday
  })
}
