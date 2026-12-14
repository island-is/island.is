import { EmploymentCertificateTicketConfig } from './ticket.config'

describe('EmploymentCertificateTicketConfig', () => {
  const variables = ['FJS_EMPLOYMENT_CERTIFICATE_TICKET_URL', 'NODE_ENV']
  const original = Object.fromEntries(
    variables.map((name) => [name, process.env[name]]),
  )

  // The config factory reads the environment when it is called.
  const load = (env: Record<string, string>) => {
    for (const name of variables) {
      delete process.env[name]
    }
    Object.assign(process.env, { NODE_ENV: 'test' }, env)
    return EmploymentCertificateTicketConfig()
  }

  afterAll(() => {
    for (const name of variables) {
      if (original[name] === undefined) {
        delete process.env[name]
      } else {
        process.env[name] = original[name]
      }
    }
  })

  it('uses the gateway by default', () => {
    expect(load({}).baseUrl).toBe('https://milli-mala.tooling.island.is')
  })

  it('lets a local run point at a fake gateway', () => {
    expect(
      load({ FJS_EMPLOYMENT_CERTIFICATE_TICKET_URL: 'http://127.0.0.1:4792' })
        .baseUrl,
    ).toBe('http://127.0.0.1:4792')
  })

  it('ignores the override in deployed environments', () => {
    expect(
      load({
        NODE_ENV: 'production',
        FJS_EMPLOYMENT_CERTIFICATE_TICKET_URL: 'http://127.0.0.1:4792',
      }).baseUrl,
    ).toBe('https://milli-mala.tooling.island.is')
  })
})
