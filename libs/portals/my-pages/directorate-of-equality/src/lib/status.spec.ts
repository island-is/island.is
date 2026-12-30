import {
  DirectorateOfEqualitySubmissionChannel as Channel,
  DirectorateOfEqualitySubmissionStatus as Status,
} from '@island.is/api/schema'
import { FormatMessage } from '@island.is/localization'

import { messages } from './messages'
import { canOpenApplication, getStatusTag } from './status'

// The core library pulls in vanilla-extract styles, which Jest cannot load here
jest.mock('@island.is/portals/my-pages/core', () => ({ m: {} }))

const formatMessage = ((message: { defaultMessage: string }) =>
  message.defaultMessage) as unknown as FormatMessage

describe('getStatusTag', () => {
  it('tells a postponed report apart from one in review', () => {
    expect(getStatusTag(Status.POSTPONED, formatMessage)?.label).toBe(
      messages.statusPostponed.defaultMessage,
    )
    expect(getStatusTag(Status.IN_REVIEW, formatMessage)?.label).toBe(
      messages.statusInReview.defaultMessage,
    )
  })
})

describe('canOpenApplication', () => {
  it.each([
    [Status.IN_REVIEW, Channel.ISLAND_IS, true],
    [Status.POSTPONED, Channel.ISLAND_IS, true],
    [Status.APPROVED, Channel.ISLAND_IS, false],
    [Status.IN_REVIEW, Channel.SERVICE_PROVIDER, false],
    [Status.POSTPONED, Channel.SERVICE_PROVIDER, false],
    [Status.POSTPONED, Channel.DIRECTORATE, false],
  ])('%s filed through %s: %s', (status, submittedVia, expected) => {
    expect(canOpenApplication({ status, submittedVia })).toBe(expected)
  })
})
