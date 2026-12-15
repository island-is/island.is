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
  DefaultEvents,
  defineTemplateApi,
} from '@island.is/application/types'
import type { ApplicationWithAttachments } from '@island.is/application/types'
import { createApplicationTemplate } from '@island.is/application/testing'
import { AUDIT_METADATA_KEY } from '@island.is/nest/audit'
import { z } from 'zod'

import { SdfController } from '../sdf.controller'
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

const dataSchema = z.object({
  name: z.string().min(1),
  nickname: z.string().optional(),
})

const provider = defineTemplateApi({ action: 'restrictedProvider' })

const form = buildForm({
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
            buildDataProviderItem({ provider, title: 'Provider' }),
          ],
        }),
        buildMultiField({
          id: 'page1',
          title: 'Page 1',
          children: [buildTextField({ id: 'name', title: 'Name' })],
        }),
        buildMultiField({
          id: 'page2',
          title: 'Page 2',
          children: [buildTextField({ id: 'nickname', title: 'Nickname' })],
        }),
      ],
    }),
  ],
})

const template = createApplicationTemplate({
  dataSchema,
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
              formLoader: () => Promise.resolve(form),
              read: 'all',
              write: 'all',
              api: [provider],
            },
          ],
        },
        on: { SUBMIT: { target: 'draft' } },
      },
    },
  },
})

const createApplication = (
  answers: Record<string, unknown> = {},
): ApplicationWithAttachments =>
  ({
    id: '00000000-0000-0000-0000-000000000007',
    typeId: ApplicationTypes.EXAMPLE_COMMON_ACTIONS,
    applicant: '111111-3000',
    assignees: [],
    applicantActors: [],
    state: 'draft',
    status: ApplicationStatus.DRAFT,
    answers,
    externalData: {},
    attachments: {},
    created: new Date(),
    modified: new Date(),
    name: 'Audit app',
    institution: 'Test institution',
    progress: 0,
    pruned: false,
  } as unknown as ApplicationWithAttachments)

const buildService = (
  application: ApplicationWithAttachments,
  changeState: Record<string, unknown> = {
    hasError: false,
    hasChanged: true,
    application: { state: 'done' },
  },
) => {
  const audit = jest.fn()
  const applicationService = { update: jest.fn() }
  const applicationActionService = {
    performActionOnApplication: jest.fn().mockResolvedValue({
      hasError: false,
      performed: [provider.actionId],
      updatedApplication: application,
    }),
    performEphemeralActionOnApplication: jest
      .fn()
      .mockResolvedValue({ hasError: false, updatedApplication: application }),
    changeState: jest.fn().mockResolvedValue(changeState),
  }
  const service = new SdfScreenService(
    createLoggerStub() as never,
    applicationService as never,
    {
      findOneByIdAndNationalId: jest.fn().mockResolvedValue(application),
    } as never,
    { createResolver: jest.fn().mockResolvedValue(createResolver()) } as never,
    {} as never,
    applicationActionService as never,
    // Allows every event; the event check has its own tests.
    { validateIncomingEvent: jest.fn() } as never,
    { audit } as never,
  )
  const user = { nationalId: application.applicant } as never
  return { service, audit, applicationService, applicationActionService, user }
}

