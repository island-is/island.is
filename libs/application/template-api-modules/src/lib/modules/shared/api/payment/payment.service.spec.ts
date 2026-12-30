import type {
  Application,
  CreateChargeParameters,
} from '@island.is/application/types'
import type { User } from '@island.is/auth-nest-tools'
import { TemplateApiModuleActionProps } from '../../../../types'
import { PaymentService } from './payment.service'

// The generated clients behind these modules are not needed to test how the
// organisation is resolved
jest.mock('@island.is/application/api/payment', () => ({
  PaymentService: class {},
}))
jest.mock('@island.is/clients/payments', () => ({ PaymentsApi: class {} }))

const application = { id: 'application-id', answers: {} } as Application
const auth = { nationalId: '0000000000' } as User

describe('PaymentService.createCharge', () => {
  const setup = () => {
    const paymentModelService = {
      createCharge: jest
        .fn()
        .mockResolvedValue({ id: 'payment-id', paymentUrl: 'https://payment' }),
    }
    const service = new PaymentService(
      undefined as never,
      undefined as never,
      paymentModelService as never,
      undefined as never,
    )

    const createCharge = (params: Partial<CreateChargeParameters>) =>
      service.createCharge({
        application,
        auth,
        currentUserLocale: 'is',
        params: { chargeItems: [{ code: 'CODE' }], ...params },
      } as unknown as TemplateApiModuleActionProps<CreateChargeParameters>)

    return { createCharge, paymentModelService }
  }

  it('creates the charge under the organisation id it is given', async () => {
    const { createCharge, paymentModelService } = setup()

    await createCharge({ organizationId: '1111111111' })

    expect(paymentModelService.createCharge).toHaveBeenCalledWith(
      auth,
      '1111111111',
      [{ code: 'CODE' }],
      'application-id',
      [],
      'is',
      undefined,
    )
  })

  it('creates the charge under the organisation id a function resolves from the application', async () => {
    const { createCharge, paymentModelService } = setup()
    const getOrganizationId = jest.fn().mockReturnValue('2222222222')

    await createCharge({ organizationId: getOrganizationId })

    expect(getOrganizationId).toHaveBeenCalledWith(application)
    expect(paymentModelService.createCharge).toHaveBeenCalledWith(
      auth,
      '2222222222',
      [{ code: 'CODE' }],
      'application-id',
      [],
      'is',
      undefined,
    )
  })

  it('throws when no organisation id is given', async () => {
    const { createCharge, paymentModelService } = setup()

    await expect(createCharge({})).rejects.toThrow(
      'Missing performing organization ID',
    )
    expect(paymentModelService.createCharge).not.toHaveBeenCalled()
  })
})
