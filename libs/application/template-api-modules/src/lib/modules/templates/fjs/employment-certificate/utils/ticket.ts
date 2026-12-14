import { getValueViaPath } from '@island.is/application/core'
import type { ApplicationWithAttachments } from '@island.is/application/types'
import type { User } from '@island.is/auth-nest-tools'
import type { EmploymentHistoryPreview } from '@island.is/application/templates/fjs/employment-certificate'
import type {
  EmploymentCertificateTicket,
  TicketReason,
} from '../ticket/ticket.types'
import type { CertificateRequest } from './request'

/**
 * The ticket for a request staff must handle. The name and email come from the
 * data the application fetched, not from the answers, and the kennitala from
 * the login. The institutions' names come from the history fetched again,
 * since they aren't stored; without it, staff get only the IDs.
 */
export const getTicket = (
  application: ApplicationWithAttachments,
  auth: User,
  request: CertificateRequest,
  details: Pick<EmploymentCertificateTicket, 'caseId' | 'apiError'> & {
    reason: TicketReason
  },
  preview?: EmploymentHistoryPreview,
): EmploymentCertificateTicket => {
  const { externalData, answers } = application
  const name =
    getValueViaPath<string>(externalData, 'nationalRegistry.data.fullName') ??
    getValueViaPath<string>(answers, 'applicant.name') ??
    ''
  const email = getValueViaPath<string>(
    externalData,
    'userProfile.data.email',
  )?.trim()

  return {
    ...details,
    applicationId: application.id,
    applicant: {
      name,
      nationalId: auth.nationalId,
      ...(email ? { email } : {}),
    },
    institutions: request.institutionIds.map((id) => {
      const name = preview?.institutions.find(
        (institution) => institution.id === id,
      )?.name
      return name ? { id, name } : { id }
    }),
    includeUnion: request.includeUnion,
    ...(request.comment ? { comment: request.comment } : {}),
  }
}
