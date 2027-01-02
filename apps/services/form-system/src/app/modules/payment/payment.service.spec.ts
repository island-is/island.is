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

const applicationForChargeItems = (items: CatalogItem[]) => ({
  organizationNationalId: OWNER,
  sections: [
    {
      id: 'payment-section',
      sectionType: 'PAYMENT',
      isHidden: false,
      screens: [
        {
          id: 'payment-screen',
          isHidden: false,
          fields: [
            ...items.map((item, index) => ({
              id: `payment-${index}`,
              fieldType: 'PAYMENT',
              isHidden: false,
              fieldSettings: {
                chargeItemCode: item.chargeItemCode,
                paymentQuantityId: 'quantity-field',
              },
            })),
            {
              id: 'quantity-field',
              fieldType: 'PAYMENT_QUANTITY',
              isHidden: false,
              fieldSettings: { minValue: 1, maxValue: 100 },
              values: [
                { id: 'quantity-value', order: 1, json: { number: 2 } },
              ],
            },
          ],
        },
      ],
    },
  ],
})

const setup = (existingPayment?: Row) => {
  const paymentModel = createPaymentModel(existingPayment)
  const createPaymentUrl = jest.fn().mockResolvedValue(paymentFlow('flow'))
  const applicationsService = {
    assertUserCanAccessApplication: jest.fn(),
    getSlugFromId: async () => 'slug',
  }
  const paymentCatalogService = {
    getCatalog: jest.fn(),
  }
  const service = new PaymentService(
    paymentModel as never,
    {
      paymentApiCallbackUrl: 'http://localhost',
      clientLocationOrigin: 'http://localhost',
    } as never,
    { audit: jest.fn() } as never,
    applicationsService as never,
    { info: jest.fn(), warn: jest.fn(), error: jest.fn() } as never,
    { paymentFlowControllerCreatePaymentUrl: createPaymentUrl } as never,
    paymentCatalogService as never,
  )

  return {
    applicationsService,
    paymentCatalogService,
    createPaymentUrl,
    getRow: paymentModel.getRow,
    fulfillPayment: (paymentFlowId: string) =>
      service.fulfillPayment('payment', 'application', paymentFlowId),
    getStatus: (applicationId: string) =>
      service.getStatus(applicationId, { nationalId: 'user' } as User),
    createCharge: (
      chargeItems: CatalogItem[],
      options?: {
        application?: unknown
        catalogItems?: CatalogItem[] | Error
      },
    ) => {
      const catalogItems = options?.catalogItems ?? chargeItems
      const application =
        options?.application ?? applicationForChargeItems(
          Array.isArray(catalogItems) ? catalogItems : chargeItems,
        )
      if (catalogItems instanceof Error) {
        paymentCatalogService.getCatalog.mockRejectedValue(catalogItems)
      } else {
        paymentCatalogService.getCatalog.mockResolvedValue(catalogItems)
      }
      applicationsService.assertUserCanAccessApplication.mockResolvedValue(
        application,
      )
      return service.createCharge(
        { nationalId: 'user' } as User,
        OWNER,
        chargeItems,
        'application',
        undefined,
      )
    },
  }
}

const lastCharge = (createPaymentUrl: jest.Mock) =>
  createPaymentUrl.mock.lastCall[0].createPaymentFlowInput

const getQuantityField = (
  application: ReturnType<typeof applicationForChargeItems>,
) =>
  application.sections[0].screens[0].fields.find(
    (field) => 'values' in field,
  ) as { values: Array<{ json: { number: number } }> }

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

describe('PaymentService fulfillPayment', () => {
  it('fulfills only a payment matching the stored application and payment flow', async () => {
    const { fulfillPayment, getRow } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 100,
      fulfilled: false,
      requestId: 'flow-1',
    })

    await expect(fulfillPayment('flow-1')).resolves.toBe(true)
    expect(getRow()).toMatchObject({
      fulfilled: true,
      requestId: 'flow-1',
      referenceId: 'flow-1',
    })
  })

  it('does not fulfill a payment with a different stored payment flow id', async () => {
    const { fulfillPayment, getRow } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 100,
      fulfilled: false,
      requestId: 'flow-1',
    })

    await expect(fulfillPayment('wrong-flow')).resolves.toBe(false)
    expect(getRow()).toMatchObject({
      fulfilled: false,
      requestId: 'flow-1',
    })
  })

  it('accepts a matching already fulfilled payment for callback retries', async () => {
    const { fulfillPayment, getRow } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 100,
      fulfilled: true,
      requestId: 'flow-1',
      referenceId: 'flow-1',
    })

    await expect(fulfillPayment('flow-1')).resolves.toBe(true)
    expect(getRow()).toMatchObject({
      fulfilled: true,
      referenceId: 'flow-1',
    })
  })
})

describe('PaymentService application access checks', () => {
  it('checks application access before returning payment status', async () => {
    const { applicationsService, getStatus } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 100,
      fulfilled: false,
      requestId: 'flow-1',
      definition: {
        performingOrganizationID: OWNER,
        paymentUrl: 'https://is/flow-1',
      },
    })

    await expect(getStatus('application')).resolves.toMatchObject({
      fulfilled: false,
      paymentUrl: 'https://is/flow-1',
    })
    expect(applicationsService.assertUserCanAccessApplication).toHaveBeenCalledWith(
      'application',
      expect.objectContaining({ nationalId: 'user' }),
    )
  })

  it('rejects payment status when the application access check fails', async () => {
    const { applicationsService, getStatus } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 100,
      fulfilled: false,
      requestId: 'flow-1',
      definition: {
        performingOrganizationID: OWNER,
        paymentUrl: 'https://is/flow-1',
      },
    })
    applicationsService.assertUserCanAccessApplication.mockRejectedValueOnce(
      new Error('Forbidden'),
    )

    await expect(getStatus('application')).rejects.toThrow('Forbidden')
  })

  it('checks application access before creating a payment charge', async () => {
    const { applicationsService, createCharge, createPaymentUrl } = setup()
    applicationsService.assertUserCanAccessApplication.mockRejectedValueOnce(
      new Error('Forbidden'),
    )

    await expect(createCharge([chargeItem(OWNER)])).rejects.toThrow('Forbidden')
    expect(createPaymentUrl).not.toHaveBeenCalled()
  })
})

