import {
  getVeitaTenant,
  messages,
} from '@island.is/application/templates/financial-aid'
import { Features } from '@island.is/feature-flags'
import type { Logger } from '@island.is/logging'
import { FinancialAidService } from './financial-aid.service'
import { fetchVeitaMunicipalitySettings } from './veitaMunicipalitySettings'

jest.mock('@island.is/application/templates/financial-aid', () => ({
  ...jest.requireActual('@island.is/application/templates/financial-aid'),
  getVeitaTenant: jest.fn(),
}))
jest.mock('./veitaMunicipalitySettings', () => ({
  fetchVeitaMunicipalitySettings: jest.fn(),
}))

const MUNICIPALITY_CODE = '1400'
const auth = { nationalId: '0101302399' }

const createService = () => {
  const applicationApi = { withMiddleware: jest.fn() }
  const rvkApplicationsApi = { withMiddleware: jest.fn().mockReturnThis() }
  const municipalityControllerGetById = jest
    .fn()
    .mockResolvedValue({ municipalityId: MUNICIPALITY_CODE, active: true })
  const municipalityApi = {
    withMiddleware: jest.fn(() => ({ municipalityControllerGetById })),
  }
  const addRequestedDocuments = jest.fn()
  const hasExistingApplicationInCurrentPeriod = jest.fn()
  rvkApplicationsApi.withMiddleware.mockReturnValue({
    addRequestedDocuments,
    hasExistingApplicationInCurrentPeriod,
  })
  const applicationControllerGetCurrentApplication = jest.fn()
  applicationApi.withMiddleware.mockReturnValue({
    applicationControllerGetCurrentApplication,
  })
  const attachmentService = {
    getAttachmentUrl: jest.fn(
      async (_application, key: string) => `https://s3/${key}`,
    ),
  }
  const featureFlagService = { getValue: jest.fn() }
  const logger = { error: jest.fn(), warn: jest.fn(), info: jest.fn() }

  const service = new FinancialAidService(
    applicationApi as never,
    rvkApplicationsApi as never,
    municipalityApi as never,
    {} as never,
    {} as never,
    attachmentService as never,
    featureFlagService as never,
    logger as unknown as Logger,
  )

  return {
    service,
    applicationApi,
    rvkApplicationsApi,
    municipalityControllerGetById,
    featureFlagService,
    addRequestedDocuments,
    hasExistingApplicationInCurrentPeriod,
    applicationControllerGetCurrentApplication,
  }
}

describe('FinancialAidService.createApplication', () => {
  // SUBMITTED's onEntry re-runs createApplication on every re-entry, e.g. after
  // additionalDocuments. It must return the stored id and create nothing.
  it.each(['veita', 'municipalities'])(
    'does not create a new application on re-entry (%s)',
    async (backend) => {
      const { service, applicationApi, rvkApplicationsApi } = createService()

      const result = await service.createApplication({
        application: {
          id: 'application-id',
          answers: {},
          externalData: {
            nationalRegistry: { data: { address: {} } },
            municipality: { data: { backend, veitaTenant: 'tenant' } },
            currentApplication: {
              data: { currentApplicationId: 'existing-id' },
            },
          },
        },
        auth: {},
      } as never)

      expect(result).toEqual({ currentApplicationId: 'existing-id' })
      expect(applicationApi.withMiddleware).not.toHaveBeenCalled()
      expect(rvkApplicationsApi.withMiddleware).not.toHaveBeenCalled()
    },
  )
})

