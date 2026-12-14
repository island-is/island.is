import escapeHtml from 'escape-html'
import type { EmploymentCertificateTicket } from './ticket.types'

/**
 * The Zendesk ticket fields milli-mála passes on, plus `brand_id`. The texts
 * are for Fjársýsla ríkisins' staff, not the applicant, so they are Icelandic
 * only. Group, form and custom fields aren't set: Fjársýsla ríkisins hasn't
 * asked for any, and its admins can route tickets by tag.
 */
export interface MilliMalaTicketBody {
  ticket: {
    brand_id: string
    subject: string
    requester?: { name: string; email: string }
    comment: { html_body: string; public: boolean }
    tags: string[]
    priority: 'normal'
    type: 'task'
    external_id: string
  }
}

const paragraph = (label: string, value: string) =>
  `<p><strong>${escapeHtml(label)}:</strong> ${value}</p>`

const text = (value: string) => escapeHtml(value).replace(/\r\n|\r|\n/g, '<br>')

const describeAnswer = (status?: number, unusableAnswer?: boolean): string => {
  if (unusableAnswer) {
    return 'Svar barst en án máls (ónothæft svar)'
  }
  return status ? `HTTP ${status}` : 'Ekkert svar (tími rann út eða netvilla)'
}

const describeError = ({
  status,
  code,
  requestId,
  unusableAnswer,
}: NonNullable<EmploymentCertificateTicket['apiError']>) =>
  [
    describeAnswer(status, unusableAnswer),
    code && `kóði ${code}`,
    requestId && `requestId ${requestId}`,
  ]
    .filter(Boolean)
    .map((part) => escapeHtml(part as string))
    .join(', ')

const htmlBody = (ticket: EmploymentCertificateTicket) => {
  const intro =
    ticket.reason === 'manualProcessing'
      ? 'Beiðnin um starfsvottorð barst Fjársýslunni og fer í handvirka yfirferð.'
      : 'Ekki tókst að senda beiðnina um starfsvottorð til Fjársýslunnar. Athugið með auðkenni umsóknar (Idempotency-Key) hvort mál varð samt til.'

  const institutions = ticket.institutions
    .map(({ id, name }) =>
      name
        ? `<li>${escapeHtml(name)} (${escapeHtml(id)})</li>`
        : `<li>${escapeHtml(id)}</li>`,
    )
    .join('')

  return [
    `<p>${escapeHtml(intro)}</p>`,
    paragraph(
      'Auðkenni umsóknar (Idempotency-Key)',
      escapeHtml(ticket.applicationId),
    ),
    ticket.caseId && paragraph('Málsnúmer', escapeHtml(ticket.caseId)),
    ticket.apiError && paragraph('Villa', describeError(ticket.apiError)),
    paragraph('Nafn', escapeHtml(ticket.applicant.name)),
    paragraph('Kennitala', escapeHtml(ticket.applicant.nationalId)),
    paragraph('Netfang', escapeHtml(ticket.applicant.email ?? 'Ekki skráð')),
    `<p><strong>Valdar stofnanir:</strong></p><ul>${institutions}</ul>`,
    paragraph('Stéttarfélag á vottorði', ticket.includeUnion ? 'Já' : 'Nei'),
    paragraph(
      'Athugasemd',
      ticket.comment ? text(ticket.comment) : 'Engin athugasemd',
    ),
  ]
    .filter(Boolean)
    .join('')
}

export const getTicketBody = (
  ticket: EmploymentCertificateTicket,
  { brandId, environment }: { brandId: string; environment: string },
): MilliMalaTicketBody => {
  const isProduction = environment === 'prod'
  const subject =
    ticket.reason === 'manualProcessing'
      ? `Starfsvottorð – handvirk yfirferð – ${ticket.caseId}`
      : `Starfsvottorð – beiðni barst ekki – ${ticket.applicationId}`
  const { name, email } = ticket.applicant

  return {
    ticket: {
      brand_id: brandId,
      subject: isProduction ? subject : `[TEST] ${subject}`,
      // Without an email, milli-mála's own user becomes the requester.
      ...(email ? { requester: { name, email } } : {}),
      // An internal note: the kennitala and the comment are never emailed to
      // the requester.
      comment: { html_body: htmlBody(ticket), public: false },
      tags: [
        'island_is',
        'starfsvottord',
        ticket.reason === 'manualProcessing'
          ? 'starfsvottord_handvirk'
          : 'starfsvottord_villa',
        `starfsvottord_env_${environment}`,
      ],
      priority: 'normal',
      type: 'task',
      external_id: ticket.applicationId,
    },
  }
}
