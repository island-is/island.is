import fetch from 'isomorphic-fetch'
import { logger } from '@island.is/logging'
import omit from 'lodash/omit'
import pick from 'lodash/pick'
import { ApplicationRight } from '../../gen/fetch'

// A parental leave request body:
type Init = {
  adoptionDate: string
  applicationId: string
  applicationFundId: string
  applicant: string
  otherParentId: string
  expectedDateOfBirth: string
  dateOfBirth: string
  email: string
  phoneNumber: string
  paymentInfo: {
    bankAccount: string
    personalAllowance: number
    personalAllowanceFromSpouse: number
    union: { id: string; name: string }
    pensionFund: { id: string; name: string }
    privatePensionFund: { id: string; name: string }
    privatePensionFundRatio: number
  }
  periods: [
    {
      from: string
      to: string
      ratio: string
      approved: boolean
      paid: boolean
      rightsCodePeriod: string
    },
  ]
  applicationComment: string
  employers: {
    email?: string // Modified to be optional
    nationalRegistryId: string
    approverNationalRegistryId?: string // Modified to be optional
  }[]
  status: string
  rightsCode: string
  attachments: {
    attachmentBytes: string
    attachmentType: string
  }[]
  testData: string
  otherParentBlocked: boolean
  applicationRights: ApplicationRight[]
}

const MAX_REASON_LENGTH = 300

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const parseJson = (text: string): unknown => {
  if (!text) {
    return undefined
  }
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const collapse = (text: string): string => {
  const collapsed = text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return collapsed.length > MAX_REASON_LENGTH
    ? `${collapsed.slice(0, MAX_REASON_LENGTH)}…`
    : collapsed
}

/**
 * What is safe to log about a VMST error body: its error code and the names of
 * the fields it rejected. VMST's messages are left out because they may repeat
 * the submitted values, such as national ids or bank accounts, and so is a body
 * that is not JSON.
 */
export const describeVmstErrorBody = (rawBody: string): string => {
  const parsed = parseJson(rawBody)

  if (!isRecord(parsed)) {
    return ''
  }

  const parts: string[] = []
  const { errorCode, errors } = parsed

  if (
    (typeof errorCode === 'string' && errorCode) ||
    typeof errorCode === 'number'
  ) {
    parts.push(String(errorCode))
  }

  if (isRecord(errors) && Object.keys(errors).length > 0) {
    parts.push(`fields: ${Object.keys(errors).join(', ')}`)
  }

  return collapse(parts.join('; '))
}

/**
 * What is safe to log about a failed VMST call. In production the generated
 * client rejects with the raw `Response`; only the safe parts of its body are
 * kept. The wrapped fetch already rejects with a safe message.
 */
export const describeVmstError = async (error: unknown): Promise<string> => {
  if (error instanceof Response) {
    const body = await error.text().catch(() => '')
    const reason = describeVmstErrorBody(body)
    return `${error.status} ${error.statusText}${reason ? `: ${reason}` : ''}`
  }

  return error instanceof Error ? error.message : String(error)
}

export const createWrappedFetchWithLogging = (
  input: RequestInfo,
  init?: RequestInit,
): Promise<Response> => {
  return new Promise((resolve, reject) => {
    fetch(input, init)
      .then(async (response) => {
        // Filter known sensitive data
        // First pick what we need
        const requestBody = pick(
          (init?.body ? JSON.parse(init?.body as string) : {}) as Partial<Init>,
          [
            'adoptionDate',
            // 'applicant',
            // 'applicationComment',
            'applicationFundId',
            'applicationId',
            // 'attachments',
            'dateOfBirth',
            // 'email',
            'employers',
            'expectedDateOfBirth',
            'otherParentBlocked',
            // 'otherParentId',
            // 'paymentInfo',
            'periods',
            // 'phoneNumber',
            // 'rightsCode',
            // 'status',
            'testData',
            'applicationRights',
          ],
        )
        // Then omit the sensitive sub-attributes
        // requestBody = omit(requestBody, [
        //   'employers.approverNationalRegistryId',
        //   'employers.email',
        //   'paymentInfo.bankAccount',
        // ])
        requestBody.employers = requestBody.employers?.map(
          (employer: Init['employers'][number]) => {
            return omit(employer, ['email', 'approverNationalRegistryId'])
          },
        )

        const vmstMetadata = {
          request: {
            body: requestBody,
          },
          response: {
            status_text: response.statusText,
            body: undefined as Record<string, unknown> | undefined,
          },
        }

        if (response.ok) {
          logger.info(`Successfully fetched from VMST`, {
            vmst: {
              ...vmstMetadata,
              success: true,
            },
          })
        } else {
          const rawBody = await response.text().catch(() => '')
          const parsedBody = parseJson(rawBody)
          const responseBody = isRecord(parsedBody)
            ? pick(parsedBody, [
                'hasError',
                'hasActivePregnancy',
                'errorCode',
                'status',
              ])
            : undefined
          vmstMetadata.response.body = responseBody
            ? {
                ...responseBody,
                status:
                  typeof responseBody.status === 'number'
                    ? responseBody.status
                    : undefined,
              }
            : undefined
          logger.error(`Failed fetching from VMST`, {
            vmst: {
              ...vmstMetadata,
              success: false,
            },
          })
          // Previously rejected with `requestBody`, which handed callers back
          // their own request as the "error". Reject with a real Error so the
          // response fields are what surfaces upstream.
          const reason = describeVmstErrorBody(rawBody)
          return reject(
            Object.defineProperty(
              Object.assign(
                new Error(
                  reason
                    ? `${response.status} ${response.statusText}: ${reason}`
                    : `${response.status} ${response.statusText}`,
                ),
                {
                  name: 'VmstError',
                  status: response.status,
                  statusText: response.statusText,
                },
              ),
              'body',
              { value: parsedBody, enumerable: false },
            ),
          )
        }

        return resolve(response)
      })
      .catch((error) => {
        logger.error(error)
        return reject(error)
      })
  })
}
