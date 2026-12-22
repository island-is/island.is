/** @jest-environment node */
import { readVmstError } from './errors'

describe('readVmstError', () => {
  const fieldBody = {
    status: 400,
    traceId: '|test-trace.',
    errors: {
      'Periods[0].From': ['The From field is required.'],
      'PaymentInfo.Union': ['The Union field is required.'],
    },
  }

  it('decodes a Response without consuming the original body', async () => {
    const response = new Response(JSON.stringify(fieldBody), { status: 400 })

    expect(await readVmstError(response)).toEqual({
      kind: 'field-validation',
      httpStatus: 400,
      traceId: fieldBody.traceId,
      errors: fieldBody.errors,
      raw: fieldBody,
    })
    expect(response.bodyUsed).toBe(false)
  })

  it('recognizes polyfilled Responses without relying on instanceof', async () => {
    const response = {
      status: 400,
      text: jest.fn(),
      clone: () => ({ text: async () => JSON.stringify(fieldBody) }),
    }

    expect(await readVmstError(response)).toMatchObject({
      kind: 'field-validation',
      errors: fieldBody.errors,
    })
    expect(response.text).not.toHaveBeenCalled()
  })

  it('decodes wrapped errors and already decoded ProblemDetails', async () => {
    for (const error of [
      Object.assign(new Error('400 Bad Request'), {
        status: 400,
        body: fieldBody,
      }),
      fieldBody,
    ]) {
      expect(await readVmstError(error)).toMatchObject({
        kind: 'field-validation',
        httpStatus: 400,
        errors: fieldBody.errors,
      })
    }
  })

  it('recognizes 422 field validation', async () => {
    expect(await readVmstError({ ...fieldBody, status: 422 })).toMatchObject({
      kind: 'field-validation',
      httpStatus: 422,
    })
  })

  it('keeps transport status separate from string-status rejections', async () => {
    const body = { status: 'Móðir þarf að stofna umsókn fyrst', id: null }
    for (const error of [
      new Response(JSON.stringify(body), { status: 500 }),
      Object.assign(new Error('500 Server Error'), { status: 500, body }),
      body,
    ]) {
      expect(await readVmstError(error)).toMatchObject({
        kind: 'rejection',
        message: body.status,
      })
    }
  })

  it.each([
    null,
    '500 Server Error',
    new Error('network failure'),
    { status: 400, errors: {} },
    { status: 400, errors: { Periods: 'not an array' } },
    { status: 400, errors: { Periods: [null] } },
    { status: 400, errors: { Periods: [] } },
    { status: 400, errors: { Periods: [''] } },
    { status: 500, errors: fieldBody.errors },
    { status: 'unknown', id: 'existing-id' },
    {
      status: 401,
      body: { status: 'Móðir þarf að stofna umsókn fyrst', id: null },
    },
  ])(
    'does not classify malformed or unrelated data as validation: %p',
    async (error) => {
      expect(await readVmstError(error)).toMatchObject({
        kind: 'unknown',
        reason: 'unrecognized-response',
      })
    },
  )

  it.each(['<html>Bad gateway</html>', '', '{invalid-json'])(
    'explicitly identifies an unreadable response: %p',
    async (body) => {
      expect(await readVmstError(new Response(body, { status: 502 }))).toEqual({
        kind: 'unknown',
        httpStatus: 502,
        reason: 'unreadable-response',
        raw: body,
      })
    },
  )

  it('keeps generic ProblemDetails as an unknown upstream failure', async () => {
    const body = {
      status: 500,
      title: 'An error occured while processing your request.',
      traceId: '|test-trace.',
    }

    expect(await readVmstError(body)).toEqual({
      kind: 'unknown',
      httpStatus: 500,
      traceId: '|test-trace.',
      reason: 'unrecognized-response',
      raw: body,
    })
  })

  it('keeps the name, message and stack of a non-HTTP error as raw', async () => {
    const error = new Error('connect ETIMEDOUT')

    expect(await readVmstError(error)).toEqual({
      kind: 'unknown',
      reason: 'unrecognized-response',
      raw: { name: 'Error', message: error.message, stack: error.stack },
    })
  })

  it('does not retain an invalid trace identifier', async () => {
    expect(
      await readVmstError({ status: 500, traceId: 'unsafe\ntrace' }),
    ).not.toHaveProperty('traceId')
  })
})
