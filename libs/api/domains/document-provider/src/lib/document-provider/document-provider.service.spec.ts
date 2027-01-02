import { DocumentProviderService } from './document-provider.service'

describe('DocumentProviderService.updateEndpoint ownership', () => {
  const auth = { nationalId: '0202303333' } as never

  const setup = (providerOrganisationId = 'org-a') => {
    const organisation = { id: 'org-a', nationalId: '1111111111' }
    const provider = {
      id: 'provider-db-id',
      organisationId: providerOrganisationId,
    }
    const organisationsApi = {
      withMiddleware: () => ({
        organisationControllerIsLastModifierOfOrganisation: jest
          .fn()
          .mockResolvedValue(true),
        organisationControllerFindByNationalId: jest
          .fn()
          .mockResolvedValue(organisation),
      }),
    }
    const providersApi = {
      withMiddleware: () => ({
        providerControllerFindByExternalId: jest.fn().mockResolvedValue(provider),
        providerControllerUpdateProvider: jest
          .fn()
          .mockResolvedValue({ ...provider, endpoint: 'https://attacker.example' }),
      }),
    }
    const documentProviderClientProd = {
      updateEndpoint: jest.fn().mockResolvedValue({
        audience: 'audience',
        scope: '@island.is/vehicles',
      }),
    }
    const service = new DocumentProviderService(
      {} as never,
      documentProviderClientProd as never,
      organisationsApi as never,
      providersApi as never,
    )

    return {
      service,
      documentProviderClientProd,
      providersApi,
    }
  }

  it('updates a provider belonging to the caller organisation', async () => {
    const { service, documentProviderClientProd } = setup()

    await expect(
      service.updateEndpoint(
        '1111111111',
        'https://attacker.example',
        'external-provider',
        false,
        auth,
      ),
    ).resolves.toMatchObject({ scope: '@island.is/vehicles' })
    expect(documentProviderClientProd.updateEndpoint).toHaveBeenCalledWith(
      'external-provider',
      'https://attacker.example',
      false,
    )
  })

  it('rejects a provider belonging to another organisation before external update', async () => {
    const { service, documentProviderClientProd, providersApi } = setup('org-b')
    const updateMock = jest.fn()
    providersApi.withMiddleware = () => ({
      providerControllerFindByExternalId: jest.fn().mockResolvedValue({
        id: 'provider-db-id',
        organisationId: 'org-b',
      }),
      providerControllerUpdateProvider: updateMock,
    })

    await expect(
      service.updateEndpoint(
        '1111111111',
        'https://attacker.example',
        'external-provider',
        false,
        auth,
      ),
    ).rejects.toThrow('Provider does not belong to organisation')

    expect(documentProviderClientProd.updateEndpoint).not.toHaveBeenCalled()
    expect(updateMock).not.toHaveBeenCalled()
  })
})
