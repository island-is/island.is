import { User } from '@island.is/auth-nest-tools'
import { CatalogItem } from '@island.is/clients/charge-fjs-v2'
import { PaymentService } from './payment.service'

const OWNER = 'form owner'
const SUCCESSOR = 'successor of the form owner'

const chargeItem = (
  performingOrgID: string,
  priceAmount = 100,
  chargeItemCode = 'A',
): CatalogItem => ({
  performingOrgID,
  chargeType: 'AY1',
  chargeItemCode,
  chargeItemName: chargeItemCode,
  priceAmount,
  quantity: 2,
})

type Row = Record<string, unknown> & { definition?: Record<string, unknown> }

const setup = (existingPayment?: Row) => {
  let row = existingPayment
  const toModel = () =>
    row && {
      ...row,
      dataValues: row,
      reload: jest.fn(),
      update: async (values: Row) => {
        row = { ...row, ...values }
      },
    }
  const createPaymentUrl = jest.fn().mockResolvedValue({
    id: 'flow',
    urls: { is: 'https://is', en: 'https://en' },
  })
  const service = new PaymentService(
    {
      findOne: async () => toModel(),
      create: async (values: Row) => {
        row = { id: 'payment', ...values }
        return toModel()
      },
      update: async (values: Row) => {
        row = { ...row, ...values }
      },
    } as never,
    {
      paymentApiCallbackUrl: 'http://localhost',
      clientLocationOrigin: 'http://localhost',
    } as never,
    { audit: jest.fn() } as never,
    { getSlugFromId: async () => 'slug' } as never,
    { info: jest.fn(), error: jest.fn() } as never,
    { paymentFlowControllerCreatePaymentUrl: createPaymentUrl } as never,
  )

  return {
    createPaymentUrl,
    getRow: () => row,
    createCharge: (chargeItems: CatalogItem[]) =>
      service.createCharge(
        { nationalId: 'user' } as User,
        OWNER,
        chargeItems,
        'application',
        undefined,
      ),
  }
}

const chargedOrganization = (createPaymentUrl: jest.Mock) =>
  createPaymentUrl.mock.calls[0][0].createPaymentFlowInput.organisationId

describe('PaymentService createCharge', () => {
  it.each([OWNER, SUCCESSOR])(
    'creates the payment on the organization of the charge items: %s',
    async (organization) => {
      const { createCharge, createPaymentUrl, getRow } = setup()

      await createCharge([
        chargeItem(organization),
        chargeItem(organization, 50, 'B'),
      ])

      expect(chargedOrganization(createPaymentUrl)).toBe(organization)
      expect(getRow()).toMatchObject({
        amount: 300,
        definition: {
          performingOrganizationID: organization,
          paymentUrl: 'https://is',
        },
      })
    },
  )

  it('refuses charge items from more than one organization', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()

    await expect(
      createCharge([chargeItem(OWNER), chargeItem(SUCCESSOR)]),
    ).rejects.toThrow('same organization')
    expect(createPaymentUrl).not.toHaveBeenCalled()
    expect(getRow()).toBeUndefined()
  })

  it('stores what is charged when an earlier attempt did not get a url', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()
    createPaymentUrl.mockRejectedValueOnce(new Error('failed'))

    await expect(createCharge([chargeItem(OWNER, 100)])).rejects.toThrow(
      'failed',
    )
    await createCharge([chargeItem(SUCCESSOR, 150)])

    expect(getRow()).toMatchObject({
      id: 'payment',
      amount: 300,
      requestId: 'flow',
      definition: {
        performingOrganizationID: SUCCESSOR,
        charges: [{ chargeItemCode: 'A', amount: 150, quantity: 2 }],
        paymentUrl: 'https://is',
      },
    })
  })

  it('reuses an existing payment url without changing the payment', async () => {
    const payment = {
      id: 'payment',
      amount: 100,
      definition: {
        performingOrganizationID: OWNER,
        paymentUrl: 'https://existing',
      },
    }
    const { createCharge, createPaymentUrl, getRow } = setup(payment)

    await expect(createCharge([chargeItem(SUCCESSOR, 150)])).resolves.toEqual({
      id: 'payment',
      paymentUrl: 'https://existing',
    })
    expect(createPaymentUrl).not.toHaveBeenCalled()
    expect(getRow()).toEqual(payment)
  })
})
