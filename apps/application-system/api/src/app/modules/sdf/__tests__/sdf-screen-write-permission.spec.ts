import {
  buildDataProviderItem,
  buildExternalDataProvider,
  buildForm,
  buildMultiField,
  buildSection,
  buildTextField,
  DefaultStateLifeCycle,
} from '@island.is/application/core'
import {
  ApplicationStatus,
  ApplicationTypes,
  defineTemplateApi,
} from '@island.is/application/types'
import type { ApplicationWithAttachments } from '@island.is/application/types'
import { createApplicationTemplate } from '@island.is/application/testing'

import { SdfScreenService } from '../sdf-screen.service'
import { createLoggerStub } from './logger-stub'

// The service tags the trace with the template's code owner, which needs an
// active span; here the callback just runs.
jest.mock('@island.is/infra-tracing', () => ({
  withCodeOwner: (_codeOwner: unknown, callback: () => unknown) => callback(),
}))

const getApplicationTemplateByTypeIdMock = jest.fn()

jest.mock('@island.is/application/template-loader', () => ({
  getApplicationTemplateByTypeId: (...args: unknown[]) =>
    getApplicationTemplateByTypeIdMock(...args),
}))

const createResolver = () => ({
  resolve: (value: unknown) => (typeof value === 'string' ? value : ''),
  format: (message: unknown) =>
    typeof message === 'string'
      ? message
      : (message as { defaultMessage?: string; id?: string })?.defaultMessage ??
        (message as { id?: string })?.id ??
        '',
})

const restrictedApi = defineTemplateApi({ action: 'restrictedProvider' })

const createApplication = (
  overrides: Partial<ApplicationWithAttachments> = {},
): ApplicationWithAttachments =>
  ({
    id: '00000000-0000-0000-0000-000000000003',
    typeId: ApplicationTypes.EXAMPLE_COMMON_ACTIONS,
    applicant: '111111-3000',
    assignees: [],
    applicantActors: [],
    state: 'draft',
    status: ApplicationStatus.DRAFT,
    answers: {},
    externalData: {},
    attachments: {},
    created: new Date(),
    modified: new Date(),
    name: 'Write permission app',
    institution: 'Test institution',
    progress: 0,
    pruned: false,
    ...overrides,
  } as unknown as ApplicationWithAttachments)

const buildService = (
  application: ApplicationWithAttachments,
  applicationService: Record<string, jest.Mock>,
  applicationActionService: Record<string, jest.Mock>,
) =>
  new SdfScreenService(
    createLoggerStub() as never,
    applicationService as never,
    {
      findOneByIdAndNationalId: jest.fn().mockResolvedValue(application),
    } as never,
    { createResolver: jest.fn().mockResolvedValue(createResolver()) } as never,
    {} as never,
    applicationActionService as never,
    {} as never,
    { audit: jest.fn() } as never,
  )

// The template below gives the role an `api: [restrictedApi]` entry —
// enough to run it under the old code, which only checked `api`-list
// membership. The only thing that varies is `write.externalData`.
const createEdpTemplate = (write: 'all' | { externalData: string[] }) =>
  createApplicationTemplate({
    stateMachineConfig: {
      initial: 'draft',
      states: {
        draft: {
          meta: {
            name: 'draft',
            status: 'draft',
            lifecycle: DefaultStateLifeCycle,
            roles: [
              {
                id: 'applicant',
                formLoader: () =>
                  Promise.resolve(
                    buildForm({
                      id: 'form',
                      title: 'Form',
                      children: [
                        buildSection({
                          id: 'section',
                          title: 'Section',
                          children: [
                            buildExternalDataProvider({
                              id: 'edp',
                              title: 'External data',
                              dataProviders: [
                                buildDataProviderItem({
                                  provider: restrictedApi,
                                  title: 'Restricted provider',
                                }),
                              ],
                            }),
                          ],
                        }),
                      ],
                    }),
                  ),
                read: 'all',
                write,
                api: [restrictedApi],
              },
            ],
          },
        },
      },
    },
  })

describe('SdfScreenService — write-permission check on persisting action-run paths', () => {
  describe('persistAnswersAndAdvance (NEXT_PAGE, EXTERNAL_DATA_PROVIDER branch)', () => {
    it('rejects triggering a data provider outside the role’s write.externalData', async () => {
      const application = createApplication()
      getApplicationTemplateByTypeIdMock.mockResolvedValue(
        createEdpTemplate({ externalData: ['someOtherProvider'] }),
      )

      const applicationService = { update: jest.fn() }
      const applicationActionService = {
        performActionOnApplication: jest.fn(),
      }
      const service = buildService(
        application,
        applicationService,
        applicationActionService,
      )

      await expect(
        service.persistAnswersAndAdvance(
          application.id,
          {},
          'is',
          { nationalId: application.applicant } as never,
          'edp',
        ),
      ).rejects.toThrow()

      expect(
        applicationActionService.performActionOnApplication,
      ).not.toHaveBeenCalled()
      expect(applicationService.update).not.toHaveBeenCalled()
    })

    it('allows it when the role has write access to the provider', async () => {
      const application = createApplication()
      getApplicationTemplateByTypeIdMock.mockResolvedValue(
        createEdpTemplate({ externalData: ['restrictedProvider'] }),
      )

      const applicationService = { update: jest.fn() }
      const applicationActionService = {
        performActionOnApplication: jest
          .fn()
          .mockResolvedValue({ hasError: false }),
      }
      const service = buildService(
        application,
        applicationService,
        applicationActionService,
      )

      await service.persistAnswersAndAdvance(
        application.id,
        {},
        'is',
        { nationalId: application.applicant } as never,
        'edp',
      )

      expect(
        applicationActionService.performActionOnApplication,
      ).toHaveBeenCalled()
    })

    it('allows it when the role has write: "all"', async () => {
      const application = createApplication()
      getApplicationTemplateByTypeIdMock.mockResolvedValue(
        createEdpTemplate('all'),
      )

      const applicationService = { update: jest.fn() }
      const applicationActionService = {
        performActionOnApplication: jest
          .fn()
          .mockResolvedValue({ hasError: false }),
      }
      const service = buildService(
        application,
        applicationService,
        applicationActionService,
      )

      await service.persistAnswersAndAdvance(
        application.id,
        {},
        'is',
        { nationalId: application.applicant } as never,
        'edp',
      )

      expect(
        applicationActionService.performActionOnApplication,
      ).toHaveBeenCalled()
    })
  })
})
