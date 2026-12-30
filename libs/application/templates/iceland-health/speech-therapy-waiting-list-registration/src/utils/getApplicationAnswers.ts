import { getValueViaPath, YesOrNo } from '@island.is/application/core'
import { FormValue } from '@island.is/application/types'

export const getApplicationAnswers = (answers: FormValue) => {
  const childNationalId = getValueViaPath<string>(answers, 'childNationalId')

  const waitingListConsent = getValueViaPath<YesOrNo>(
    answers,
    'waitingList.consent',
  )

  const waitingListDeclineReason = getValueViaPath<string>(
    answers,
    'waitingList.declineReason',
  )

  const languages =
    getValueViaPath<Array<{ language: string }>>(
      answers,
      'otherInformation.languages',
    ) ?? []

  const locations =
    getValueViaPath<Array<{ location: string }>>(
      answers,
      'otherInformation.locations',
    ) ?? []

  const chosenSpeechPathologist = getValueViaPath<string>(
    answers,
    'otherInformation.chosenSpeechPathologist',
  )

  const speechPathologistConfirmation =
    getValueViaPath<string[]>(
      answers,
      'otherInformation.speechPathologistConfirmation',
    ) ?? []

  const remoteTherapy =
    getValueViaPath<string[]>(answers, 'otherInformation.remoteTherapy') ?? []

  const confirmCorrectInfo =
    getValueViaPath<string[]>(answers, 'confirmCorrectInfo') ?? []

  return {
    childNationalId,
    waitingListConsent,
    waitingListDeclineReason,
    languages,
    locations,
    chosenSpeechPathologist,
    speechPathologistConfirmation,
    remoteTherapy,
    confirmCorrectInfo,
  }
}
