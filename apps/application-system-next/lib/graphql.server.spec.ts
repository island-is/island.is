/**
 * @jest-environment node
 */

// Server-side fetches run where there is no `window`. This spec uses the node
// environment so that is the real situation, rather than a jsdom `window` that
// has been removed.
import { fetchScreen } from './graphql'

describe('graphql SDF server-side fetches', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('sends server-side screen fetches to the internal API, with no credentials', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          data: {
            applicationSdfScreen: {
              applicationId: 'app-1',
              locale: 'is',
              header: { title: 'Title' },
              stepper: {
                sections: [],
                activeSectionIndex: 0,
                activeSubSectionIndex: 0,
              },
              page: {
                id: 'page-1',
                index: 0,
                sectionIndex: 0,
                subSectionIndex: 0,
                components: [],
                errors: [],
              },
              footer: {
                buttons: [],
                canGoBack: false,
              },
            },
          },
        }),
    } as Response)
    ;(
      globalThis as typeof globalThis & {
        fetch: typeof fetch
      }
    ).fetch = fetchMock as typeof fetch

    await fetchScreen('app-1', undefined, 'is')

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/graphql\?op=ApplicationSdfScreen$/),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    // Not the browser's path through the BFF.
    expect(fetchMock.mock.calls[0][0]).not.toContain('/bff/')
  })
})