describe('FinancialAidService.municipality routing', () => {
  const callMunicipality = (
    service: FinancialAidService,
    municipality?: unknown,
  ) =>
    service.municipality({
      application: {
        externalData: {
          nationalRegistry: {
            data: { address: { municipalityCode: MUNICIPALITY_CODE } },
          },
          ...(municipality ? { municipality } : {}),
        },
      },
      auth,
    } as never)

  beforeEach(() => {
    jest.mocked(getVeitaTenant).mockReset()
    jest
      .mocked(fetchVeitaMunicipalitySettings)
      .mockReset()
      .mockResolvedValue({ municipalityId: MUNICIPALITY_CODE } as never)
  })

  it('uses the municipalities backend without asking the flag when the municipality is not on Veita', async () => {
    jest.mocked(getVeitaTenant).mockReturnValue(undefined)
    const { service, featureFlagService, municipalityControllerGetById } =
      createService()

    const result = await callMunicipality(service)

    expect(result).toMatchObject({ backend: 'municipalities' })
    expect(featureFlagService.getValue).not.toHaveBeenCalled()
    expect(municipalityControllerGetById).toHaveBeenCalled()
  })

  it('uses the municipalities backend when the flag is off', async () => {
    jest.mocked(getVeitaTenant).mockReturnValue('hafnarfjordur')
    const { service, featureFlagService } = createService()
    featureFlagService.getValue.mockResolvedValue(false)

    const result = await callMunicipality(service)

    expect(result).toMatchObject({ backend: 'municipalities' })
    expect(featureFlagService.getValue).toHaveBeenCalledWith(
      Features.financialAidVeitaEnabled,
      false,
      auth,
    )
    expect(fetchVeitaMunicipalitySettings).not.toHaveBeenCalled()
  })

  it('uses Veita when the municipality is on Veita and the flag is on', async () => {
    jest.mocked(getVeitaTenant).mockReturnValue('hafnarfjordur')
    const { service, featureFlagService, municipalityControllerGetById } =
      createService()
    featureFlagService.getValue.mockResolvedValue(true)

    const result = await callMunicipality(service)

    expect(result).toMatchObject({
      backend: 'veita',
      veitaTenant: 'hafnarfjordur',
    })
    expect(municipalityControllerGetById).not.toHaveBeenCalled()
  })

  it('uses the municipalities backend when the flag cannot be read', async () => {
    jest.mocked(getVeitaTenant).mockReturnValue('hafnarfjordur')
    const { service, featureFlagService } = createService()
    featureFlagService.getValue.mockRejectedValue(new Error('ConfigCat down'))

    const result = await callMunicipality(service)

    expect(result).toMatchObject({ backend: 'municipalities' })
  })

  it.each([
    { backend: 'veita', veitaTenant: 'hafnarfjordur' },
    { backend: 'municipalities' },
  ])('keeps a pinned route without asking the flag (%j)', async (routing) => {
    const { service, featureFlagService } = createService()
    const stored = { municipalityId: MUNICIPALITY_CODE, ...routing }

    const result = await callMunicipality(service, {
      status: 'success',
      data: stored,
    })

    expect(result).toEqual(stored)
    expect(featureFlagService.getValue).not.toHaveBeenCalled()
    expect(getVeitaTenant).not.toHaveBeenCalled()
  })
})

describe('FinancialAidService.submitAdditionalDocuments', () => {
  const callSubmit = (
    service: FinancialAidService,
    backend: 'veita' | 'municipalities' = 'veita',
  ) =>
    service.submitAdditionalDocuments({
      application: {
        id: 'application-id',
        answers: {
          additionalDocumentsRequest: { requestId: 'request-id' },
          additionalDocuments: {
            files: [{ key: 'a', name: 'leigusamningur.pdf' }],
            comment: 'Hér eru gögnin',
          },
        },
        externalData: {
          nationalRegistry: {
            data: { address: { municipalityCode: MUNICIPALITY_CODE } },
          },
          municipality: { data: { backend, veitaTenant: 'hafnarfjordur' } },
        },
      },
      auth,
    } as never)

  it('sends the documents to Veita with the tenant', async () => {
    const { service, addRequestedDocuments } = createService()
    addRequestedDocuments.mockResolvedValue(undefined)

    const result = await callSubmit(service)

    expect(addRequestedDocuments).toHaveBeenCalledWith({
      addRequestedDocumentsRequest: {
        municipalityCode: MUNICIPALITY_CODE,
        applicationSystemId: 'application-id',
        comment: 'Hér eru gögnin',
        files: [
          {
            presignedUrl: 'https://s3/a',
            type: 'other',
            fileName: 'leigusamningur.pdf',
          },
        ],
      },
      xTenantIdentifier: 'hafnarfjordur',
      xUserPermissions: 'financialaid:write',
    })
    expect(result).toEqual({ requestId: 'request-id', fileCount: 1 })
  })

  it.each([
    [400, 400],
    [500, 500],
    [undefined, 500],
  ])('throws %s from Veita as %s', async (veitaStatus, expected) => {
    const { service, addRequestedDocuments } = createService()
    addRequestedDocuments.mockRejectedValue({ status: veitaStatus })

    await expect(callSubmit(service)).rejects.toMatchObject({
      problem: { status: expected },
    })
  })

  it('refuses to send outside the Veita route', async () => {
    const { service, addRequestedDocuments } = createService()

    await expect(callSubmit(service, 'municipalities')).rejects.toMatchObject({
      problem: { status: 400 },
    })
    expect(addRequestedDocuments).not.toHaveBeenCalled()
  })
})

