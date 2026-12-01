import { NotFoundException } from '@nestjs/common'

import type { AuditTrailService } from '@island.is/judicial-system/audit-trail'
import type { Institution, User } from '@island.is/judicial-system/types'

import type { InternalCaseResponse } from './models/internal/internalCase.response'
import { CaseService } from './case.service'

const court = { name: 'Héraðsdómur Reykjavíkur' } as Institution
const prosecutorsOffice = {
  name: 'Lögreglustjórinn á Suðurnesjum',
} as Institution
const prosecutor = { name: 'Sigríður Saksóknari' } as User

const DEFENDANT_NATIONAL_ID = '0000000000'
const CLAIMANT_NATIONAL_ID = '1111111111'

const defendantCase = (): InternalCaseResponse => ({
  id: 'case-id',
  courtCaseNumber: 'S-1234/2026',
  defendants: [
    {
      id: 'defendant-id',
      nationalId: DEFENDANT_NATIONAL_ID,
      name: 'Gervimaður',
    },
  ],
  court,
  prosecutorsOffice,
  prosecutor,
})

const claimantCase = (): InternalCaseResponse => ({
  id: 'case-id',
  courtCaseNumber: 'S-1234/2026',
  civilClaimants: [
    {
      id: 'claimant-id',
      nationalId: CLAIMANT_NATIONAL_ID,
      name: 'Kröfuhafi',
    },
  ],
  court,
  prosecutorsOffice,
  prosecutor,
})

describe('CaseService.getCase', () => {
  const config = {
    backendUrl: 'http://backend.test',
    secretToken: 'token',
  }

  const auditTrailService = {
    audit: jest.fn(
      (
        _system: string,
        _action: string,
        work: Promise<unknown>,
        _auditedResource: unknown,
      ) => work,
    ),
  } as unknown as AuditTrailService

  let fetchMock: jest.SpyInstance
  let service: CaseService

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch')
    service = new CaseService(config as never, auditTrailService)
  })

  afterEach(() => {
    fetchMock.mockRestore()
    jest.clearAllMocks()
  })

  it('returns the defendant case without falling back when the defendant read succeeds', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => defendantCase(),
    } as Response)

    const response = await service.getCase(
      'case-id',
      DEFENDANT_NATIONAL_ID,
      'is',
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      `http://backend.test/api/internal/case/indictment/case-id/defendant/${DEFENDANT_NATIONAL_ID}`,
      expect.objectContaining({ method: 'GET' }),
    )
    expect(response.caseId).toBe('case-id')
    expect(response.data.groups[0]?.label).toBe('Varnaraðili')
  })

  it('falls back to the civil-claimant case read when the defendant read is not found', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({}),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => claimantCase(),
      } as Response)

    const response = await service.getCase(
      'case-id',
      CLAIMANT_NATIONAL_ID,
      'is',
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `http://backend.test/api/internal/case/indictment/case-id/defendant/${CLAIMANT_NATIONAL_ID}`,
      expect.objectContaining({ method: 'GET' }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `http://backend.test/api/internal/case/indictment/case-id/civilClaimant/${CLAIMANT_NATIONAL_ID}`,
      expect.objectContaining({ method: 'GET' }),
    )
    expect(response.caseId).toBe('case-id')
    expect(response.data.groups[0]?.label).toBe('Einkaréttarkröfuhafi')
  })

  it('does not fall back when the defendant read fails for a non-404 reason', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({}),
    } as Response)

    await expect(
      service.getCase('case-id', CLAIMANT_NATIONAL_ID, 'is'),
    ).rejects.toThrow(/Access denied|Forbidden|403/)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('surfaces not found when neither party read succeeds', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({}),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({}),
      } as Response)

    await expect(
      service.getCase('case-id', CLAIMANT_NATIONAL_ID, 'is'),
    ).rejects.toThrow(NotFoundException)
  })
})
