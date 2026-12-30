jest.mock('isomorphic-fetch', () => jest.fn())
jest.mock('@island.is/logging', () => ({
  logger: { info: jest.fn(), error: jest.fn() },
}))

import fetch from 'isomorphic-fetch'
import { createWrappedFetchWithLogging } from './utils'
import { readVmstError } from './errors'
import { logger } from '@island.is/logging'

const mockFetch = fetch as unknown as jest.Mock

const requestInit = {
  body: JSON.stringify({
    applicationId: '1e0887a9',
    rightsCode: 'FO-FL-L-GR',
    applicant: '0102993019',
    email: 'applicant@example.is',
    periods: [{ from: '2027-01-01', to: '2027-01-15' }],
  }),
} as unknown as RequestInit

type VmstError = Error & {
  status?: number
  body?: Record<string, unknown>
}

const failWith = async (
  status: number,
  statusText: string,
  body: string,
): Promise<VmstError> => {
  mockFetch.mockResolvedValue({
    ok: false,
    status,
    statusText,
    text: async () => body,
  })

  // `.then(onFulfilled, onRejected)` rather than `.catch`, so resolving is a
  // test failure with a readable message instead of a type union.
  return createWrappedFetchWithLogging('url', requestInit).then(
    () => {
      throw new Error('expected the wrapper to reject, but it resolved')
    },
    (e) => e as VmstError,
  )
}

describe('createWrappedFetchWithLogging', () => {
  beforeEach(() => jest.clearAllMocks())

  it('should resolve the response when VMST is happy', async () => {
    const response = { ok: true, status: 200, statusText: 'OK' }
    mockFetch.mockResolvedValue(response)

    await expect(
      createWrappedFetchWithLogging('url', requestInit),
    ).resolves.toBe(response)
  })

  // Regression: this used to `reject(requestBody)`, so callers were handed the
  // payload they had just sent and the reason VMST refused it was lost.
  it('should reject with the failure rather than the request that caused it', async () => {
    const error = await failWith(
      400,
      'Bad Request',
      JSON.stringify({ errorCode: 'PL-1234' }),
    )

    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('400 Bad Request')
    expect(error.message).toContain('PL-1234')
    expect(error.status).toBe(400)
  })

  it('should name the rejected fields of a ProblemDetails body', async () => {
    const error = await failWith(
      400,
      'Bad Request',
      JSON.stringify({
        title: 'One or more validation errors occurred.',
        status: 400,
        errors: {
          employers: ['The employers field is required.'],
          bank: ['0123-26-004567 is not a valid account'],
        },
      }),
    )

    expect(error.message).toBe('400 Bad Request: fields: employers, bank')
    expect(await readVmstError(error)).toMatchObject({
      kind: 'field-validation',
      httpStatus: 400,
      errors: {
        employers: ['The employers field is required.'],
        bank: ['0123-26-004567 is not a valid account'],
      },
    })
    expect(JSON.stringify(jest.mocked(logger.error).mock.calls)).not.toContain(
      '0123-26-004567',
    )
  })

  it.each([
    'Móðir þarf að stofna umsókn fyrst',
    'Hlutfall (ratio) þarf að vera dagar (100)',
    '15 dagar komast ekki fyrir á tímabilinu 2027-06-15 - 2027-06-01',
    '9,999 dagar komast ekki fyrir á tímabilinu 2027-06-01 - 2027-06-15',
    'Óþekkt dagsetning (not-a-date)',
    'Engar upplýsingar um fæðingardag',
    'Orlof má ekki hefjast meir en mánuði fyrir fæðingardag 05/01/27 (01/01/27)',
    'Orlof verður að ljúka í síðasta lagi 05/31/29 (06/15/2030)',
    'Óþekktur dagafjöldi (DINVALID)',
    'Óþekkt skattprósenta (101)',
    'Óþekkt skattprósenta (-1)',
    'Óþekkt stéttarfélag (INVALID-PROBE)',
    'Óþekktur dagafjöldi í days (INVALID) fyrir applicationRight M-L-GR ',
    'Óþekkt lífeyrissjóður (INVALID-PROBE)',
    'Prósenta (101%) fyrir séreignasjóð þarf að vera núll ef ekki er greitt í séreignarsjóð',
  ])(
    'should retain the observed business validation status "%s" in the body but not the error message',
    async (status) => {
      const body = { status, id: null }
      const error = await failWith(500, 'Server Error', JSON.stringify(body))

      expect(error.status).toBe(500)
      expect(error.message).toBe('500 Server Error')
      expect(error.body).toEqual(body)
      expect(Object.keys(error)).not.toContain('body')
      expect(await readVmstError(error)).toMatchObject({
        kind: 'rejection',
        httpStatus: 500,
        message: status,
      })
      expect(
        JSON.stringify(jest.mocked(logger.error).mock.calls),
      ).not.toContain(status)
    },
  )

  it('should not invent a business validation reason for a generic ProblemDetails 500', async () => {
    const error = await failWith(
      500,
      'Server Error',
      JSON.stringify({
        type: 'https://tools.ietf.org/html/rfc7231#section-6.6.1',
        title: 'An error occured while processing your request.',
        status: 500,
        traceId: 'local-reproduction',
      }),
    )

    expect(error.status).toBe(500)
    expect(error.message).toBe('500 Server Error')
    expect(error.body).toMatchObject({ status: 500 })
    expect(await readVmstError(error)).toMatchObject({
      kind: 'unknown',
      httpStatus: 500,
      traceId: 'local-reproduction',
    })
  })

  // VMST's messages can repeat what was submitted
  it('should keep VMST messages and submitted values out of the error', async () => {
    const error = await failWith(
      400,
      'Bad Request',
      JSON.stringify({
        errorCode: 'PL-1234',
        message: 'Applicant 0102993019 already has an application',
        detail: 'Bank account 0123-26-004567 is closed',
      }),
    )

    expect(error.message).toBe('400 Bad Request: PL-1234')
  })

  // A 500 from X-Road in front of VMST arrives as HTML, which can hold anything
  it('should leave out a body that is not JSON', async () => {
    const error = await failWith(
      500,
      'Server Error',
      '<html><body><h1>Server Error</h1>\n  <p>Object reference not set</p></body></html>',
    )

    expect(error.message).toBe('500 Server Error')
  })

  it('should still report the status when there is no body at all', async () => {
    const error = await failWith(502, 'Bad Gateway', '')

    expect(error.message).toBe('502 Bad Gateway')
  })

  it('should keep request data out of the rejection', async () => {
    const error = await failWith(
      400,
      'Bad Request',
      JSON.stringify({ errorCode: 'X' }),
    )

    expect(error.message).not.toContain('applicant@example.is')
    expect(error.message).not.toContain('0102993019')
  })
})