describe('SdfScreenService audit', () => {
  beforeEach(() => {
    getApplicationTemplateByTypeIdMock.mockResolvedValue(template)
  })

  describe('NEXT_PAGE', () => {
    it('records the answers it changes, by key', async () => {
      const application = createApplication()
      const { service, audit, user } = buildService(application)

      await service.persistAnswersAndAdvance(
        application.id,
        { name: 'Jón Jónsson' },
        'is',
        user,
        'page1',
      )

      expect(audit).toHaveBeenCalledTimes(1)
      expect(audit).toHaveBeenCalledWith({
        auth: user,
        action: 'update',
        resources: application.id,
        meta: { fields: ['name'], screen: 'page1' },
      })
      expect(JSON.stringify(audit.mock.calls)).not.toContain('Jón Jónsson')
    })

    it('records nothing when no answer changed', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, applicationService, user } =
        buildService(application)

      await service.persistAnswersAndAdvance(
        application.id,
        { name: 'Jón', nickname: '' },
        'is',
        user,
        'page1',
      )

      expect(applicationService.update).toHaveBeenCalled()
      expect(audit).not.toHaveBeenCalled()
    })

    it('records nothing when the answers are refused', async () => {
      const application = createApplication()
      const { service, audit, applicationService, user } =
        buildService(application)

      const screen = await service.persistAnswersAndAdvance(
        application.id,
        { name: '' },
        'is',
        user,
        'page1',
      )

      expect(screen.page.errors?.length).toBeGreaterThan(0)
      expect(applicationService.update).not.toHaveBeenCalled()
      expect(audit).not.toHaveBeenCalled()
    })

    it('records the data providers it runs', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, user } = buildService(application)

      await service.persistAnswersAndAdvance(
        application.id,
        {},
        'is',
        user,
        'edp',
      )

      expect(audit).toHaveBeenCalledWith({
        auth: user,
        action: 'updateExternalData',
        resources: application.id,
        meta: { providers: [provider.actionId] },
      })
    })

    it('records a data provider that failed, as run and as failed, and still fails the request', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, applicationActionService, user } =
        buildService(application)
      applicationActionService.performActionOnApplication.mockResolvedValue({
        hasError: true,
        error: 'failed',
        performed: [provider.actionId],
        updatedApplication: {
          ...application,
          externalData: {
            [provider.externalDataId]: { status: 'failure' },
          },
        },
      })

      await expect(
        service.persistAnswersAndAdvance(application.id, {}, 'is', user, 'edp'),
      ).rejects.toThrow('failed')

      expect(audit).toHaveBeenCalledWith({
        auth: user,
        action: 'updateExternalData',
        resources: application.id,
        meta: { providers: [provider.actionId], failed: [provider.actionId] },
      })
    })

    it('records nothing when no data provider ran', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, applicationActionService, user } =
        buildService(application)
      applicationActionService.performActionOnApplication.mockResolvedValue({
        hasError: false,
        performed: [],
        updatedApplication: application,
      })

      await service.persistAnswersAndAdvance(
        application.id,
        {},
        'is',
        user,
        'edp',
      )

      expect(audit).not.toHaveBeenCalled()
    })
  })

  describe('SUBMIT', () => {
    it('records the saved answers and then the state change', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, user } = buildService(application)

      await service.handleSubmit(
        application.id,
        DefaultEvents.SUBMIT,
        { nickname: 'J' },
        'is',
        user,
        'page2',
      )

      expect(audit.mock.calls.map(([record]) => record)).toEqual([
        {
          auth: user,
          action: 'update',
          resources: application.id,
          meta: { fields: ['nickname'], screen: 'page2' },
        },
        {
          auth: user,
          action: 'submitApplication',
          resources: application.id,
          meta: { event: 'SUBMIT', before: 'draft', after: 'done' },
        },
      ])
    })

    it('records only the state change when no answer changed', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, user } = buildService(application)

      await service.handleSubmit(
        application.id,
        DefaultEvents.SUBMIT,
        {},
        'is',
        user,
        'page2',
      )

      expect(
        audit.mock.calls.map(
          ([record]) => (record as { action: string }).action,
        ),
      ).toEqual(['submitApplication'])
    })

    it('records the saved answers but no state change when no transition handled the event', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, user } = buildService(application, {
        hasError: false,
        hasChanged: false,
        hasMatchedTransition: false,
        application: { state: 'draft' },
      })

      await expect(
        service.handleSubmit(
          application.id,
          DefaultEvents.SUBMIT,
          { nickname: 'J' },
          'is',
          user,
          'page2',
        ),
      ).rejects.toMatchObject({ response: { status: 409 } })

      expect(
        audit.mock.calls.map(
          ([record]) => (record as { action: string }).action,
        ),
      ).toEqual(['update'])
    })

    it('records the saved answers when the user is sent back to an earlier screen', async () => {
      const application = createApplication()
      const { service, audit, user } = buildService(application)

      const screen = await service.handleSubmit(
        application.id,
        DefaultEvents.SUBMIT,
        { nickname: 'J' },
        'is',
        user,
        'page2',
      )

      expect(screen.page.id).toBe('page1')
      expect(
        audit.mock.calls.map(
          ([record]) => (record as { action: string }).action,
        ),
      ).toEqual(['update'])
    })
  })

  describe('REFETCH', () => {
    it('records the template APIs it runs, without the answers', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, user } = buildService(application)

      await service.handleRefetch(
        application.id,
        { name: 'Searched for this' },
        [provider.action],
        'is',
        user,
        'page1',
      )

      expect(audit).toHaveBeenCalledTimes(1)
      expect(audit).toHaveBeenCalledWith({
        auth: user,
        action: 'refetch',
        resources: application.id,
        meta: { actions: [provider.actionId], screen: 'page1' },
      })
      expect(JSON.stringify(audit.mock.calls)).not.toContain(
        'Searched for this',
      )
    })

    it('records nothing when no template API ran', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, applicationActionService, user } =
        buildService(application)

      await service.handleRefetch(
        application.id,
        {},
        ['notAnApiOfTheRole'],
        'is',
        user,
        'page1',
      )
      await service.handleRefetch(
        application.id,
        {},
        undefined,
        'is',
        user,
        'page1',
      )

      expect(
        applicationActionService.performEphemeralActionOnApplication,
      ).not.toHaveBeenCalled()
      expect(audit).not.toHaveBeenCalled()
    })

    it('records nothing when a template API fails', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, applicationActionService, user } =
        buildService(application)
      applicationActionService.performEphemeralActionOnApplication.mockResolvedValue(
        { hasError: true, error: 'failed' },
      )

      await expect(
        service.handleRefetch(
          application.id,
          {},
          [provider.action],
          'is',
          user,
          'page1',
        ),
      ).rejects.toThrow()

      expect(audit).not.toHaveBeenCalled()
    })
  })

  describe('actions that save nothing', () => {
    it('records nothing for VALIDATE and PREV_PAGE', async () => {
      const application = createApplication({ name: 'Jón' })
      const { service, audit, user } = buildService(application)

      await service.validateFields(
        application.id,
        { name: 'Jón' },
        ['name'],
        'is',
        user,
        'page1',
      )
      await service.goToPreviousPage(application.id, 'is', user, 'page2')

      expect(audit).not.toHaveBeenCalled()
    })
  })

  describe('GET screen', () => {
    it('is audited by the application it reads', () => {
      const template = Reflect.getMetadata(
        AUDIT_METADATA_KEY,
        SdfController.prototype.getScreen,
      )

      expect(template.resources({ applicationId: 'an-id' })).toBe('an-id')
    })

    it('does not audit the action endpoint as a whole, which does it per action', () => {
      expect(
        Reflect.getMetadata(
          AUDIT_METADATA_KEY,
          SdfController.prototype.executeAction,
        ),
      ).toBeUndefined()
    })
  })
})
