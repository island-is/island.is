import { ApplicationWithAttachments } from '@island.is/application/types'
import { HomeApi } from '@island.is/clients/hms-rental-agreement'
import { TemplateApiModuleActionProps } from '../../../../types'
import { TemplateApiError } from '@island.is/nest/problem'
import { RentalAgreementService } from './rental-agreement.service'

describe('RentalAgreementService start date check', () => {
  const contractPost = jest.fn()
  const contractSendDraftPost = jest.fn()
  const homeApi = {
    withMiddleware: () => ({ contractPost, contractSendDraftPost }),
  } as unknown as HomeApi
  const service = new RentalAgreementService(homeApi)

  const actionProps = (
    answers: ApplicationWithAttachments['answers'],
    externalData: ApplicationWithAttachments['externalData'] = {},
  ) =>
    ({
      application: {
        id: 'application-id',
        applicant: '0101302989',
        answers,
        externalData,
      },
      auth: {},
      currentUserLocale: 'is',
    } as TemplateApiModuleActionProps)

  const submit = (
    answers: ApplicationWithAttachments['answers'],
    externalData?: ApplicationWithAttachments['externalData'],
  ) =>
    service.submitApplicationToHmsRentalService(
      actionProps(answers, externalData),
    )

  const sendDraft = (
    answers: ApplicationWithAttachments['answers'],
    externalData?: ApplicationWithAttachments['externalData'],
  ) => service.sendDraft(actionProps(answers, externalData))

  const applicantAnswers = {
    parties: {
      applicantsRole: 'tenant',
      applicant: {
        nationalId: '0101302989',
        name: 'Gervimadur Island',
        phoneNumber: '5812345',
        email: 'gervimadur@example.is',
        address: 'Hvassaleiti 1',
      },
    },
  }

  const consumerIndex = (
    ...months: string[]
  ): ApplicationWithAttachments['externalData'] =>
    ({
      consumerIndex: {
        data: months.map((month) => ({ month, value: '100' })),
        date: new Date(),
        status: 'success',
      },
    } as unknown as ApplicationWithAttachments['externalData'])

  beforeAll(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date('2026-10-06T13:00:00Z'))
  })

  afterAll(() => {
    jest.useRealTimers()
  })

  beforeEach(() => {
    contractPost.mockReset()
    contractSendDraftPost.mockReset()
  })

  it.each([
    [
      'nested answer',
      { rentalPeriod: { startDate: '2027-01-01' } },
      ['2026-12-01T00:00:00.000Z'],
    ],
    // A dotted key bypasses the data schema but is still read as the start date
    [
      'dotted answer key',
      { 'rentalPeriod.startDate': '2027-06-01' },
      ['2026-12-01T00:00:00.000Z'],
    ],
    [
      'start date the index has not reached',
      { rentalPeriod: { startDate: '2026-12-20' } },
      ['2026-11-01T00:00:00.000Z'],
    ],
    // parseISO can't read it, but new Date() in the HMS mapping would
    [
      'start date that is not an ISO date',
      { 'rentalPeriod.startDate': '12/20/2027' },
      ['2026-12-01T00:00:00.000Z'],
    ],
    // parseISO reads it as 12 January, new Date() as 1 December
    [
      'ordinal start date',
      { 'rentalPeriod.startDate': '2026-012' },
      ['2026-11-01T00:00:00.000Z'],
    ],
  ])(
    'rejects a start date past the latest published index month (%s) without calling HMS',
    async (_, answers, months) => {
      await expect(
        submit(answers, consumerIndex(...months)),
      ).rejects.toBeInstanceOf(TemplateApiError)
      expect(contractPost).not.toHaveBeenCalled()
    },
  )

  it('sends a start date inside the latest published index month to HMS', async () => {
    const contractResult = { id: 'contract-id' }
    contractPost.mockResolvedValue(contractResult)

    await expect(
      submit(
        { ...applicantAnswers, rentalPeriod: { startDate: '2026-12-20' } },
        consumerIndex('2026-11-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z'),
      ),
    ).resolves.toBe(contractResult)

    expect(contractPost).toHaveBeenCalledTimes(1)
    expect(contractPost).toHaveBeenCalledWith({
      leaseApplication: expect.objectContaining({
        applicationId: 'application-id',
        initiatorNationalId: '0101302989',
        tenants: [
          expect.objectContaining({
            nationalId: '0101302989',
            name: 'Gervimadur Island',
            phone: '5812345',
          }),
        ],
        lease: expect.objectContaining({
          startDate: new Date('2026-12-20'),
          isFixedTerm: false,
        }),
      }),
    })
  })

  it('rejects a draft whose start date the index has not reached without sending it to HMS', async () => {
    await expect(
      sendDraft(
        { ...applicantAnswers, rentalPeriod: { startDate: '2026-12-20' } },
        consumerIndex('2026-11-01T00:00:00.000Z'),
      ),
    ).rejects.toBeInstanceOf(TemplateApiError)
    expect(contractSendDraftPost).not.toHaveBeenCalled()
  })

  it('sends a draft whose start date the index has reached to HMS', async () => {
    const draftResult = { id: 'draft-id' }
    contractSendDraftPost.mockResolvedValue(draftResult)

    await expect(
      sendDraft(
        { ...applicantAnswers, rentalPeriod: { startDate: '2026-12-20' } },
        consumerIndex('2026-11-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z'),
      ),
    ).resolves.toBe(draftResult)
    expect(contractSendDraftPost).toHaveBeenCalledTimes(1)
  })
})
