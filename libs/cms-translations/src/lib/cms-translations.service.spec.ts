import { CmsTranslationsService } from './cms-translations.service'

const createService = () => {
  const store = new Map<string, unknown>()
  const cacheManager = {
    get: jest.fn(async (key: string) => store.get(key)),
    set: jest.fn(async (key: string, value: unknown) => {
      store.set(key, value)
    }),
  }
  const contentfulRepository = {
    getLocalizedEntries: jest.fn(),
  }
  const config = { memCacheExpiryMilliseconds: 1000 }
  const service = new CmsTranslationsService(
    contentfulRepository as never,
    config as never,
    cacheManager as never,
  )
  return { service, cacheManager, contentfulRepository }
}

const entries = (strings: Record<string, Record<string, string>>) => ({
  items: [{ fields: { strings } }],
})

describe('CmsTranslationsService.getNamespaceMessages', () => {
  it('fetches from Contentful once for concurrent cold-cache calls', async () => {
    const { service, contentfulRepository } = createService()
    contentfulRepository.getLocalizedEntries.mockResolvedValue(
      entries({ 'is-IS': { a: 'is' }, en: { a: 'en' } }),
    )

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        service.getNamespaceMessages('application.system'),
      ),
    )

    expect(contentfulRepository.getLocalizedEntries).toHaveBeenCalledTimes(1)
    for (const r of results) {
      expect(r).toEqual({
        id: 'application.system',
        is: { a: 'is' },
        en: { a: 'en' },
      })
    }
  })

  it('fetches distinct namespaces separately', async () => {
    const { service, contentfulRepository } = createService()
    contentfulRepository.getLocalizedEntries.mockResolvedValue(
      entries({ 'is-IS': { a: 'is' } }),
    )

    await Promise.all([
      service.getNamespaceMessages('one'),
      service.getNamespaceMessages('two'),
    ])

    expect(contentfulRepository.getLocalizedEntries).toHaveBeenCalledTimes(2)
  })

  it('uses the cache after the first fetch completes', async () => {
    const { service, contentfulRepository } = createService()
    contentfulRepository.getLocalizedEntries.mockResolvedValue(
      entries({ 'is-IS': { a: 'is' } }),
    )

    await service.getNamespaceMessages('ns')
    await service.getNamespaceMessages('ns')

    expect(contentfulRepository.getLocalizedEntries).toHaveBeenCalledTimes(1)
  })

  it('does not cache a failure and retries on the next call', async () => {
    const { service, contentfulRepository, cacheManager } = createService()
    contentfulRepository.getLocalizedEntries
      .mockRejectedValueOnce(new Error('rate limited'))
      .mockResolvedValueOnce(entries({ 'is-IS': { a: 'is' } }))

    const failed = await Promise.allSettled([
      service.getNamespaceMessages('ns'),
      service.getNamespaceMessages('ns'),
    ])

    expect(failed.every((r) => r.status === 'rejected')).toBe(true)
    expect(contentfulRepository.getLocalizedEntries).toHaveBeenCalledTimes(1)
    expect(cacheManager.set).not.toHaveBeenCalled()

    await expect(service.getNamespaceMessages('ns')).resolves.toMatchObject({
      is: { a: 'is' },
    })
    expect(contentfulRepository.getLocalizedEntries).toHaveBeenCalledTimes(2)
  })
})
