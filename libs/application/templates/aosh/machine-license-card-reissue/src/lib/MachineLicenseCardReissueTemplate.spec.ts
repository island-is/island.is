import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
  DefaultEvents,
} from '@island.is/application/types'
import { ApiActions, States } from '../utils/constants'
import MachineLicenseCardReissueTemplate from './MachineLicenseCardReissueTemplate'

const createApplication = (state: States): Application =>
  ({
    id: '123',
    assignees: [],
    applicantActors: [],
    state,
    applicant: '0101302399',
    typeId: ApplicationTypes.MACHINE_LICENSE_CARD_REISSUE,
    modified: new Date(),
    created: new Date(),
    answers: {},
    externalData: {},
    status: ApplicationStatus.IN_PROGRESS,
  } as unknown as Application)

describe('MachineLicenseCardReissueTemplate', () => {
  describe('draft state', () => {
    it('checks with AOSH again that a card can be ordered before the order is sent', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.DRAFT),
        MachineLicenseCardReissueTemplate,
      )

      expect(helper.getOnExitStateAPIAction(States.DRAFT)).toMatchObject({
        action: ApiActions.getLicenses,
        externalDataId: 'licenses',
        triggerEvent: DefaultEvents.SUBMIT,
        shouldPersistToExternalData: false,
      })
    })
  })

  describe('completed state', () => {
    it('sends the card order to AOSH on entry', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.COMPLETED),
        MachineLicenseCardReissueTemplate,
      )

      expect(helper.getOnEntryStateAPIAction(States.COMPLETED)).toMatchObject({
        action: ApiActions.submitApplication,
      })
    })
  })
})