describe('FinancialAidService.currentApplication', () => {
  const callCurrentApplication = (
    service: FinancialAidService,
    {
      backend = 'veita',
      municipalityCode = MUNICIPALITY_CODE,
    }: { backend?: string; municipalityCode?: string } = {},
  ) =>
    service.currentApplication({
      application: {
        externalData: {
          nationalRegistry: { data: { address: { municipalityCode } } },
          municipality: { data: { backend, veitaTenant: 'hafnarfjordur' } },
        },
      },
      auth,
    } as never)

  it('lets the applicant continue when Veita has no application this period', async () => {
    const { service, hasExistingApplicationInCurrentPeriod } = createService()
    hasExistingApplicationInCurrentPeriod.mockResolvedValue({ data: false })

    await expect(callCurrentApplication(service)).resolves.toBeNull()
    expect(hasExistingApplicationInCurrentPeriod).toHaveBeenCalledWith({
      nationalId: auth.nationalId,
      municipalityCode: MUNICIPALITY_CODE,
      xTenantIdentifier: 'hafnarfjordur',
      xUserPermissions: 'financialaid:write',
    })
  })

  it('blocks the applicant when Veita has an application this period', async () => {
    const { service, hasExistingApplicationInCurrentPeriod } = createService()
    hasExistingApplicationInCurrentPeriod.mockResolvedValue({ data: true })

    await expect(callCurrentApplication(service)).rejects.toMatchObject({
      problem: {
        status: 400,
        errorReason: {
          title: messages.serviceErrors.existingApplication.title,
        },
      },
    })
  })

  it.each([
    ['Veita fails', () => Promise.reject(new Error('Veita down'))],
    ['Veita returns no answer', () => Promise.resolve({})],
  ])('fails closed when %s', async (_, response) => {
    const { service, hasExistingApplicationInCurrentPeriod } = createService()
    hasExistingApplicationInCurrentPeriod.mockImplementation(response)

    await expect(callCurrentApplication(service)).rejects.toMatchObject({
      problem: {
        status: 500,
        errorReason: { title: messages.serviceErrors.veita.title },
      },
    })
  })

  it('fails closed without a municipality code', async () => {
    const { service, hasExistingApplicationInCurrentPeriod } = createService()

    await expect(
      callCurrentApplication(service, { municipalityCode: '' }),
    ).rejects.toMatchObject({ problem: { status: 500 } })
    expect(hasExistingApplicationInCurrentPeriod).not.toHaveBeenCalled()
  })

  it('does not ask Veita on the municipalities route', async () => {
    const {
      service,
      hasExistingApplicationInCurrentPeriod,
      applicationControllerGetCurrentApplication,
    } = createService()
    applicationControllerGetCurrentApplication.mockResolvedValue('existing-id')

    await expect(
      callCurrentApplication(service, { backend: 'municipalities' }),
    ).resolves.toEqual({ currentApplicationId: 'existing-id' })
    expect(hasExistingApplicationInCurrentPeriod).not.toHaveBeenCalled()
  })
})
