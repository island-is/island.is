import { ApplicationTemplateHelper } from '@island.is/application/core'
import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
  DefaultEvents,
  InstitutionNationalIds,
} from '@island.is/application/types'
import { Roles, States } from '../utils/constants'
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

  describe('submitted state', () => {
    it.each([
      [DefaultEvents.APPROVE, States.APPROVED],
      [DefaultEvents.REJECT, States.MEDICAL_CERTIFICATE_REQUIRED],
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

    it('only lets the organization approve or reject', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.SUBMITTED),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.getPermittedEventsForRole(Roles.ORGANIZATION)).toEqual([
        DefaultEvents.APPROVE,
        DefaultEvents.REJECT,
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

      const [, , application] = helper.changeState(DefaultEvents.REJECT)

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

    it('returns to the submitted state when the applicant sends the new certificate', () => {
      expect(createHelper().changeState(DefaultEvents.APPROVE)).toEqual([
        true,
        States.SUBMITTED,
        expect.anything(),
      ])
    })

    it('only lets the applicant send the new certificate', () => {
      const helper = createHelper()

      expect(helper.getPermittedEventsForRole(Roles.APPLICANT)).toEqual([
        DefaultEvents.APPROVE,
      ])
      expect(helper.getRoleInState(Roles.ORGANIZATION)).toBeUndefined()
      expect(() => helper.changeState(DefaultEvents.REJECT)).toThrow()
    })

    it('only lets the applicant write the new certificate', () => {
      expect(
        createHelper().getWritableAnswersAndExternalData(Roles.APPLICANT),
      ).toEqual({ answers: ['newMedicalCertificate'] })
    })
  })

  describe('approved state', () => {
    it('rejects a repeated APPROVE or REJECT', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.APPROVED),
        MachineLicenseRenewalTemplate,
      )

      expect(() => helper.changeState(DefaultEvents.APPROVE)).toThrow()
      expect(() => helper.changeState(DefaultEvents.REJECT)).toThrow()
    })

    it('gives the organization no role', () => {
      const helper = new ApplicationTemplateHelper(
        createApplication(States.APPROVED),
        MachineLicenseRenewalTemplate,
      )

      expect(helper.getRoleInState(Roles.ORGANIZATION)).toBeUndefined()
    })
  })
})
