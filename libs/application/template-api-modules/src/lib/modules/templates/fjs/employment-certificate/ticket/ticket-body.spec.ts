import { getTicketBody } from './ticket-body'
import type { EmploymentCertificateTicket } from './ticket.types'

const ticket: EmploymentCertificateTicket = {
  reason: 'manualProcessing',
  applicationId: '6f3a2b1c-0000-4000-8000-000000000000',
  caseId: 'case-1',
  applicant: {
    name: 'Gervimaður <Prófun>',
    nationalId: '0101302399',
    email: 'gervimadur@example.com',
  },
  institutions: [
    { id: 'inst-b', name: 'Prófunarstofnun B & co' },
    { id: 'inst-c' },
  ],
  includeUnion: true,
  comment: 'Vantar starf\nhjá <b>D</b>.',
}

const config = { brandId: 'brand-1', environment: 'prod' }

describe('getTicketBody', () => {
  it('builds the ticket for a request staff handle', () => {
    const { ticket: body } = getTicketBody(ticket, config)

    expect(body).toMatchObject({
      brand_id: 'brand-1',
      subject: 'Starfsvottorð – handvirk yfirferð – case-1',
      requester: {
        name: 'Gervimaður <Prófun>',
        email: 'gervimadur@example.com',
      },
      comment: { public: false },
      tags: [
        'island_is',
        'starfsvottord',
        'starfsvottord_handvirk',
        'starfsvottord_env_prod',
      ],
      priority: 'normal',
      type: 'task',
      external_id: ticket.applicationId,
    })
    expect(body.comment.html_body).toContain('Málsnúmer:</strong> case-1')
    expect(body.comment.html_body).toContain('0101302399')
    expect(body.comment.html_body).toContain(
      'Stéttarfélag á vottorði:</strong> Já',
    )
  })

  it('escapes every value and keeps line breaks in the comment', () => {
    const html = getTicketBody(ticket, config).ticket.comment.html_body

    expect(html).toContain('Gervimaður &lt;Prófun&gt;')
    expect(html).toContain('<li>Prófunarstofnun B &amp; co (inst-b)</li>')
    expect(html).toContain('<li>inst-c</li>')
    expect(html).toContain('Vantar starf<br>hjá &lt;b&gt;D&lt;/b&gt;.')
    expect(html).not.toContain('<b>D</b>')
  })

  it('describes an API failure with the idempotency key', () => {
    const { ticket: body } = getTicketBody(
      {
        ...ticket,
        reason: 'apiFailed',
        caseId: undefined,
        apiError: { status: 503, code: 'busy', requestId: 'request-1' },
        comment: undefined,
      },
      config,
    )

    expect(body.subject).toBe(
      `Starfsvottorð – beiðni barst ekki – ${ticket.applicationId}`,
    )
    expect(body.tags).toContain('starfsvottord_villa')
    expect(body.comment.html_body).toContain(
      'Villa:</strong> HTTP 503, kóði busy, requestId request-1',
    )
    expect(body.comment.html_body).toContain(
      `Idempotency-Key):</strong> ${ticket.applicationId}`,
    )
    expect(body.comment.html_body).toContain('Engin athugasemd')
    expect(body.comment.html_body).not.toContain('Málsnúmer')
  })

  it('says when the API gave no answer', () => {
    const html = getTicketBody(
      { ...ticket, reason: 'apiFailed', caseId: undefined, apiError: {} },
      config,
    ).ticket.comment.html_body

    expect(html).toContain('Ekkert svar')
  })

  it('says when the API answered without a case', () => {
    const html = getTicketBody(
      {
        ...ticket,
        reason: 'apiFailed',
        caseId: undefined,
        apiError: { unusableAnswer: true },
      },
      config,
    ).ticket.comment.html_body

    expect(html).toContain('ónothæft svar')
    expect(html).not.toContain('Ekkert svar')
  })

  it('leaves the requester out without an email', () => {
    const { ticket: body } = getTicketBody(
      {
        ...ticket,
        applicant: { name: 'Gervimaður', nationalId: '0101302399' },
      },
      config,
    )

    expect(body).not.toHaveProperty('requester')
    expect(body.comment.html_body).toContain('Netfang:</strong> Ekki skráð')
  })

  it.each(['dev', 'staging', 'local'])(
    'marks the subject as a test in %s',
    (environment) => {
      const { ticket: body } = getTicketBody(ticket, {
        ...config,
        environment,
      })

      expect(body.subject).toMatch(/^\[TEST\] Starfsvottorð/)
      expect(body.tags).toContain(`starfsvottord_env_${environment}`)
    },
  )
})
