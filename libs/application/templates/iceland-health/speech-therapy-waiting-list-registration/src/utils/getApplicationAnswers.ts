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

  const speechTherapistConfirmation =
    getValueViaPath<string[]>(
      answers,
      'otherInformation.speechTherapistConfirmation',
    ) ?? []

  const remoteTherapy =
    getValueViaPath<string[]>(answers, 'otherInformation.remoteTherapy') ?? []

  return {
    childNationalId,
    waitingListConsent,
    waitingListDeclineReason,
    languages,
    locations,
    chosenSpeechPathologist,
    speechTherapistConfirmation,
    remoteTherapy,
  }
}