describe('PaymentService server-side payment derivation', () => {
  it('ignores caller-supplied priceAmount and charges the catalog price', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()
    const application = applicationForChargeItems([
      chargeItem(OWNER, 5000, 'A'),
    ])
    await createCharge([chargeItem(OWNER, 1, 'A')], {
      application,
      catalogItems: [chargeItem(OWNER, 5000, 'A')],
    })

    expect(lastCharge(createPaymentUrl)).toMatchObject({
      organisationId: OWNER,
      charges: [{ chargeItemCode: 'A', price: 5000, quantity: 2 }],
    })
    expect(getRow()).toMatchObject({ amount: 10000 })
  })

  it('ignores caller-supplied quantities and derives quantity from the application', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()
    const callerItems = [
      { ...chargeItem(OWNER, 100, 'A'), quantity: 99 },
    ]
    const application = applicationForChargeItems([
      chargeItem(OWNER, 100, 'A'),
    ])
    const quantityValue = getQuantityField(application).values[0].json
    quantityValue.number = 3

    await createCharge(callerItems, {
      application,
      catalogItems: [chargeItem(OWNER, 100, 'A')],
    })

    expect(lastCharge(createPaymentUrl)).toMatchObject({
      charges: [{ chargeItemCode: 'A', price: 100, quantity: 3 }],
    })
    expect(getRow()).toMatchObject({ amount: 300 })
  })

  it('rejects a payment field whose code is missing from the catalog', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()
    const application = applicationForChargeItems([
      chargeItem(OWNER, 100, 'MISSING'),
    ])

    await expect(
      createCharge([chargeItem(OWNER, 1, 'MISSING')], {
        application,
        catalogItems: [chargeItem(OWNER, 100, 'A')],
      }),
    ).rejects.toThrow('was not found in the payment catalog')
    expect(createPaymentUrl).not.toHaveBeenCalled()
    expect(getRow()).toBeUndefined()
  })

  it('rejects a payment quantity outside the configured range', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()
    const application = applicationForChargeItems([
      chargeItem(OWNER, 100, 'A'),
    ])
    const quantityValue = getQuantityField(application).values[0].json
    quantityValue.number = 101

    await expect(
      createCharge([chargeItem(OWNER, 1, 'A')], {
        application,
        catalogItems: [chargeItem(OWNER, 100, 'A')],
      }),
    ).rejects.toThrow('Payment quantity must be an integer between 1 and 100')
    expect(createPaymentUrl).not.toHaveBeenCalled()
    expect(getRow()).toBeUndefined()
  })
})

describe('PaymentService payment retrieval and visibility edge cases', () => {
  it('reuses an existing payment URL without fetching the catalog', async () => {
    const {
      createCharge,
      createPaymentUrl,
      paymentCatalogService,
    } = setup({
      id: 'payment',
      applicationId: 'application',
      amount: 200,
      fulfilled: false,
      requestId: 'first',
      definition: {
        performingOrganizationID: OWNER,
        paymentUrl: 'https://is/first',
      },
    })

    await expect(
      createCharge([chargeItem(OWNER, 1, 'A')], {
        application: {
          organizationNationalId: OWNER,
          sections: [],
        },
        catalogItems: new Error('catalog unavailable'),
      }),
    ).resolves.toEqual({
      id: 'payment',
      paymentUrl: 'https://is/first',
    })
    expect(paymentCatalogService.getCatalog).not.toHaveBeenCalled()
    expect(createPaymentUrl).not.toHaveBeenCalled()
  })

  it('ignores a quantity field on a hidden screen or section', async () => {
    const { createCharge, createPaymentUrl, getRow } = setup()
    const application = applicationForChargeItems([
      chargeItem(OWNER, 100, 'A'),
    ])
    const visiblePaymentField = application.sections[0].screens[0]
      .fields[0] as {
      fieldSettings: { paymentQuantityId?: string }
    }
    visiblePaymentField.fieldSettings.paymentQuantityId = 'hidden-quantity'
    application.sections.push({
      id: 'hidden-section',
      sectionType: 'OTHER',
      isHidden: true,
      screens: [
        {
          id: 'hidden-screen',
          isHidden: false,
          fields: [
            {
              id: 'hidden-quantity',
              fieldType: 'PAYMENT_QUANTITY',
              isHidden: false,
              fieldSettings: { minValue: 1, maxValue: 100 },
              values: [{ json: { number: 5 } }],
            },
          ],
        },
      ],
    } as never)

    await createCharge([chargeItem(OWNER, 1, 'A')], {
      application,
      catalogItems: [chargeItem(OWNER, 100, 'A')],
    })

    expect(lastCharge(createPaymentUrl)).toMatchObject({
      charges: [{ chargeItemCode: 'A', price: 100, quantity: 1 }],
    })
    expect(getRow()).toMatchObject({ amount: 100 })
  })
})
