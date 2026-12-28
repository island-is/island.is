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

type Row = Record<string, unknown>

/** One row, updated only if it still matches the where clause, like the database */
const createPaymentModel = (initialRow?: Row) => {
  let row = initialRow
  const toInstance = () => {
    const instance: Row = {
      ...row,
      dataValues: { ...row },
      reload: async () => Object.assign(instance, row, { dataValues: row }),
    }
    return instance
  }
  return {
    getRow: () => row,
    findOne: async () => row && toInstance(),
    create: async (values: Row) => {
      row = { id: 'payment', ...values }
      return toInstance()
    },
    update: async (values: Row, { where }: { where: Row }) => {
      const matches = Object.entries(where).every(
        ([key, value]) => row?.[key] === value,
      )
      if (matches) {
        row = { ...row, ...values }
      }
      return [matches ? 1 : 0]
    },
  }
}

const paymentFlow = (id: string) => ({
  id,
  urls: { is: `https://is/${id}`, en: `https://en/${id}` },
})

const setup = (existingPayment?: Row) => {
  const paymentModel = createPaymentModel(existingPayment)
  const createPaymentUrl = jest.fn().mockResolvedValue(paymentFlow('flow'))
  const service = new PaymentService(
    paymentModel as never,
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
    getRow: paymentModel.getRow,
    fulfillPayment: (paymentFlowId: string) =>
      service.fulfillPayment('payment', 'application', paymentFlowId),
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

const lastCharge = (createPaymentUrl: jest.Mock) =>
  createPaymentUrl.mock.lastCall[0].createPaymentFlowInput

describe('PaymentService createCharge', () => {
  it.each([OWNER, SUCCESSOR])(
    'creates the payment on the organization of the charge items: %s',
    async (organization) => {
      const { createCharge, createPaymentUrl, getRow } = setup()

      await createCharge([
        chargeItem(organization),
        chargeItem(organization, 50, 'B'),
      ])

      expect(lastCharge(createPaymentUrl).organisationId).toBe(organization)
      expect(getRow()).toMatchObject({
        amount: 300,
        definition: {
          performingOrganizationID: organization,
          paymentUrl: 'https://is/flow',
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
    await createCharge([chargeItem(SUCCESSOR, 150, 'B')])

    expect(lastCharge(createPaymentUrl)).toMatchObject({
      organisationId: SUCCESSOR,
      charges: [{ chargeItemCode: 'B', price: 150, quantity: 2 }],
    })

    expect(getRow()).toMatchObject({
      id: 'payment',
      amount: 300,
      requestId: 'flow',
      definition: {
        performingOrganizationID: SUCCESSOR,
        charges: [{ chargeItemCode: 'B', amount: 150, quantity: 2 }],
        paymentUrl: 'https://is/flow',
      },
    })
  })

  describe('when two attempts overlap', () => {
    const setupOverlap = async () => {
      const context = setup()
      const { createCharge, createPaymentUrl } = context
      let finishFirst!: (flow: ReturnType<typeof paymentFlow>) => void
      createPaymentUrl.mockReturnValueOnce(
        new Promise((resolve) => {
          finishFirst = resolve
        }),
      )
      const first = createCharge([chargeItem(OWNER, 100)])
      // Let the first attempt store its payment and start waiting
      await new Promise((resolve) => setImmediate(resolve))
      expect(createPaymentUrl).toHaveBeenCalledTimes(1)
      return { ...context, first, finishFirst }
    }

    it('keeps the details of the one that succeeds when the other fails', async () => {
      const { createCharge, createPaymentUrl, getRow, first, finishFirst } =
        await setupOverlap()
      createPaymentUrl.mockRejectedValueOnce(new Error('failed'))

      await expect(createCharge([chargeItem(SUCCESSOR, 150)])).rejects.toThrow(
        'failed',
      )
      finishFirst(paymentFlow('first'))
      await first

      expect(getRow()).toMatchObject({
        amount: 200,
        requestId: 'first',
        definition: {
          performingOrganizationID: OWNER,
          paymentUrl: 'https://is/first',
        },
      })
    })

    it('sends both to the payment that was stored first', async () => {
      const { createCharge, createPaymentUrl, getRow, first, finishFirst } =
        await setupOverlap()
      createPaymentUrl.mockResolvedValueOnce(paymentFlow('second'))

      const second = await createCharge([chargeItem(SUCCESSOR, 150)])
      const stored = getRow()
      finishFirst(paymentFlow('first'))

      expect(second.paymentUrl).toBe('https://is/second')
      await expect(first).resolves.toEqual(second)
      expect(getRow()).toEqual(stored)
    })
  })

  it('does not change a payment that is paid while a new url is being created', async () => {
    const { createCharge, createPaymentUrl, getRow, fulfillPayment } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 200,
      fulfilled: false,
      requestId: 'first',
      // The url has been cleared so that the user can get a new one
      definition: { performingOrganizationID: OWNER },
    })
    createPaymentUrl.mockImplementationOnce(async () => {
      await fulfillPayment('first')
      return paymentFlow('second')
    })

    await expect(createCharge([chargeItem(SUCCESSOR, 150)])).rejects.toThrow(
      'The payment was changed by another request',
    )
    expect(getRow()).toMatchObject({
      amount: 200,
      fulfilled: true,
      requestId: 'first',
      referenceId: 'first',
      definition: { performingOrganizationID: OWNER },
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
