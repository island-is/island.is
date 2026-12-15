import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
  DefaultEvents,
  InstitutionNationalIds,
} from '@island.is/application/types'
import {
  ApiActions,
  MachineLicenseRenewalEvents,
  Roles,
  States,
} from '../utils/constants'
import MachineLicenseRenewalTemplate from './MachineLicenseRenewalTemplate'

const APPLICANT = '0101302399'

const newMedicalCertificate = [{ name: 'nytt-vottord.pdf', key: 'new-key' }]

const createApplication = (
  state: States,
  answers: Application['answers'] = {},
): Application =>
  ({
    id: '123',
    assignees: [],
    applicantActors: [],
    state,
    applicant: APPLICANT,
    typeId: ApplicationTypes.MACHINE_LICENSE_RENEWAL,
    modified: new Date(),
    created: new Date(),
    answers,
    externalData: {},
    status: ApplicationStatus.IN_PROGRESS,
  } as unknown as Application)

describe('MachineLicenseRenewalTemplate', () => {
  describe('mapUserToRole', () => {
    const application = createApplication(States.SUBMITTED)

    it('maps the applicant to the applicant role', () => {
      expect(
        MachineLicenseRenewalTemplate.mapUserToRole(APPLICANT, application),
      ).toBe(Roles.APPLICANT)
    })

    it('maps AOSH to the organization role', () => {
      expect(
        MachineLicenseRenewalTemplate.mapUserToRole(
          InstitutionNationalIds.VINNUEFTIRLITID,
          application,
        ),
      ).toBe(Roles.ORGANIZATION)
    })

    it('maps anyone else to no role', () => {
      expect(
        MachineLicenseRenewalTemplate.mapUserToRole('0101307789', application),
      ).toBeUndefined()
    })
  })

  describe('draft state', () => {
    it('checks the rights with AOSH again before the applicant is charged', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.DRAFT),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.getOnExitStateAPIAction(States.DRAFT)).toMatchObject({
        action: ApiActions.getWorkMachineLicense,
        externalDataId: 'workMachineLicense',
        triggerEvent: DefaultEvents.SUBMIT,
        shouldPersistToExternalData: false,
      })
    })
  })

  describe('submitted state', () => {
    it.each([
      [DefaultEvents.APPROVE, States.APPROVED],
      [DefaultEvents.REJECT, States.REJECTED],
      [
        MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE,
        States.MEDICAL_CERTIFICATE_REQUIRED,
      ],
    ] as const)('moves to the next state on %s', (event, target) => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.SUBMITTED),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.changeState(event)).toEqual([
        true,
        target,
        expect.anything(),
      ])
    })

    it('only lets the organization approve, reject or request a new medical certificate', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.SUBMITTED),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.getPermittedEventsForRole(Roles.ORGANIZATION)).toEqual([
        DefaultEvents.APPROVE,
        DefaultEvents.REJECT,
        MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE,
      ])
      expect(helper.getPermittedEventsForRole(Roles.APPLICANT)).toEqual([])
    })

    it('clears a new medical certificate from an earlier request', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.SUBMITTED, {
          medicalCertificate: [{ name: 'vottord.pdf', key: 'key' }],
          newMedicalCertificate,
        }),
        MachineLicenseRenewalTemplate,
      )

      const [, , application] = helper.changeState(
        MachineLicenseRenewalEvents.REQUEST_MEDICAL_CERTIFICATE,
      )

      expect(application.answers).toEqual({
        medicalCertificate: [{ name: 'vottord.pdf', key: 'key' }],
      })
    })

    it('sends the application to AOSH only when entered after payment', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.SUBMITTED),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.getOnEntryStateAPIAction(States.SUBMITTED)).toMatchObject({
        triggerEvent: DefaultEvents.SUBMIT,
      })
    })
  })

  describe('medical certificate required state', () => {
    const createHelper = () =>
      new ApplicationTemplateHelper(
        createApplication(States.MEDICAL_CERTIFICATE_REQUIRED),
        MachineLicenseRenewalTemplate,
      )

    it.each([
      [DefaultEvents.APPROVE, States.SUBMITTED],
      [DefaultEvents.REJECT, States.REJECTED],
    ] as const)('moves to the next state on %s', (event, target) => {
      expect(createHelper().changeState(event)).toEqual([
        true,
        target,
        expect.anything(),
      ])
    })

    it('lets only the applicant send the certificate and only the organization reject', () => {
      const helper = createHelper()

      expect(helper.getPermittedEventsForRole(Roles.APPLICANT)).toEqual([
        DefaultEvents.APPROVE,
      ])
      expect(helper.getPermittedEventsForRole(Roles.ORGANIZATION)).toEqual([
        DefaultEvents.REJECT,
      ])
    })

    it('sends the new certificate only when the applicant submits it, not when the organization rejects', () => {
      expect(
        createHelper().getOnExitStateAPIAction(
          States.MEDICAL_CERTIFICATE_REQUIRED,
        ),
      ).toMatchObject({ triggerEvent: DefaultEvents.APPROVE })
    })

    it('only lets the applicant write the new certificate', () => {
      expect(
        createHelper().getWritableAnswersAndExternalData(Roles.APPLICANT),
      ).toEqual({ answers: ['newMedicalCertificate'] })
    })
  })

  describe.each([States.APPROVED, States.REJECTED])('%s state', (state) => {
    it('rejects a repeated APPROVE or REJECT', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(state),
        MachineLicenseRenewalTemplate,
      )

      expect(() => helper.changeState(DefaultEvents.APPROVE)).toThrow()
      expect(() => helper.changeState(DefaultEvents.REJECT)).toThrow()
    })

    it('gives the organization no role', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(state),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.getRoleInState(Roles.ORGANIZATION)).toBeUndefined()
    })
  })
})
