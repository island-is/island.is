import {
  BadRequestException,
  ExecutionContext,
  NotFoundException,
} from '@nestjs/common'

import { DefendantAppealVerdictExistsGuard } from '../../guards/appealVerdictFromDefendantExists.guard'

describe('DefendantAppealVerdictExistsGuard', () => {
  const guard = new DefendantAppealVerdictExistsGuard()

  const createContext = (request: { defendant?: unknown }) =>
    ({
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as ExecutionContext)

  it('sets request.appealVerdict to the newest appeal verdict by created', () => {
    const request = {
      defendant: {
        appealVerdicts: [
          { id: 'older', created: new Date('2026-01-01') },
          { id: 'newer', created: new Date('2026-06-01') },
        ],
      },
    }

    expect(guard.canActivate(createContext(request))).toBe(true)
    expect(request).toEqual(
      expect.objectContaining({
        appealVerdict: expect.objectContaining({ id: 'newer' }),
      }),
    )
  })

  it('throws when defendant is missing', () => {
    expect(() => guard.canActivate(createContext({}))).toThrow(
      BadRequestException,
    )
  })

  it('throws when defendant has no appeal verdicts', () => {
    expect(() =>
      guard.canActivate(createContext({ defendant: { appealVerdicts: [] } })),
    ).toThrow(NotFoundException)
  })
})
