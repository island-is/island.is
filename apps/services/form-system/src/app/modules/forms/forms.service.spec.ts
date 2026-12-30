import { AssetTypes, FamilyTypes } from '@island.is/form-system/enums'
import {
  ApplicantTypesEnum,
  ApplicationStatus,
  FieldTypesEnum,
  FormStatus,
  ListTypesEnum,
  RegistrationParticipantStatus,
  SectionTypes,
} from '@island.is/form-system/shared'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { randomUUID } from 'crypto'
import {
  DataTypes,
  literal,
  Model,
  Op,
  Transaction,
  UniqueConstraintError,
} from 'sequelize'
import { Sequelize } from 'sequelize-typescript'
import {
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common'

import { FormsService } from './forms.service'
import { Form } from './models/form.model'
import { UpdateFormDto } from './models/dto/updateForm.dto'
import { ApplicationJsonDto } from '../applications/models/dto/application.json.dto'
import { User } from '@island.is/auth-nest-tools'
import { ListTypes } from '../../dataTypes/listTypes/listType.model'
import { Application } from '../applications/models/application.model'
import { Value } from '../applications/models/value.model'
import { FileService } from '../file/file.service'

describe('FormsService list permissions', () => {
  it('includes common lists once and only permitted non-common lists', async () => {
    const commonLists = [...ListTypes]
    const permittedList = {
      ...commonLists[0],
      id: 'permitted-list',
      isCommon: false,
    }
    const unpermittedList = {
      ...permittedList,
      id: 'unpermitted-list',
    }
    const service = Object.assign(Object.create(FormsService.prototype), {
      organizationModel: {
        findByPk: jest.fn().mockResolvedValue({
          organizationPermissions: [
            { permission: ListTypesEnum.CURRENCIES },
            { permission: ListTypesEnum.ORGANIZATIONS },
            { permission: permittedList.id },
          ],
        }),
      },
    }) as FormsService
    ListTypes.push(permittedList, unpermittedList)

    try {
      const result = await service['getListTypes']('organization')

      expect(result).toEqual([...commonLists, permittedList])
    } finally {
      ListTypes.splice(commonLists.length)
    }
  })
})

it('provides default FILE settings in the field-type options', async () => {
  const service = Object.assign(Object.create(FormsService.prototype), {
    organizationModel: {
      findByPk: jest.fn().mockResolvedValue(null),
    },
  }) as FormsService

  const fieldTypes = await service['getFieldTypes']('organization')

  expect(
    fieldTypes.find((fieldType) => fieldType.id === FieldTypesEnum.FILE)
      ?.fieldSettings,
  ).toMatchObject({
    maxFiles: 1,
    fileTypes: '.pdf',
    fileMaxSize: 10485760,
  })
})

describe('FormsService form creation', () => {
  it('saves bilingual confirmation page copy for a new form', async () => {
    const user: User = {
      nationalId: 'owner',
      scope: [],
      authorization: '',
      client: '',
    }
    const create = jest.fn().mockResolvedValue({ id: 'new-form' })
    const service = Object.assign(Object.create(FormsService.prototype), {
      organizationModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'organization' }),
      },
      formModel: { create },
      createFormTemplate: jest.fn(),
      findById: jest.fn().mockResolvedValue({ id: 'new-form' }),
      buildFormResponse: jest.fn().mockResolvedValue({}),
    }) as FormsService

    await service.create(user, user.nationalId)

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        sectionInfo: {
          title: { is: 'Staðfesting á umsókn', en: 'Application confirmation' },
          confirmationHeader: {
            is: 'Umsókn móttekin',
            en: 'Application received',
          },
          confirmationText: {
            is: 'Umsókn þín hefur verið móttekin og verður skoðuð.',
            en: 'Your application has been received and will be reviewed.',
          },
          additionalInfo: [
            {
              is: 'Við munum fara yfir umsókn þína.',
              en: 'We will review your application.',
            },
            {
              is: 'Við verðum í sambandi ef okkur vantar frekari upplýsingar.',
              en: 'We will get in touch if we need further information.',
            },
          ],
          additionalPremises: [],
        },
      }),
    )
  })
})

describe('FormsService form list', () => {
  it('selects and returns only list metadata, including the original form ID for revisions', async () => {
    const user = { nationalId: 'owner', scope: [] } as unknown as User
    const listItem = {
      id: 'revision',
      name: { is: 'Form', en: 'Form' },
      slug: 'form-i-breytingu',
      modified: new Date('2026-11-26T09:00:00Z'),
      status: FormStatus.PUBLISHED_BEING_CHANGED,
      submissionServiceUrl: 'zendesk',
      isInaccessible: false,
      lastModifiedBy: 'Editor',
      derivedFrom: 'original-form',
    }
    const findAll = jest.fn().mockResolvedValue([
      {
        ...listItem,
        sectionInfo: { confirmationText: { is: 'Large confirmation text' } },
        dependencies: [{ parentProp: 'field' }],
        delegations: ['delegation'],
        zendeskBrandId: 'brand',
      },
    ])
    const service = Object.assign(Object.create(FormsService.prototype), {
      organizationModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'organization' }),
        findAll: jest.fn().mockResolvedValue([]),
      },
      formModel: {
        findAll,
      },
    }) as FormsService

    const result = await service.findAll(user, user.nationalId)

    expect(result.forms).toEqual([listItem])
    expect(findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        attributes: Object.keys(listItem),
        order: [['modified', 'DESC']],
      }),
    )
  })
})

describe('FormsService global form totals', () => {
  const user: User = {
    nationalId: 'owner',
    scope: [AdminPortalScope.formSystem],
    authorization: '',
    client: '',
  }

  it('counts active forms across organizations and returns zero for a missing status', async () => {
    const count = jest.fn().mockResolvedValue([
      { status: FormStatus.PUBLISHED, count: 12 },
      { status: FormStatus.PUBLISHED_BEING_CHANGED, count: 3 },
    ])
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel: { count },
    }) as FormsService

    await expect(
      service.getStatusTotals({
        ...user,
        scope: [...user.scope, AdminPortalScope.formSystemAdmin],
      }),
    ).resolves.toEqual({
      published: 12,
      inDevelopment: 0,
      publishedBeingChanged: 3,
    })
    expect(count).toHaveBeenCalledWith({
      group: ['status'],
      where: {
        status: [
          FormStatus.PUBLISHED,
          FormStatus.IN_DEVELOPMENT,
          FormStatus.PUBLISHED_BEING_CHANGED,
        ],
      },
    })
  })

  it('rejects organization users before querying any totals', async () => {
    const count = jest.fn()
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel: { count },
    }) as FormsService

    await expect(service.getStatusTotals(user)).rejects.toThrow(
      ForbiddenException,
    )
    expect(count).not.toHaveBeenCalled()
  })
})

describe('FormsService form response', () => {
  it('preserves the original form ID for newly created revisions', async () => {
    const service = Object.assign(Object.create(FormsService.prototype), {
      organizationModel: {
        findByPk: jest.fn().mockResolvedValue(null),
      },
    }) as FormsService
    const revision = Object.assign(Object.create(Form.prototype), {
      id: 'revision',
      organizationId: 'organization',
      derivedFrom: 'original-form',
      status: FormStatus.PUBLISHED_BEING_CHANGED,
    }) as Form

    const result = await service['setArrays'](revision)

    expect(result).toEqual(
      expect.objectContaining({
        id: revision.id,
        derivedFrom: revision.derivedFrom,
      }),
    )
  })
})

describe.each(['archive', 'publish replacement'])(
  'FormsService archive retention when using %s',
  (action) => {
    const setup = () => {
      const user = { nationalId: 'owner', scope: [] } as unknown as User
      const transaction = { id: 'transaction' }
      const form = {
        id: 'published-form-id',
        organizationNationalId: user.nationalId,
        status: FormStatus.PUBLISHED,
        beenPublished: true,
        slug: 'form',
        reload: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockResolvedValue(undefined),
      }
      const replacement = {
        ...form,
        id: 'replacement-form-id',
        derivedFrom: form.id,
        status: FormStatus.PUBLISHED_BEING_CHANGED,
        beenPublished: false,
        reload: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockResolvedValue(undefined),
        destroy: jest.fn().mockResolvedValue(undefined),
      }
      const applications = [
        { formId: form.id, status: ApplicationStatus.DRAFT, isTest: false },
        { formId: form.id, status: ApplicationStatus.DRAFT, isTest: true },
        { formId: form.id, status: ApplicationStatus.COMPLETED, isTest: false },
        {
          formId: 'other-form-id',
          status: ApplicationStatus.DRAFT,
          isTest: false,
        },
      ].map((application, index) => ({
        ...application,
        id: `application-${index}`,
        values: [
          {
            id: `value-${index}`,
            fieldType: FieldTypesEnum.FILE,
            json: { s3Key: [`file-${index}`] },
          },
        ],
        destroy: jest.fn().mockResolvedValue(undefined),
      }))
      const applicationModel = {
        findAll: jest.fn(
          async ({ where }: { where: { formId: string; status?: string } }) =>
            applications.filter(
              (application) =>
                application.formId === where.formId &&
                (!where.status || application.status === where.status),
            ),
        ),
      }
      const fileService = {
        deleteFile: jest.fn().mockResolvedValue(undefined),
        removeFileReference: jest.fn().mockResolvedValue(undefined),
        deleteFileFromStorage: jest.fn().mockResolvedValue(undefined),
      }
      const applicationEventModel = {
        destroy: jest.fn().mockResolvedValue(1),
      }
      const commit = jest.fn().mockResolvedValue(undefined)
      const findRevisions = jest.fn().mockResolvedValue([])
      const service = Object.assign(Object.create(FormsService.prototype), {
        formModel: {
          findAll: findRevisions,
          findByPk: jest.fn(async (id) =>
            id === replacement.id ? replacement : form,
          ),
        },
        applicationModel,
        applicationEventModel,
        fileService,
        logger: { debug: jest.fn() },
        sequelize: {
          transaction: jest.fn(async (...args) => {
            const result = await args[args.length - 1](transaction)
            // Only write transactions are opened without options; reads use a snapshot.
            if (args.length === 1) await commit()
            return result
          }),
        },
        validateZendeskSettingsForPublish: jest
          .fn()
          .mockResolvedValue(undefined),
        copyForm: jest.fn().mockResolvedValue(replacement),
        buildFormResponse: jest.fn().mockResolvedValue({}),
      }) as FormsService
      const updateStatus = () =>
        service.updateStatus(
          user,
          action === 'archive' ? form.id : replacement.id,
          {
            newStatus:
              action === 'archive' ? FormStatus.ARCHIVED : FormStatus.PUBLISHED,
          },
        )

      return {
        updateStatus,
        form,
        replacement,
        transaction,
        applications,
        applicationModel,
        applicationEventModel,
        fileService,
        commit,
        findRevisions,
      }
    }

    if (action === 'archive') {
      it('collects revision file keys before deleting applications and removes stored files only after commit', async () => {
        const {
          updateStatus,
          form,
          replacement,
          findRevisions,
          transaction,
          commit,
          applications,
          applicationModel,
          applicationEventModel,
          fileService,
        } = setup()
        const secondRevision = {
          ...replacement,
          id: 'second-revision',
          destroy: jest.fn().mockResolvedValue(undefined),
        }
        findRevisions.mockResolvedValueOnce([replacement, secondRevision])
        const revisionApplications = [
          replacement.id,
          replacement.id,
          secondRevision.id,
        ].map((formId, index) => ({
          ...applications[index],
          id: `revision-application-${index}`,
          formId,
          status:
            index === 0 ? ApplicationStatus.DRAFT : ApplicationStatus.COMPLETED,
          isTest: index === 1,
          destroy: jest.fn().mockResolvedValue(undefined),
          values: [
            {
              id: `revision-value-${index}`,
              fieldType: FieldTypesEnum.FILE,
              json: { s3Key: [`revision-file-${index}`] },
            },
          ],
        }))
        applications.push(...revisionApplications)
        replacement.destroy.mockImplementationOnce(async () => {
          for (const application of revisionApplications) {
            if (application.formId === replacement.id) application.values = []
          }
        })

        await updateStatus()

        expect(findRevisions).toHaveBeenCalledWith({
          where: {
            derivedFrom: form.id,
            status: FormStatus.PUBLISHED_BEING_CHANGED,
          },
          transaction,
        })
        for (const revision of [replacement, secondRevision]) {
          expect(applicationModel.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
              where: { formId: revision.id },
              transaction,
            }),
          )
          expect(revision.destroy).toHaveBeenCalledWith({ transaction })
          expect(revision.destroy.mock.invocationCallOrder[0]).toBeLessThan(
            commit.mock.invocationCallOrder[0],
          )
        }
        for (const index of [0, 1, 2]) {
          const application = revisionApplications[index]
          const revision =
            application.formId === replacement.id ? replacement : secondRevision
          expect(applicationEventModel.destroy).toHaveBeenNthCalledWith(
            index + 1,
            {
              where: { applicationId: application.id },
              transaction,
            },
          )
          expect(application.destroy).toHaveBeenCalledWith({ transaction })
          expect(
            applicationEventModel.destroy.mock.invocationCallOrder[index],
          ).toBeLessThan(application.destroy.mock.invocationCallOrder[0])
          expect(application.destroy.mock.invocationCallOrder[0]).toBeLessThan(
            revision.destroy.mock.invocationCallOrder[0],
          )
          expect(fileService.deleteFileFromStorage).toHaveBeenCalledWith(
            `revision-file-${index}`,
          )
          expect(
            fileService.deleteFileFromStorage.mock.invocationCallOrder[index],
          ).toBeGreaterThan(commit.mock.invocationCallOrder[0])
          expect(fileService.removeFileReference).toHaveBeenNthCalledWith(
            index + 1,
            `revision-file-${index}`,
            `revision-value-${index}`,
            transaction,
          )
          expect(
            fileService.removeFileReference.mock.invocationCallOrder[index],
          ).toBeLessThan(application.destroy.mock.invocationCallOrder[0])
        }
        expect(applicationEventModel.destroy).toHaveBeenCalledTimes(5)
        for (const application of applications.slice(2, 4)) {
          expect(application.destroy).not.toHaveBeenCalled()
        }
        expect(fileService.deleteFileFromStorage).toHaveBeenCalledTimes(5)
        expect(form.status).toBe(FormStatus.ARCHIVED)
        expect(form.save).toHaveBeenCalledWith({ transaction })
        expect(commit).toHaveBeenCalledTimes(1)
      })

      it.each(['events', 'application'])(
        'does not commit unpublishing if revision %s deletion fails',
        async (failure) => {
          const {
            updateStatus,
            form,
            replacement,
            findRevisions,
            applications,
            applicationEventModel,
            commit,
            fileService,
          } = setup()
          const application = {
            ...applications[0],
            id: 'revision-application',
            formId: replacement.id,
            destroy: jest.fn().mockResolvedValue(undefined),
          }
          applications.push(application)
          findRevisions.mockResolvedValueOnce([replacement])
          const operation =
            failure === 'events'
              ? applicationEventModel.destroy
              : application.destroy
          operation.mockRejectedValueOnce(new Error('Deletion failed'))

          await expect(updateStatus()).rejects.toThrow('Deletion failed')

          if (failure === 'events') {
            expect(application.destroy).not.toHaveBeenCalled()
          }
          expect(replacement.destroy).not.toHaveBeenCalled()
          expect(form.save).not.toHaveBeenCalled()
          expect(commit).not.toHaveBeenCalled()
          expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
        },
      )

      it('does not unpublish if deleting the derived revision fails', async () => {
        const {
          updateStatus,
          form,
          replacement,
          findRevisions,
          commit,
          applications,
          fileService,
        } = setup()
        findRevisions.mockResolvedValueOnce([replacement])
        applications.push({
          ...applications[0],
          id: 'revision-application',
          formId: replacement.id,
        })
        replacement.destroy.mockRejectedValueOnce(new Error('Deletion failed'))

        await expect(updateStatus()).rejects.toThrow('Deletion failed')

        expect(form.save).not.toHaveBeenCalled()
        expect(commit).not.toHaveBeenCalled()
        expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
        expect(applications[0].values[0].json.s3Key).toEqual(['file-0'])
      })

      it('surfaces revision storage deletion failures only after committing database cleanup', async () => {
        const {
          updateStatus,
          form,
          replacement,
          applications,
          findRevisions,
          commit,
          fileService,
        } = setup()
        const application = {
          ...applications[0],
          id: 'revision-application',
          formId: replacement.id,
          destroy: jest.fn().mockResolvedValue(undefined),
          values: [
            {
              id: 'revision-value',
              fieldType: FieldTypesEnum.FILE,
              json: { s3Key: ['revision-file-1', 'revision-file-2'] },
            },
          ],
        }
        applications.push(application)
        findRevisions.mockResolvedValue([replacement])
        fileService.deleteFileFromStorage
          .mockResolvedValueOnce(undefined)
          .mockRejectedValueOnce(new Error('File deletion failed'))

        await expect(updateStatus()).rejects.toThrow('File deletion failed')

        expect(form.status).toBe(FormStatus.ARCHIVED)
        expect(form.save).toHaveBeenCalled()
        expect(application.destroy).toHaveBeenCalled()
        expect(replacement.destroy).toHaveBeenCalled()
        expect(commit).toHaveBeenCalledTimes(1)
        for (const key of ['revision-file-1', 'revision-file-2']) {
          expect(
            fileService.deleteFileFromStorage.mock.calls.filter(
              ([deletedKey]) => deletedKey === key,
            ),
          ).toHaveLength(1)
        }
        for (const order of fileService.deleteFileFromStorage.mock
          .invocationCallOrder) {
          expect(order).toBeGreaterThan(commit.mock.invocationCallOrder[0])
        }
        expect(applications[2].destroy).not.toHaveBeenCalled()
      })
    }

    it('deletes draft applications, events and files while preserving non-drafts on the archived form', async () => {
      const {
        updateStatus,
        form,
        replacement,
        transaction,
        applications,
        applicationModel,
        applicationEventModel,
        fileService,
        commit,
      } = setup()

      await updateStatus()

      expect(form.reload).toHaveBeenCalledWith({
        transaction,
        lock: Transaction.LOCK.UPDATE,
      })
      expect(form.reload.mock.invocationCallOrder[0]).toBeLessThan(
        applicationModel.findAll.mock.invocationCallOrder[0],
      )
      if (action === 'publish replacement') {
        expect(replacement.reload).toHaveBeenCalledWith({
          transaction,
          lock: Transaction.LOCK.UPDATE,
        })
        expect(replacement.reload.mock.invocationCallOrder[0]).toBeLessThan(
          applicationModel.findAll.mock.invocationCallOrder[0],
        )
      }
      expect(applicationModel.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { formId: form.id, status: ApplicationStatus.DRAFT },
          transaction,
          lock: Transaction.LOCK.UPDATE,
          include: [
            expect.objectContaining({
              as: 'values',
              separate: true,
              where: { fieldType: FieldTypesEnum.FILE },
              required: false,
            }),
          ],
        }),
      )
      for (const index of [0, 1]) {
        const application = applications[index]
        expect(applicationEventModel.destroy).toHaveBeenNthCalledWith(
          index + 1,
          { where: { applicationId: application.id }, transaction },
        )
        expect(application.destroy).toHaveBeenCalledWith({ transaction })
        expect(
          applicationEventModel.destroy.mock.invocationCallOrder[index],
        ).toBeLessThan(application.destroy.mock.invocationCallOrder[0])
        expect(fileService.deleteFileFromStorage).toHaveBeenCalledWith(
          `file-${index}`,
        )
      }
      for (const application of applications.slice(2)) {
        expect(application.destroy).not.toHaveBeenCalled()
      }
      expect(applicationEventModel.destroy).toHaveBeenCalledTimes(2)
      expect(fileService.deleteFileFromStorage).toHaveBeenCalledTimes(2)
      expect(fileService.removeFileReference).toHaveBeenCalledWith(
        'file-0',
        'value-0',
        transaction,
      )
      expect(fileService.removeFileReference).toHaveBeenCalledWith(
        'file-1',
        'value-1',
        transaction,
      )
      expect(form.status).toBe(FormStatus.ARCHIVED)
      expect(form.save).toHaveBeenCalledWith({ transaction })
      expect(fileService.deleteFile).not.toHaveBeenCalled()
      for (const order of fileService.removeFileReference.mock
        .invocationCallOrder) {
        expect(order).toBeLessThan(commit.mock.invocationCallOrder[0])
      }
      for (const order of fileService.deleteFileFromStorage.mock
        .invocationCallOrder) {
        expect(order).toBeGreaterThan(commit.mock.invocationCallOrder[0])
      }
    })

    it('does not delete drafts or stored files if deleting draft events fails', async () => {
      const {
        updateStatus,
        form,
        applications,
        applicationEventModel,
        fileService,
        commit,
      } = setup()
      applicationEventModel.destroy.mockRejectedValueOnce(
        new Error('Event deletion failed'),
      )

      await expect(updateStatus()).rejects.toThrow()

      expect(applications[0].destroy).not.toHaveBeenCalled()
      expect(form.save).not.toHaveBeenCalled()
      expect(commit).not.toHaveBeenCalled()
      expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
    })

    it('surfaces draft storage deletion failures after database cleanup has committed', async () => {
      const { updateStatus, form, applications, fileService, commit } = setup()
      fileService.deleteFileFromStorage.mockRejectedValueOnce(
        new Error('File deletion failed'),
      )

      await expect(updateStatus()).rejects.toThrow()

      expect(form.status).toBe(FormStatus.ARCHIVED)
      expect(applications[0].destroy).toHaveBeenCalled()
      expect(applications[2].destroy).not.toHaveBeenCalled()
      expect(commit).toHaveBeenCalledTimes(1)
      for (const order of fileService.deleteFileFromStorage.mock
        .invocationCallOrder) {
        expect(order).toBeGreaterThan(commit.mock.invocationCallOrder[0])
      }
    })

    it('rechecks the form status under the lock before archiving', async () => {
      const { updateStatus, form, applicationModel } = setup()
      form.reload.mockImplementationOnce(async () => {
        form.status = FormStatus.ARCHIVED
      })

      await expect(updateStatus()).rejects.toThrow()

      expect(applicationModel.findAll).not.toHaveBeenCalled()
      expect(form.save).not.toHaveBeenCalled()
    })

    it.each(['save', 'commit'])(
      'does not delete stored objects if archiving fails during %s',
      async (failure) => {
        const {
          updateStatus,
          form,
          replacement,
          findRevisions,
          commit,
          applications,
          fileService,
        } = setup()
        applications.push({
          ...applications[0],
          id: 'revision-application',
          formId: replacement.id,
          values: [
            {
              id: 'revision-value',
              fieldType: FieldTypesEnum.FILE,
              json: { s3Key: ['revision-file'] },
            },
          ],
        })
        if (action === 'archive') {
          findRevisions.mockResolvedValueOnce([replacement])
        }
        const operation = failure === 'save' ? form.save : commit
        operation.mockRejectedValue(new Error('Transaction failed'))

        await expect(updateStatus()).rejects.toThrow()

        expect(fileService.removeFileReference).toHaveBeenCalledWith(
          'revision-file',
          'revision-value',
          expect.anything(),
        )
        expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
      },
    )
  },
)

describe.each(['publishing development', 'deleting test applications'])(
  'FormsService transactional file cleanup when %s',
  (action) => {
    const setup = () => {
      const transaction = { id: 'transaction' }
      const commit = jest.fn().mockResolvedValue(undefined)
      const form = Object.assign(Object.create(Form.prototype) as Form, {
        status: FormStatus.IN_DEVELOPMENT,
        beenPublished: false,
        isInaccessible: true,
        save: jest.fn().mockResolvedValue(undefined),
      })
      const application = {
        id: 'application',
        values: [
          {
            id: 'value',
            fieldType: FieldTypesEnum.FILE,
            json: { s3Key: ['first-key', 'second-key'] },
          },
        ],
        destroy: jest.fn().mockResolvedValue(undefined),
      }
      application.destroy.mockImplementation(async () => {
        application.values = []
      })
      const applicationModel = {
        findAll: jest.fn().mockResolvedValue([application]),
      }
      const applicationEventModel = {
        destroy: jest.fn().mockResolvedValue(1),
      }
      const fileService = {
        removeFileReference: jest.fn().mockResolvedValue(undefined),
        deleteFileFromStorage: jest.fn().mockResolvedValue(undefined),
      }
      const service = Object.assign(Object.create(FormsService.prototype), {
        applicationModel,
        applicationEventModel,
        fileService,
        logger: { debug: jest.fn() },
        sequelize: {
          transaction: jest.fn(async (...args) => {
            const result = await args[args.length - 1](transaction)
            // Only write transactions are opened without options; reads use a snapshot.
            if (args.length === 1) await commit()
            return result
          }),
        },
      }) as FormsService
      const run = () =>
        action === 'publishing development'
          ? service['publishFormInDevelopment']('form', form)
          : service['deleteApplications']('form')
      return {
        run,
        transaction,
        commit,
        form,
        application,
        applicationModel,
        applicationEventModel,
        fileService,
      }
    }

    it('clears references transactionally and deletes captured files only after commit', async () => {
      const {
        run,
        transaction,
        commit,
        form,
        application,
        applicationModel,
        applicationEventModel,
        fileService,
      } = setup()

      await run()

      expect(applicationModel.findAll).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            formId: 'form',
            ...(action === 'deleting test applications' && { isTest: true }),
          },
          transaction,
        }),
      )
      for (const [index, key] of ['first-key', 'second-key'].entries()) {
        expect(fileService.removeFileReference).toHaveBeenNthCalledWith(
          index + 1,
          key,
          'value',
          transaction,
        )
        expect(
          fileService.removeFileReference.mock.invocationCallOrder[index],
        ).toBeLessThan(application.destroy.mock.invocationCallOrder[0])
        expect(fileService.deleteFileFromStorage).toHaveBeenCalledWith(key)
        expect(
          fileService.deleteFileFromStorage.mock.invocationCallOrder[index],
        ).toBeGreaterThan(commit.mock.invocationCallOrder[0])
      }
      expect(application.destroy).toHaveBeenCalledWith({ transaction })
      expect(application.destroy.mock.invocationCallOrder[0]).toBeLessThan(
        commit.mock.invocationCallOrder[0],
      )
      if (action === 'publishing development') {
        expect(applicationEventModel.destroy).toHaveBeenCalledWith({
          where: { applicationId: application.id },
          transaction,
        })
        expect(
          applicationEventModel.destroy.mock.invocationCallOrder[0],
        ).toBeLessThan(application.destroy.mock.invocationCallOrder[0])
        expect(form.save).toHaveBeenCalledWith({ transaction })
        expect(form.status).toBe(FormStatus.PUBLISHED)
        expect(form.beenPublished).toBe(true)
        expect(form.isInaccessible).toBe(false)
      }
    })

    it.each([
      'references',
      'application',
      'commit',
      ...(action === 'publishing development' ? ['save'] : []),
    ])('leaves stored files intact when %s fails', async (failure) => {
      const { run, form, application, fileService, commit } = setup()
      const operation =
        failure === 'references'
          ? fileService.removeFileReference
          : failure === 'application'
          ? application.destroy
          : failure === 'save'
          ? form.save
          : commit
      operation.mockRejectedValueOnce(new Error('Transaction failed'))

      await expect(run()).rejects.toThrow()

      expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
    })

    it('reports post-commit storage failure without undoing database cleanup', async () => {
      const { run, application, fileService, commit } = setup()
      const error = new Error('Storage unavailable')
      fileService.deleteFileFromStorage.mockRejectedValueOnce(error)

      const result = run()
      if (action === 'publishing development') {
        await expect(result).rejects.toBe(error)
      } else {
        await expect(result).rejects.toBeInstanceOf(
          InternalServerErrorException,
        )
        await expect(result).rejects.toThrow(
          "Unexpected error deleting applications for form 'form'.",
        )
      }

      expect(fileService.deleteFileFromStorage.mock.calls).toEqual([
        ['first-key'],
        ['second-key'],
      ])
      expect(application.destroy).toHaveBeenCalled()
      expect(commit).toHaveBeenCalledTimes(1)
      for (const order of fileService.deleteFileFromStorage.mock
        .invocationCallOrder) {
        expect(order).toBeGreaterThan(commit.mock.invocationCallOrder[0])
      }
    })
  },
)

describe('FormsService file reference rollback', () => {
  it('rolls back persisted file references after a real save failure', async () => {
    const sequelize = new Sequelize({
      dialect: 'sqlite',
      storage: ':memory:',
      logging: false,
      repositoryMode: true,
      models: [Value],
    })
    try {
      const valueModel = sequelize.getRepository(Value)
      await valueModel.sync()
      const value = valueModel.build()
      Object.assign(value, {
        fieldId: randomUUID(),
        applicationId: randomUUID(),
        fieldType: FieldTypesEnum.FILE,
        json: { s3Key: ['file-key', 'second-key'] },
      })
      await value.save()
      const save = jest.spyOn(valueModel.prototype, 'save')
      const deleteObject = jest.fn().mockResolvedValue(true)
      const fileService = Object.assign(Object.create(FileService.prototype), {
        config: { bucket: 'bucket' },
        s3Service: { deleteObject },
        valueModel,
        logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn() },
      }) as FileService
      const service = Object.assign(Object.create(FormsService.prototype), {
        fileService,
        logger: { debug: jest.fn() },
      }) as FormsService
      const application = Object.assign(Object.create(Application.prototype), {
        values: [value],
      }) as Application
      let cleanupTransaction: Transaction | undefined

      await expect(
        sequelize.transaction(async (transaction) => {
          cleanupTransaction = transaction
          const keys = await service['collectApplicationFiles'](
            application,
            transaction,
          )
          expect(keys).toEqual(['file-key', 'second-key'])
          const updatedValue = await valueModel.findByPk(value.id, {
            transaction,
          })
          expect(updatedValue?.json?.s3Key).toEqual([])

          const duplicate = valueModel.build(value.get({ plain: true }))
          await duplicate.save({ transaction })
        }),
      ).rejects.toBeInstanceOf(UniqueConstraintError)

      expect(save).toHaveBeenNthCalledWith(1, {
        transaction: cleanupTransaction,
      })
      expect(save).toHaveBeenNthCalledWith(2, {
        transaction: cleanupTransaction,
      })
      const persistedValue = await valueModel.findByPk(value.id)
      expect(persistedValue?.json?.s3Key).toEqual(['file-key', 'second-key'])
      expect(deleteObject).not.toHaveBeenCalled()
      save.mockRestore()
    } finally {
      await sequelize.close()
    }
  })
})

describe('FormsService changing a published form', () => {
  const setup = () => {
    const user = { nationalId: 'owner', scope: [] } as unknown as User
    const transaction = { id: 'transaction' }
    const form = {
      id: 'published-form',
      organizationNationalId: user.nationalId,
      status: FormStatus.PUBLISHED,
      slug: 'form',
      isInaccessible: false,
      reload: jest.fn().mockResolvedValue(undefined),
    }
    const revision = { id: 'revision' }
    const storedRevision = { id: 'revision', sections: [] }
    const response = { form: storedRevision }
    const copyForm = jest.fn().mockResolvedValue(revision)
    const findById = jest.fn().mockResolvedValue(storedRevision)
    const buildFormResponse = jest.fn().mockResolvedValue(response)
    const commit = jest.fn()
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel: { findByPk: jest.fn().mockResolvedValue(form) },
      sequelize: {
        transaction: jest.fn(async (...args) => {
          const result = await args[args.length - 1](transaction)
          if (args.length === 1) commit()
          return result
        }),
      },
      copyForm,
      findById,
      buildFormResponse,
    }) as FormsService
    return {
      changeForm: () =>
        service.updateStatus(user, form.id, {
          newStatus: FormStatus.PUBLISHED_BEING_CHANGED,
        }),
      form,
      transaction,
      copyForm,
      findById,
      storedRevision,
      buildFormResponse,
      commit,
      response,
    }
  }

  it('locks the original and creates its revision in the same transaction', async () => {
    const {
      changeForm,
      form,
      transaction,
      copyForm,
      buildFormResponse,
      commit,
      response,
    } = setup()
    form.reload.mockImplementationOnce(async () => {
      form.slug = 'current-form'
      form.isInaccessible = true
    })

    await expect(changeForm()).resolves.toBe(response)

    expect(form.reload).toHaveBeenCalledWith({
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    expect(copyForm).toHaveBeenCalledWith(
      form.id,
      true,
      true,
      'current-form-i-breytingu',
      undefined,
      transaction,
    )
    expect(form.reload.mock.invocationCallOrder[0]).toBeLessThan(
      copyForm.mock.invocationCallOrder[0],
    )
    expect(copyForm.mock.invocationCallOrder[0]).toBeLessThan(
      commit.mock.invocationCallOrder[0],
    )
    expect(commit.mock.invocationCallOrder[0]).toBeLessThan(
      buildFormResponse.mock.invocationCallOrder[0],
    )
  })

  it('responds with the stored revision rather than the source tree', async () => {
    const { changeForm, findById, storedRevision, buildFormResponse, commit } =
      setup()

    await changeForm()

    expect(findById).toHaveBeenCalledWith('revision')
    expect(commit.mock.invocationCallOrder[0]).toBeLessThan(
      findById.mock.invocationCallOrder[0],
    )
    expect(buildFormResponse).toHaveBeenCalledWith(storedRevision)
  })

  it('rejects a revision if the original was archived before acquiring its lock', async () => {
    const { changeForm, form, copyForm, commit, buildFormResponse } = setup()
    form.reload.mockImplementationOnce(async () => {
      form.status = FormStatus.ARCHIVED
    })

    await expect(changeForm()).rejects.toThrow(ConflictException)

    expect(copyForm).not.toHaveBeenCalled()
    expect(commit).not.toHaveBeenCalled()
    expect(buildFormResponse).not.toHaveBeenCalled()
  })
})

describe('FormsService publishing a form in development', () => {
  it.each([false, true])(
    'deletes application events before applications (event deletion fails: %s)',
    async (eventDeletionFails) => {
      const user = { nationalId: 'owner', scope: [] } as unknown as User
      const transaction = { id: 'transaction' }
      const form = {
        id: 'form-id',
        organizationNationalId: user.nationalId,
        status: FormStatus.IN_DEVELOPMENT,
        save: jest.fn().mockResolvedValue(undefined),
      }
      const application = {
        id: 'application-id',
        values: [],
        destroy: jest.fn().mockResolvedValue(undefined),
      }
      const applicationEventModel = {
        destroy: eventDeletionFails
          ? jest.fn().mockRejectedValue(new Error('Event deletion failed'))
          : jest.fn().mockResolvedValue(1),
      }
      const service = Object.assign(Object.create(FormsService.prototype), {
        formModel: { findByPk: jest.fn().mockResolvedValue(form) },
        applicationModel: {
          findAll: jest.fn().mockResolvedValue([application]),
        },
        applicationEventModel,
        sequelize: {
          transaction: jest.fn((...args) => args[args.length - 1](transaction)),
        },
        validateZendeskSettingsForPublish: jest
          .fn()
          .mockResolvedValue(undefined),
      }) as FormsService

      const publish = service.updateStatus(user, form.id, {
        newStatus: FormStatus.PUBLISHED,
      })

      if (eventDeletionFails) {
        await expect(publish).rejects.toThrow(
          `Unexpected error publishing form '${form.id}'.`,
        )
        expect(application.destroy).not.toHaveBeenCalled()
        expect(form.save).not.toHaveBeenCalled()
      } else {
        await publish
        expect(application.destroy).toHaveBeenCalledWith({ transaction })
        expect(
          applicationEventModel.destroy.mock.invocationCallOrder[0],
        ).toBeLessThan(application.destroy.mock.invocationCallOrder[0])
        expect(form.save).toHaveBeenCalledWith({ transaction })
      }

      expect(applicationEventModel.destroy).toHaveBeenCalledWith({
        where: { applicationId: application.id },
        transaction,
      })
    },
  )
})

describe('FormsService opening a form for editing', () => {
  const user: User = {
    nationalId: 'owner',
    scope: [],
    authorization: '',
    client: '',
  }
  const setup = (status = FormStatus.IN_DEVELOPMENT) => {
    const form = {
      id: 'form-id',
      organizationNationalId: user.nationalId,
      status,
      modified: new Date('2026-01-01T00:00:00Z'),
      save: jest.fn().mockResolvedValue(undefined),
    }
    const deleteApplications = jest.fn().mockResolvedValue({})
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel: { findByPk: jest.fn().mockResolvedValue(form) },
      deleteApplications,
    }) as FormsService
    return { service, form, deleteApplications }
  }

  it.each([FormStatus.IN_DEVELOPMENT, FormStatus.PUBLISHED_BEING_CHANGED])(
    'persists a new modified date when opening %s for editing',
    async (status) => {
      const sequelize = new Sequelize({
        dialect: 'sqlite',
        storage: ':memory:',
        logging: false,
      })
      const formModel = sequelize.define<
        Model<{
          id: string
          organizationNationalId: string
          status: string
          modified: Date
        }>
      >(
        'form',
        {
          id: { type: DataTypes.STRING, primaryKey: true },
          organizationNationalId: DataTypes.STRING,
          status: DataTypes.STRING,
          modified: DataTypes.DATE,
        },
        { createdAt: false, updatedAt: 'modified' },
      )
      try {
        await formModel.sync()
        await formModel.create(
          {
            id: 'form-id',
            organizationNationalId: user.nationalId,
            status,
            modified: new Date('2026-01-01T00:00:00Z'),
          },
          { silent: true },
        )
        const deleteApplications = jest.fn().mockResolvedValue({})
        const service = Object.assign(Object.create(FormsService.prototype), {
          formModel,
          deleteApplications,
        }) as FormsService
        const before = Date.now()

        await service.updateStatus(user, 'form-id', { newStatus: status })

        const saved = await formModel.findByPk('form-id', {
          rejectOnEmpty: true,
        })
        expect(deleteApplications).toHaveBeenCalledWith('form-id')
        expect(saved.getDataValue('modified').getTime()).toBeGreaterThanOrEqual(
          before,
        )
        expect(saved.getDataValue('status')).toBe(status)
      } finally {
        await sequelize.close()
      }
    },
  )

  it('does not update the date when test-application cleanup fails', async () => {
    const { service, form, deleteApplications } = setup()
    deleteApplications.mockRejectedValueOnce(new Error('Cleanup failed'))
    const modified = form.modified

    await expect(
      service.updateStatus(user, form.id, { newStatus: form.status }),
    ).rejects.toThrow('Cleanup failed')

    expect(form.modified).toBe(modified)
    expect(form.save).not.toHaveBeenCalled()
  })

  it('rejects unauthorized users before updating the date', async () => {
    const { service, form, deleteApplications } = setup()

    await expect(
      service.updateStatus({ ...user, nationalId: 'other' }, form.id, {
        newStatus: form.status,
      }),
    ).rejects.toThrow(ForbiddenException)

    expect(deleteApplications).not.toHaveBeenCalled()
    expect(form.save).not.toHaveBeenCalled()
  })
})

describe('FormsService publishing accessibility', () => {
  it.each([FormStatus.IN_DEVELOPMENT, FormStatus.PUBLISHED_BEING_CHANGED])(
    'makes an inaccessible %s form accessible when published',
    async (status) => {
      const user = { nationalId: 'owner', scope: [] } as unknown as User
      const transaction = { id: 'transaction' }
      const form = {
        id: 'form-id',
        organizationNationalId: user.nationalId,
        status,
        slug: 'form-i-breytingu',
        derivedFrom: 'published-form-id',
        isInaccessible: true,
        reload: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockImplementation(async () => {
          expect(form.status).toBe(FormStatus.PUBLISHED)
          expect(form.isInaccessible).toBe(false)
        }),
      }
      const publishedForm = {
        id: 'published-form-id',
        status: FormStatus.PUBLISHED,
        slug: 'form',
        reload: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockResolvedValue(undefined),
      }
      const service = Object.assign(Object.create(FormsService.prototype), {
        formModel: {
          findByPk: jest.fn(async (id) =>
            id === form.id ? form : publishedForm,
          ),
        },
        applicationModel: { findAll: jest.fn().mockResolvedValue([]) },
        sequelize: {
          transaction: jest.fn((...args) => args[args.length - 1](transaction)),
        },
        validateZendeskSettingsForPublish: jest
          .fn()
          .mockResolvedValue(undefined),
        buildFormResponse: jest.fn().mockResolvedValue({}),
      }) as FormsService

      await service.updateStatus(user, form.id, {
        newStatus: FormStatus.PUBLISHED,
      })

      expect(form.status).toBe(FormStatus.PUBLISHED)
      expect(form.isInaccessible).toBe(false)
      expect(form.save).toHaveBeenCalledWith({ transaction })
    },
  )
})

describe('FormsService update draft steps', () => {
  it.each(
    [0, 1, 3].flatMap((inputSections) =>
      [false, true].flatMap((hasSummaryScreen) =>
        [false, true].map((hasPayment) => ({
          inputSections,
          hasSummaryScreen,
          hasPayment,
        })),
      ),
    ),
  )(
    'recalculates draft steps from sections and settings: %j',
    async (settings) => {
      const user = { nationalId: 'owner', scope: [] } as unknown as User
      const form = {
        id: 'form-id',
        organizationNationalId: user.nationalId,
        hasSummaryScreen: false,
        hasPayment: false,
        draftTotalSteps: 99,
        save: jest.fn().mockResolvedValue(undefined),
      }
      const transaction = { id: 'transaction' }
      const sectionModel = {
        count: jest.fn().mockResolvedValue(settings.inputSections),
      }
      const service = Object.assign(Object.create(FormsService.prototype), {
        formModel: { findByPk: jest.fn().mockResolvedValue(form) },
        sectionModel,
        sequelize: {
          transaction: jest.fn((...args) => args[args.length - 1](transaction)),
        },
      }) as FormsService

      await service.update(user, form.id, {
        hasSummaryScreen: settings.hasSummaryScreen,
        hasPayment: settings.hasPayment,
      })

      expect(sectionModel.count).toHaveBeenCalledWith({
        where: { formId: form.id, sectionType: SectionTypes.INPUT },
        transaction,
      })
      expect(form.draftTotalSteps).toBe(
        settings.inputSections +
          1 +
          (settings.hasSummaryScreen || settings.hasPayment ? 1 : 0),
      )
      expect(form.save).toHaveBeenCalledWith({ transaction })
    },
  )
})

describe('FormsService Zendesk transitions', () => {
  const setup = (submissionServiceUrl = 'external') => {
    const user: User = {
      nationalId: 'owner',
      scope: [],
      authorization: '',
      client: 'test',
    }
    const form = {
      id: 'form-id',
      organizationNationalId: user.nationalId,
      submissionServiceUrl,
      validateEligibility: true,
      save: jest.fn().mockResolvedValue(undefined),
    }
    const transaction = { id: 'transaction' }
    const sectionModel = {
      count: jest.fn().mockResolvedValue(1),
      findAll: jest.fn().mockResolvedValue([{ id: 'section-id' }]),
    }
    const screenModel = {
      findAll: jest.fn().mockResolvedValue([{ id: 'screen-id' }]),
      update: jest.fn().mockResolvedValue([1]),
    }
    const fieldModel = { update: jest.fn().mockResolvedValue([2]) }
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel: {
        findByPk: jest.fn().mockResolvedValue(form),
      },
      sectionModel,
      screenModel,
      fieldModel,
      sequelize: {
        transaction: jest.fn((...args) => args[args.length - 1](transaction)),
        literal,
      },
    }) as FormsService
    return {
      service,
      user,
      form,
      transaction,
      sectionModel,
      screenModel,
      fieldModel,
    }
  }

  it('clears validation settings and connections in the same transaction', async () => {
    const {
      service,
      user,
      form,
      transaction,
      sectionModel,
      screenModel,
      fieldModel,
    } = setup()

    await service.update(user, form.id, { submissionServiceUrl: 'zendesk' })

    expect(form.validateEligibility).toBe(false)
    expect(form.save).toHaveBeenCalledWith({ transaction })
    expect(sectionModel.findAll).toHaveBeenCalledWith({
      attributes: ['id'],
      where: { formId: form.id },
      transaction,
    })
    expect(screenModel.update).toHaveBeenCalledWith(
      {
        inputFieldIds: [],
        shouldValidate: false,
      },
      {
        where: { sectionId: { [Op.in]: ['section-id'] } },
        transaction,
      },
    )
    expect(screenModel.findAll).toHaveBeenCalledWith({
      attributes: ['id'],
      where: { sectionId: { [Op.in]: ['section-id'] } },
      transaction,
    })
    expect(fieldModel.update).toHaveBeenCalledWith(
      {
        fieldSettings: literal(
          `"field_settings"::jsonb - 'shouldPopulate' - 'inputFieldIds' - 'isReadonly'`,
        ),
      },
      {
        where: { screenId: { [Op.in]: ['screen-id'] } },
        transaction,
      },
    )
  })

  it.each(['', 'zendesk'])(
    'removes only Zendesk field mappings when moving from %p to an external service',
    async (url) => {
      const { service, user, form, transaction, screenModel, fieldModel } =
        setup(url)
      await service.update(user, form.id, { submissionServiceUrl: 'external' })
      expect(form.save).toHaveBeenCalledWith({ transaction })
      expect(form.validateEligibility).toBe(true)
      expect(screenModel.update).not.toHaveBeenCalled()
      expect(fieldModel.update).toHaveBeenCalledWith(
        {
          fieldSettings: literal(
            `"field_settings"::jsonb - 'zendeskIsCustomField' - 'zendeskCustomFieldId'`,
          ),
        },
        {
          where: { screenId: { [Op.in]: ['screen-id'] } },
          transaction,
        },
      )
    },
  )

  it('updates non-Zendesk eligibility without changing screen settings', async () => {
    const { service, user, form, screenModel } = setup()
    form.validateEligibility = false
    await service.update(user, form.id, { validateEligibility: true })
    expect(form.validateEligibility).toBe(true)
    expect(screenModel.update).not.toHaveBeenCalled()
  })

  it.each([
    ['external', 'other-service'],
    ['zendesk', 'zendesk'],
    ['zendesk', undefined],
  ])(
    'does not clear connections for %s to %s',
    async (previousUrl, nextUrl) => {
      const { service, user, form, sectionModel, screenModel, fieldModel } =
        setup(previousUrl)
      await service.update(user, form.id, { submissionServiceUrl: nextUrl })
      expect(sectionModel.findAll).not.toHaveBeenCalled()
      expect(screenModel.update).not.toHaveBeenCalled()
      expect(fieldModel.update).not.toHaveBeenCalled()
    },
  )

  it('propagates cleanup failures to roll back the form transaction', async () => {
    const { service, user, form, fieldModel } = setup()
    const error = new Error('Field cleanup failed')
    fieldModel.update.mockRejectedValueOnce(error)
    await expect(
      service.update(user, form.id, { submissionServiceUrl: 'zendesk' }),
    ).rejects.toThrow(error)
  })
})

describe('FormsService dependency updates', () => {
  const setup = (applicantType?: string) => {
    const user = { nationalId: 'owner', scope: [] } as unknown as User
    const form = {
      id: 'form-id',
      organizationNationalId: user.nationalId,
      save: jest.fn().mockResolvedValue(undefined),
      sections: [
        {
          id: 'section-id',
          screens: [
            {
              id: 'screen-id',
              fields: [{ id: 'field-id', list: [{ id: 'option-id' }] }],
            },
          ],
        },
        ...(applicantType
          ? [
              {
                id: 'parties',
                sectionType: SectionTypes.PARTIES,
                screens: [
                  {
                    id: 'applicant-screen',
                    fields: [
                      {
                        id: 'applicant-field',
                        fieldType: FieldTypesEnum.APPLICANT,
                        fieldSettings: { applicantType },
                      },
                    ],
                  },
                ],
              },
            ]
          : []),
      ],
    }
    const transaction = { id: 'transaction' }
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel: { findByPk: jest.fn().mockResolvedValue(form) },
      sectionModel: { count: jest.fn().mockResolvedValue(1) },
      sequelize: {
        transaction: jest.fn((...args) => args[args.length - 1](transaction)),
      },
    }) as FormsService
    return { service, form, user, transaction }
  }

  it('only accepts applicant parents configured in the form', async () => {
    const { service, form, user, transaction } = setup(
      ApplicantTypesEnum.INDIVIDUAL,
    )
    const dependency = { childProps: ['field-id'], isSelected: false }
    await expect(
      service.update(user, form.id, {
        dependencies: [
          { ...dependency, parentProp: ApplicantTypesEnum.LEGAL_GUARDIAN },
        ],
      }),
    ).rejects.toThrow('do not belong to this form')
    await service.update(user, form.id, {
      dependencies: [
        { ...dependency, parentProp: ApplicantTypesEnum.INDIVIDUAL },
      ],
    })
    expect(form.save).toHaveBeenCalledTimes(1)
    expect(form.save).toHaveBeenCalledWith({ transaction })
  })

  it.each(['parent', 'child'])(
    'rejects a stale or foreign %s reference without saving',
    async (invalid) => {
      const { service, form, user } = setup()
      await expect(
        service.update(user, form.id, {
          dependencies: [
            {
              parentProp: invalid === 'parent' ? 'missing-id' : 'option-id',
              childProps: [
                'field-id',
                ...(invalid === 'child' ? ['missing-id'] : []),
              ],
              isSelected: false,
            },
          ],
        }),
      ).rejects.toThrow('do not belong to this form')
      expect(form.save).not.toHaveBeenCalled()
    },
  )

  it.each([
    { dependencies: [] },
    { dependencies: null },
    {
      dependencies: [
        {
          parentProp: 'option-id',
          childProps: ['section-id', 'screen-id', 'field-id'],
          isSelected: false,
        },
      ],
    },
  ])('accepts valid dependencies: %j', async ({ dependencies }) => {
    const { service, form, user, transaction } = setup()
    await service.update(user, form.id, { dependencies } as UpdateFormDto)
    expect(form.save).toHaveBeenCalledWith({ transaction })
  })
})

describe('FormsService dependency cleanup on opening a form', () => {
  const user = { nationalId: 'owner', scope: [] } as unknown as User
  const validDependency = {
    parentProp: 'option-id',
    childProps: ['section-id', 'screen-id', 'field-id'],
    isSelected: true,
  }
  const corruptedDependencies = [
    { ...validDependency, parentProp: 'missing-parent' },
    { ...validDependency, childProps: ['field-id', 'missing-child'] },
    { ...validDependency, childProps: ['missing-child'] },
    validDependency,
  ]
  const setup = (
    dependencies: typeof corruptedDependencies | null = corruptedDependencies,
  ) => {
    const form = {
      id: 'form-id',
      organizationNationalId: user.nationalId,
      dependencies,
      status: FormStatus.PUBLISHED,
      sections: [
        {
          id: 'section-id',
          screens: [
            {
              id: 'screen-id',
              fields: [{ id: 'field-id', list: [{ id: 'option-id' }] }],
            },
          ],
        },
      ],
      save: jest.fn().mockResolvedValue(undefined),
    }
    const currentForm = {
      ...form,
      save: jest.fn().mockResolvedValue(undefined),
    }
    const transaction = { id: 'transaction' }
    const formModel = {
      findByPk: jest
        .fn()
        .mockResolvedValueOnce(form)
        .mockResolvedValueOnce({ id: form.id })
        .mockResolvedValue(currentForm),
    }
    const sequelize = {
      transaction: jest.fn((...args) => args[args.length - 1](transaction)),
    }
    const buildFormResponse = jest.fn(async (definition) => ({
      form: definition,
    }))
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel,
      sequelize,
      buildFormResponse,
    }) as FormsService
    return {
      service,
      form,
      currentForm,
      formModel,
      sequelize,
      transaction,
      buildFormResponse,
    }
  }

  it('persists cleanup and returns it while preserving valid references and selection state', async () => {
    const { service, form, currentForm, formModel, transaction } = setup()

    const response = await service.findOne(user, form.id)

    expect(currentForm.dependencies).toEqual([
      { ...validDependency, childProps: ['field-id'] },
      validDependency,
    ])
    expect(response.form).toBe(currentForm)
    expect(currentForm.save).toHaveBeenCalledWith({
      fields: ['dependencies'],
      transaction,
    })
    expect(currentForm.status).toBe(FormStatus.PUBLISHED)
    expect(form.dependencies).toEqual(corruptedDependencies)
    expect(formModel.findByPk.mock.calls[1]).toEqual([
      form.id,
      { attributes: ['id'], lock: Transaction.LOCK.UPDATE, transaction },
    ])
    expect(formModel.findByPk.mock.calls[2][1]).toEqual(
      expect.objectContaining({ transaction }),
    )
  })

  it.each([null, [], [validDependency]])(
    'does not write or lock an already-valid form: %j',
    async (dependencies) => {
      const { service, form, currentForm, sequelize } = setup(dependencies)
      const response = await service.findOne(user, form.id)
      expect(response.form).toBe(form)
      expect(sequelize.transaction).not.toHaveBeenCalledWith(
        expect.any(Function),
      )
      expect(form.save).not.toHaveBeenCalled()
      expect(currentForm.save).not.toHaveBeenCalled()
    },
  )

  it('uses the latest definition rather than overwriting a concurrent editor save', async () => {
    const { service, form, currentForm } = setup()
    currentForm.dependencies = [
      { ...validDependency, childProps: ['screen-id'] },
    ]
    const response = await service.findOne(user, form.id)
    expect(response.form?.dependencies).toEqual(currentForm.dependencies)
    expect(currentForm.save).not.toHaveBeenCalled()
  })

  it('does not clean records for an unauthorized caller', async () => {
    const { service, form, currentForm, sequelize } = setup()
    await expect(
      service.findOne(
        { nationalId: 'other', scope: [] } as unknown as User,
        form.id,
      ),
    ).rejects.toThrow('permission')
    expect(sequelize.transaction).not.toHaveBeenCalledWith(expect.any(Function))
    expect(currentForm.save).not.toHaveBeenCalled()
  })

  it('propagates cleanup failures rather than returning unpersisted changes', async () => {
    const { service, form, currentForm, buildFormResponse } = setup()
    currentForm.save.mockRejectedValueOnce(new Error('Database error'))
    await expect(service.findOne(user, form.id)).rejects.toThrow(
      'Database error',
    )
    expect(buildFormResponse).not.toHaveBeenCalled()
  })
})

describe('FormsService import', () => {
  const user = { nationalId: 'destination', scope: [] } as unknown as User
  const setup = () => {
    const ids = Array.from({ length: 5 }, () => randomUUID())
    const form = {
      id: ids[0],
      identifier: randomUUID(),
      name: { is: 'Test', en: 'Test' },
      slug: 'test',
      organizationId: 'source-org',
      organizationNationalId: 'source',
      organizationDisplayName: { is: 'Source organization', en: 'Source' },
      status: FormStatus.PUBLISHED,
      beenPublished: true,
      derivedFrom: randomUUID(),
      submissionServiceUrl: 'https://example.is/submit',
      sectionInfo: { title: { is: 'Title', en: 'Title' } },
      delegations: ['delegation'],
      sections: [
        {
          id: ids[1],
          identifier: randomUUID(),
          name: { is: 'Section' },
          displayOrder: 0,
          sectionType: SectionTypes.INPUT,
          screens: [
            {
              id: ids[2],
              identifier: 'screen',
              name: { is: 'Screen' },
              displayOrder: 0,
              fields: [
                {
                  id: ids[3],
                  identifier: 'field',
                  name: { is: 'Field' },
                  displayOrder: 0,
                  fieldType: FieldTypesEnum.TEXTBOX,
                  fieldSettings: { maxLength: 20 },
                  list: [
                    {
                      id: ids[4],
                      identifier: randomUUID(),
                      displayOrder: 0,
                      label: { is: 'Option' },
                      value: 'option',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
      dependencies: [
        {
          parentProp: ids[4],
          childProps: [ids[1], ids[2], ids[3]],
          isSelected: true,
        },
      ],
      formCertificationTypes: [
        { id: randomUUID(), certificationTypeId: 'certification' },
      ],
    }
    const model = (data: Record<string, unknown>): unknown => {
      const instance = {
        ...data,
        toJSON: () => JSON.parse(JSON.stringify(data)),
      }
      for (const [key, value] of Object.entries(data)) {
        if (
          Array.isArray(value) &&
          [
            'sections',
            'screens',
            'fields',
            'list',
            'registrationSlots',
            'formCertificationTypes',
          ].includes(key)
        ) {
          Object.assign(instance, { [key]: value.map(model) })
        }
      }
      return instance
    }
    const formModel = {
      build: jest.fn(model),
      create: jest.fn().mockResolvedValue(undefined),
    }
    const sectionModel = { bulkCreate: jest.fn() }
    const screenModel = { bulkCreate: jest.fn() }
    const fieldModel = { bulkCreate: jest.fn() }
    const listItemModel = { bulkCreate: jest.fn() }
    const registrationSlotModel = { bulkCreate: jest.fn() }
    const formCertificationTypeModel = { bulkCreate: jest.fn() }
    const transaction = { id: 'transaction' }
    const service = Object.assign(Object.create(FormsService.prototype), {
      formModel,
      sectionModel,
      screenModel,
      fieldModel,
      listItemModel,
      registrationSlotModel,
      formCertificationTypeModel,
      organizationModel: {
        findOne: jest.fn().mockResolvedValue({
          id: 'destination-org',
          nationalId: 'destination',
        }),
      },
      sequelize: {
        transaction: jest.fn((...args) => args[args.length - 1](transaction)),
      },
      logger: { error: jest.fn() },
      getCertificationTypes: jest
        .fn()
        .mockResolvedValue([{ id: 'certification' }]),
      getUniqueCopySlug: jest.fn().mockResolvedValue('test-1'),
      findById: jest.fn((id) => ({ id })),
      buildFormResponse: jest.fn((form) => ({ form })),
    }) as FormsService
    const input = {
      organizationNationalId: 'destination',
      formJson: JSON.stringify({
        format: 'island.is/form-system',
        version: 2,
        form,
      }),
    }
    return {
      service,
      input,
      form,
      formModel,
      sectionModel,
      screenModel,
      fieldModel,
      listItemModel,
      registrationSlotModel,
      formCertificationTypeModel,
      transaction,
    }
  }

  it('copies registration slots to the new field with new ids', async () => {
    const {
      service,
      input,
      form,
      fieldModel,
      registrationSlotModel,
      transaction,
    } = setup()
    const sourceField = form.sections[0].screens[0].fields[0]
    const sourceRegistrationSlot = {
      id: randomUUID(),
      fieldId: sourceField.id,
      instanceId: 'course-2027-01',
      startDate: '2027-01-15T13:00:00.000Z',
      endDate: '2027-01-15T16:00:00.000Z',
      location: 'Reykjavík',
      maxParticipants: 20,
      maxParticipantsPerRegistration: 1,
      allowWaitingList: true,
    }
    Object.assign(sourceField, {
      fieldType: FieldTypesEnum.REGISTRATION,
      fieldSettings: { typeId: 'course' },
      list: [],
      registrationSlots: [sourceRegistrationSlot],
    })
    form.dependencies = []
    input.formJson = JSON.stringify({
      format: 'island.is/form-system',
      version: 2,
      form,
    })

    await service.importForm(user, input)

    const field = fieldModel.bulkCreate.mock.calls[0][0][0]
    const [registrationSlots, options] =
      registrationSlotModel.bulkCreate.mock.calls[0]
    expect(options).toEqual({ transaction })
    expect(registrationSlots).toHaveLength(1)
    expect(registrationSlots[0]).toMatchObject({
      ...sourceRegistrationSlot,
      id: expect.not.stringMatching(sourceRegistrationSlot.id),
      fieldId: field.id,
    })
    expect(field.id).not.toBe(sourceField.id)
  })

  it.each([
    [{ maxParticipants: 0, maxParticipantsPerRegistration: 1 }, false],
    [{ maxParticipants: 5, maxParticipantsPerRegistration: 6 }, false],
    [{ maxParticipants: 5, maxParticipantsPerRegistration: 5 }, true],
    [{ maxParticipants: null, maxParticipantsPerRegistration: 50 }, true],
  ])(
    'validates imported registration slot participant limits %j (valid=%s)',
    async (limits, valid) => {
      const { service, input, form } = setup()
      Object.assign(form.sections[0].screens[0].fields[0], {
        registrationSlots: [
          {
            instanceId: 'course',
            location: '',
            allowWaitingList: false,
            ...limits,
          },
        ],
      })
      input.formJson = JSON.stringify({
        format: 'island.is/form-system',
        version: 2,
        form,
      })

      const result = service.importForm(user, input)

      if (valid) {
        await expect(result).resolves.toBeDefined()
      } else {
        await expect(result).rejects.toThrow(
          'Invalid or unsupported form export',
        )
      }
    },
  )

  it('imports the complete tree as a new draft, remapping every relationship', async () => {
    const {
      service,
      input,
      form,
      formModel,
      sectionModel,
      screenModel,
      fieldModel,
      listItemModel,
      formCertificationTypeModel,
      transaction,
    } = setup()
    await service.importForm(user, input)
    const imported = formModel.create.mock.calls[0][0]
    const section = sectionModel.bulkCreate.mock.calls[0][0][0]
    const screen = screenModel.bulkCreate.mock.calls[0][0][0]
    const field = fieldModel.bulkCreate.mock.calls[0][0][0]
    const item = listItemModel.bulkCreate.mock.calls[0][0][0]
    const certification =
      formCertificationTypeModel.bulkCreate.mock.calls[0][0][0]

    expect(imported).toMatchObject({
      status: FormStatus.IN_DEVELOPMENT,
      beenPublished: false,
      derivedFrom: null,
      organizationId: 'destination-org',
      organizationNationalId: 'destination',
      slug: 'test-1',
      submissionServiceUrl: form.submissionServiceUrl,
      sectionInfo: form.sectionInfo,
      delegations: [],
      dependencies: [
        {
          parentProp: item.id,
          childProps: [section.id, screen.id, field.id],
          isSelected: true,
        },
      ],
    })
    expect(section.formId).toBe(imported.id)
    expect(screen.sectionId).toBe(section.id)
    expect(field.screenId).toBe(screen.id)
    expect(item.fieldId).toBe(field.id)
    expect(certification.formId).toBe(imported.id)
    expect(field.identifier).toBe('field')
    expect(field.fieldSettings).toEqual({ maxLength: 20 })
    const originalIds = [
      form.id,
      form.sections[0].id,
      form.sections[0].screens[0].id,
      form.sections[0].screens[0].fields[0].id,
      form.sections[0].screens[0].fields[0].list[0].id,
    ]
    for (const id of [imported.id, section.id, screen.id, field.id, item.id]) {
      expect(originalIds).not.toContain(id)
    }
    for (const model of [
      formModel,
      sectionModel,
      screenModel,
      fieldModel,
      listItemModel,
      formCertificationTypeModel,
    ]) {
      expect(
        ('create' in model ? model.create : model.bulkCreate).mock.calls[0][1],
      ).toEqual({ transaction })
    }
  })

  it.each([true, false])(
    'resets the imported organization display name and delegations only when organizations differ: %s',
    async (differentOrganization) => {
      const { service, input, form, formModel } = setup()
      input.formJson = JSON.stringify({
        format: 'island.is/form-system',
        version: 2,
        form: {
          ...form,
          organizationNationalId: differentOrganization
            ? 'source'
            : 'destination',
        },
      })

      await service.importForm(user, input)

      expect(formModel.create.mock.calls[0][0].organizationDisplayName).toEqual(
        differentOrganization
          ? { is: '', en: '' }
          : form.organizationDisplayName,
      )
      expect(formModel.create.mock.calls[0][0].delegations).toEqual(
        differentOrganization ? [] : form.delegations,
      )
    },
  )

  it.each([true, false])(
    'resets the copied organization display name and delegations only when organizations differ: %s',
    async (differentOrganization) => {
      const { service, form, formModel } = setup()
      Object.assign(service, {
        findById: jest.fn().mockResolvedValue(formModel.build(form)),
      })

      await service.copy(
        {
          nationalId: 'admin',
          scope: [AdminPortalScope.formSystemAdmin],
        } as unknown as User,
        form.id,
        {
          organizationNationalId: differentOrganization
            ? 'destination'
            : 'source',
        },
      )

      expect(formModel.create.mock.calls[0][0].organizationDisplayName).toEqual(
        differentOrganization
          ? { is: '', en: '' }
          : form.organizationDisplayName,
      )
      expect(formModel.create.mock.calls[0][0].delegations).toEqual(
        differentOrganization ? [] : form.delegations,
      )
    },
  )

  it('responds to a copy with the stored copy rather than the source tree', async () => {
    const { service, form, formModel } = setup()
    const source = formModel.build(form)
    const storedCopy = { id: 'stored-copy' }
    const findById = jest.fn(async (id: string) =>
      id === form.id ? source : storedCopy,
    )
    Object.assign(service, { findById })

    const response = await service.copy(
      {
        nationalId: 'admin',
        scope: [AdminPortalScope.formSystemAdmin],
      } as unknown as User,
      form.id,
      { organizationNationalId: 'source' },
    )

    const copyId = formModel.create.mock.calls[0][0].id
    expect(copyId).not.toBe(form.id)
    expect(findById).toHaveBeenLastCalledWith(copyId)
    expect(response).toEqual({ form: storedCopy })
  })

  it.each([
    'invalid json',
    '{}',
    '{"format":"island.is/form-system","version":2}',
  ])('rejects invalid exports before writing: %s', async (formJson) => {
    const { service, input, formModel } = setup()
    await expect(
      service.importForm(user, { ...input, formJson }),
    ).rejects.toThrow('Invalid or unsupported')
    expect(formModel.create).not.toHaveBeenCalled()
  })

  it('rejects unauthorized destinations', async () => {
    const { service, input, formModel } = setup()
    await expect(
      service.importForm(user, { ...input, organizationNationalId: 'other' }),
    ).rejects.toThrow('permission')
    expect(formModel.build).not.toHaveBeenCalled()
  })

  it('allows administrators to import to another organization', async () => {
    const { service, input, formModel } = setup()
    await service.importForm(
      {
        nationalId: 'admin',
        scope: [AdminPortalScope.formSystemAdmin],
      } as unknown as User,
      input,
    )
    expect(formModel.create).toHaveBeenCalledTimes(1)
  })

  it('imports a newly created form without a slug', async () => {
    const { service, input, form, formModel } = setup()
    input.formJson = JSON.stringify({
      format: 'island.is/form-system',
      version: 2,
      form: { ...form, slug: null },
    })
    await service.importForm(user, input)
    expect(formModel.create).toHaveBeenCalledTimes(1)
  })

  it('rejects a failed transactional write without returning success', async () => {
    const { service, input, fieldModel, formCertificationTypeModel } = setup()
    fieldModel.bulkCreate.mockRejectedValueOnce(new Error('Database error'))
    await expect(service.importForm(user, input)).rejects.toThrow(
      'Unexpected error copying form',
    )
    expect(formCertificationTypeModel.bulkCreate).not.toHaveBeenCalled()
  })

  it('remaps dependencies correctly after retrying a concurrent slug conflict', async () => {
    const {
      service,
      input,
      formModel,
      sectionModel,
      screenModel,
      fieldModel,
      listItemModel,
    } = setup()
    const conflict = Object.assign(new UniqueConstraintError({ errors: [] }), {
      fields: { slug: 'test-1' },
    })
    formModel.create.mockRejectedValueOnce(conflict)

    await service.importForm(user, input)

    expect(formModel.create).toHaveBeenCalledTimes(2)
    const imported = formModel.create.mock.calls[1][0]
    const section = sectionModel.bulkCreate.mock.calls[0][0][0]
    const screen = screenModel.bulkCreate.mock.calls[0][0][0]
    const field = fieldModel.bulkCreate.mock.calls[0][0][0]
    const item = listItemModel.bulkCreate.mock.calls[0][0][0]
    expect(imported.dependencies).toEqual([
      {
        parentProp: item.id,
        childProps: [section.id, screen.id, field.id],
        isSelected: true,
      },
    ])
  })

  it('remaps selected currency field IDs on every copy without mutating the source', async () => {
    const { service, form, formModel, fieldModel } = setup()
    const sourceScreen = form.sections[0].screens[0]
    const sourceField = sourceScreen.fields[0]
    const beforeId = randomUUID()
    const afterId = randomUUID()
    const fieldsToSum = [afterId, beforeId, randomUUID()]
    Object.assign(sourceScreen, {
      fields: [
        {
          ...sourceField,
          id: beforeId,
          identifier: 'before',
          fieldType: FieldTypesEnum.ISK_NUMBERBOX,
          fieldSettings: { minAmount: 0 },
          list: [],
        },
        {
          ...sourceField,
          identifier: 'sum',
          displayOrder: 1,
          fieldType: FieldTypesEnum.ISK_SUMBOX,
          fieldSettings: { fieldsToSum, zendeskCustomFieldId: 'custom' },
        },
        {
          ...sourceField,
          id: afterId,
          identifier: 'after',
          displayOrder: 2,
          fieldType: FieldTypesEnum.ISK_NUMBERBOX,
          fieldSettings: { maxAmount: 1000 },
          list: [],
        },
      ],
    })
    const source = formModel.build(form) as Form
    const sourceJson = source.toJSON()
    const copyService = service as unknown as {
      copyForm: (...args: unknown[]) => Promise<Form>
    }

    for (const slug of ['first-copy', 'second-copy']) {
      await copyService.copyForm(
        form.id,
        false,
        false,
        slug,
        undefined,
        undefined,
        source,
      )

      const [before, sum, after] = fieldModel.bulkCreate.mock.lastCall[0]
      expect(before.id).not.toBe(beforeId)
      expect(after.id).not.toBe(afterId)
      expect(sum.fieldSettings).toEqual({
        fieldsToSum: [after.id, before.id],
        zendeskCustomFieldId: 'custom',
      })
      expect(before.fieldSettings).toEqual({ minAmount: 0 })
      expect(after.fieldSettings).toEqual({ maxAmount: 1000 })
      expect(source.toJSON()).toEqual(sourceJson)
    }
  })

  it('remaps population and validation field connections on copy without changing the source', async () => {
    const { service, form, formModel, fieldModel, screenModel } = setup()
    const sourceScreen = form.sections[0].screens[0]
    const sourceField = sourceScreen.fields[0]
    const previousId = randomUUID()
    Object.assign(sourceScreen, {
      inputFieldIds: [previousId, randomUUID()],
      fields: [
        { ...sourceField, id: previousId, identifier: 'previous', list: [] },
        {
          ...sourceField,
          identifier: 'populated',
          fieldSettings: {
            shouldPopulate: true,
            inputFieldIds: [previousId, randomUUID()],
          },
          list: [],
        },
      ],
    })
    const source = formModel.build(form) as Form
    const sourceJson = source.toJSON()
    const copyService = service as unknown as {
      copyForm: (...args: unknown[]) => Promise<Form>
    }
    await copyService.copyForm(
      form.id,
      false,
      false,
      'copy',
      undefined,
      undefined,
      source,
    )
    const [previous, populated] = fieldModel.bulkCreate.mock.lastCall[0]
    expect(populated.fieldSettings).toMatchObject({
      shouldPopulate: true,
      inputFieldIds: [previous.id],
    })
    expect(screenModel.bulkCreate.mock.lastCall[0][0].inputFieldIds).toEqual([
      previous.id,
    ])
    expect(previous.id).not.toBe(previousId)
    expect(source.toJSON()).toEqual(sourceJson)
  })

  it.each([{ fieldsToSum: [] }, { fieldsToSum: null }, {}])(
    'preserves default sum settings when copying: %j',
    async (fieldSettings) => {
      const { service, form, formModel, fieldModel } = setup()
      Object.assign(form.sections[0].screens[0].fields[0], {
        fieldType: FieldTypesEnum.ISK_SUMBOX,
        fieldSettings,
      })
      const copyService = service as unknown as {
        copyForm: (...args: unknown[]) => Promise<Form>
      }

      await copyService.copyForm(
        form.id,
        false,
        false,
        'copy',
        undefined,
        undefined,
        formModel.build(form),
      )

      expect(fieldModel.bulkCreate.mock.calls[0][0][0].fieldSettings).toEqual(
        fieldSettings,
      )
    },
  )

  it('drops dangling references when copying without mutating the source', async () => {
    const {
      service,
      form,
      formModel,
      sectionModel,
      screenModel,
      fieldModel,
      listItemModel,
    } = setup()
    const original = form.dependencies[0]
    const missingChild = randomUUID()
    const missingParent = randomUUID()
    form.dependencies = [
      { ...original, childProps: [...original.childProps, missingChild] },
      { ...original, parentProp: missingParent },
      {
        ...original,
        parentProp: form.sections[0].id,
        childProps: [missingChild],
      },
    ]
    const source = formModel.build(form)
    const copyService = service as unknown as {
      copyForm: (...args: unknown[]) => Promise<Form>
    }

    await copyService.copyForm(
      form.id,
      false,
      false,
      'copy',
      undefined,
      undefined,
      source,
    )

    const copied = formModel.create.mock.calls[0][0]
    expect(copied.dependencies).toEqual([
      {
        parentProp: listItemModel.bulkCreate.mock.calls[0][0][0].id,
        childProps: [
          sectionModel.bulkCreate.mock.calls[0][0][0].id,
          screenModel.bulkCreate.mock.calls[0][0][0].id,
          fieldModel.bulkCreate.mock.calls[0][0][0].id,
        ],
        isSelected: true,
      },
    ])
    expect(form.dependencies[0].childProps).toContain(missingChild)
    expect(form.dependencies[0].parentProp).toBe(original.parentProp)
  })

  it.each(['duplicate', 'dependency', 'certification'])(
    'rejects an invalid %s before writing',
    async (invalid) => {
      const { service, input, form, formModel } = setup()
      if (invalid === 'duplicate') form.sections[0].id = form.id
      if (invalid === 'dependency')
        form.dependencies[0].parentProp = randomUUID()
      if (invalid === 'certification')
        form.formCertificationTypes[0].certificationTypeId = 'unavailable'
      input.formJson = JSON.stringify({
        format: 'island.is/form-system',
        version: 2,
        form,
      })
      await expect(service.importForm(user, input)).rejects.toThrow()
      expect(formModel.create).not.toHaveBeenCalled()
    },
  )
})

describe('FormsService export', () => {
  const form = {
    organizationNationalId: '1234567890',
    sections: [{ screens: [] }],
    dependencies: [],
  }
  const service = Object.assign(Object.create(FormsService.prototype), {
    findById: jest.fn().mockResolvedValue({ ...form, toJSON: () => form }),
  }) as FormsService

  it('exports the complete definition in a versioned envelope', async () => {
    const result = await service.exportForm(
      {
        nationalId: form.organizationNationalId,
        scope: [],
      } as unknown as User,
      'form-id',
    )
    expect(JSON.parse(result)).toEqual({
      format: 'island.is/form-system',
      version: 2,
      form,
    })
  })

  it('rejects another organization', async () => {
    await expect(
      service.exportForm(
        { nationalId: 'other', scope: [] } as unknown as User,
        'form-id',
      ),
    ).rejects.toThrow('permission')
  })

  it('reads the form tree and its separately loaded slots from one snapshot', async () => {
    const snapshot = { id: 'snapshot' }
    const findByPk = jest
      .fn()
      .mockResolvedValue({ ...form, toJSON: () => form })
    const transaction = jest.fn((...args) =>
      (args[args.length - 1] as (t: unknown) => unknown)(snapshot),
    )
    const snapshotService = Object.assign(
      Object.create(FormsService.prototype),
      { formModel: { findByPk }, sequelize: { transaction } },
    ) as FormsService

    await snapshotService.exportForm(
      {
        nationalId: form.organizationNationalId,
        scope: [],
      } as unknown as User,
      'form-id',
    )

    expect(transaction).toHaveBeenCalledWith(
      { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
      expect.any(Function),
    )
    expect(findByPk).toHaveBeenCalledWith(
      'form-id',
      expect.objectContaining({ transaction: snapshot }),
    )
  })
})

describe('FormsService JSON sample', () => {
  const service = Object.create(FormsService.prototype) as {
    mapFormToJsonSample: (form: Partial<Form>) => ApplicationJsonDto
  }

  it.each(['', 'shared-value'])(
    'includes configured checkbox labels when option values are %j',
    (optionValue) => {
      const form = {
        sections: [
          {
            screens: [
              {
                fields: [
                  {
                    identifier: 'notifications',
                    name: { is: 'Notifications', en: 'Notifications' },
                    fieldType: FieldTypesEnum.CHECKBOX,
                    fieldSettings: { isCheckboxGroup: true },
                    list: [
                      {
                        label: { is: '', en: 'Email' },
                        value: optionValue,
                        isSelected: true,
                        subLabel: { is: 'Description', en: 'Description' },
                        tooltip: { is: 'Help', en: 'Help' },
                      },
                      {
                        label: { is: 'SMS', en: '' },
                        value: optionValue,
                        isSelected: false,
                      },
                      {
                        label: { is: ' \n', en: '\t' },
                        value: optionValue,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      } as Form
      const original = JSON.stringify(form)
      const sample = service.mapFormToJsonSample(form)
      expect(sample.fields).toHaveLength(1)
      expect(sample.fields[0]).toMatchObject({
        identifier: 'notifications',
        fieldTitle: { is: 'Notifications', en: 'Notifications' },
      })
      expect(sample.fields[0].values).toEqual([
        {
          order: 0,
          json: { value: optionValue, checkboxValue: true },
          displayMetadata: { label: { is: '', en: 'Email' } },
        },
        {
          order: 1,
          json: { value: optionValue, checkboxValue: false },
          displayMetadata: { label: { is: 'SMS', en: '' } },
        },
        {
          order: 2,
          json: { value: optionValue, checkboxValue: false },
        },
      ])
      expect(JSON.stringify(form)).toBe(original)
    },
  )

  it.each([
    [FieldTypesEnum.CHECKBOX, undefined, 6],
    [FieldTypesEnum.FILE, undefined, 2],
    [FieldTypesEnum.ASSETS, AssetTypes.REAL_ESTATE, 2],
    [FieldTypesEnum.ASSETS, AssetTypes.VEHICLE, 2],
  ] as const)(
    'shows multiple populated %s / %s answers with the correct metadata contract',
    (fieldType, assetType, expectedCount) => {
      const form = {
        submissionServiceUrl: 'service',
        sections: [
          {
            screens: [
              {
                identifier: 'screen',
                fields: [
                  {
                    identifier: 'field',
                    fieldType,
                    fieldSettings: {
                      shouldPopulate: true,
                      assetType,
                      isDropdown: false,
                    },
                  },
                ],
              },
            ],
          },
        ],
      } as Form
      const original = JSON.stringify(form)
      const values = service.mapFormToJsonSample(form).fields[0].values
      expect(values).toHaveLength(expectedCount)
      expect(values.map(({ order }) => order)).toEqual(
        Array.from({ length: expectedCount }, (_, order) => order),
      )
      for (const value of values) {
        expect(value.json).not.toHaveProperty('label')
        if (fieldType === FieldTypesEnum.ASSETS) {
          expect(value).not.toHaveProperty('displayMetadata')
          expect(value).not.toHaveProperty('metadata')
          expect(value.json).toHaveProperty(
            assetType === AssetTypes.VEHICLE
              ? 'registrationNumber'
              : 'propertyNumber',
          )
        } else {
          expect(value).not.toHaveProperty('metadata')
          expect(value.displayMetadata).toEqual({
            label: { is: expect.any(String), en: expect.any(String) },
          })
          if (fieldType === FieldTypesEnum.FILE) {
            expect(value.json.s3Key).toHaveLength(1)
          }
        }
      }
      if (fieldType === FieldTypesEnum.CHECKBOX) {
        expect(values[0].json.checkboxValue).toBe(true)
        expect(values[1].json.checkboxValue).toBe(false)
      }
      expect(JSON.stringify(form)).toBe(original)
    },
  )

  it.each([
    [FieldTypesEnum.DROPDOWN_LIST, undefined, true],
    [FieldTypesEnum.RADIO_BUTTONS, undefined, true],
    [FieldTypesEnum.ASSETS, AssetTypes.REAL_ESTATE, false],
    [FieldTypesEnum.ASSETS, AssetTypes.VEHICLE, false],
  ] as const)(
    'exports one selected %s / %s answer rather than population options, repeated=%s',
    (fieldType, assetType, isMulti) => {
      const form = {
        submissionServiceUrl: 'service',
        sections: [
          {
            screens: [
              {
                isMulti,
                fields: [
                  {
                    fieldType,
                    isPartOfMultiset: isMulti,
                    fieldSettings: {
                      shouldPopulate: true,
                      assetType,
                      isDropdown: true,
                    },
                  },
                ],
              },
            ],
          },
        ],
      } as Form
      const values = service.mapFormToJsonSample(form).fields[0].values
      expect(values).toHaveLength(1)
      expect(values[0]).not.toHaveProperty('isSelected')
      expect(values[0]).not.toHaveProperty('displayMetadata')
      expect(values[0]).not.toHaveProperty('metadata')
      if (fieldType !== FieldTypesEnum.ASSETS) {
        expect(values[0].json).toMatchObject({
          value: 'option-1',
          label: { is: 'Valkostur 1', en: 'Option 1' },
        })
      }
    },
  )

  it.each([
    { shouldPopulate: false, submissionServiceUrl: 'service', isMulti: false },
    { shouldPopulate: true, submissionServiceUrl: 'zendesk', isMulti: false },
    { shouldPopulate: true, submissionServiceUrl: 'service', isMulti: true },
  ])(
    'keeps ordinary examples for disabled or ineligible population: %j',
    ({ shouldPopulate, submissionServiceUrl, isMulti }) => {
      const form = {
        submissionServiceUrl,
        sections: [
          {
            screens: [
              {
                isMulti,
                fields: [
                  {
                    fieldType: FieldTypesEnum.CHECKBOX,
                    isPartOfMultiset: true,
                    fieldSettings: { shouldPopulate },
                  },
                ],
              },
            ],
          },
        ],
      } as Form
      const values = service.mapFormToJsonSample(form).fields[0].values
      expect(values).toHaveLength(1)
      expect(values[0]).not.toHaveProperty('displayMetadata')
    },
  )

  it('includes a reserved and a waiting list registration', () => {
    const form = {
      sections: [
        {
          screens: [{ fields: [{ fieldType: FieldTypesEnum.REGISTRATION }] }],
        },
      ],
    } as Form

    const values = service.mapFormToJsonSample(form).fields[0].values

    expect(values.map(({ json }) => json.status)).toEqual([
      RegistrationParticipantStatus.RESERVED,
      RegistrationParticipantStatus.WAITING_LIST,
    ])
    for (const { json } of values) {
      expect(Object.keys(json)).toEqual([
        'name',
        'nationalId',
        'status',
        'email',
        'phoneNumber',
      ])
    }
  })

  it('includes the localized form name in the sample JSON', () => {
    const form = {
      name: { is: 'Heiti eyðublaðs', en: 'Form name' },
      sections: [],
    }

    const sample = service.mapFormToJsonSample(form)

    expect(JSON.parse(JSON.stringify(sample))).toMatchObject({
      formName: { is: 'Heiti eyðublaðs', en: 'Form name' },
    })
  })

  it.each([
    [FamilyTypes.APPLICANT_INFO, ['nationalId', 'name']],
    [FamilyTypes.CHILD, ['nationalId', 'name']],
    [FamilyTypes.NATIONAL_ID_ESTATE, ['nationalId', 'name']],
    [FamilyTypes.SPOUSE, ['nationalId', 'name', 'maritalStatus']],
  ])('selects the value keys for %s', (familyType, expectedKeys) => {
    const form = {
      sections: [
        {
          screens: [
            {
              fields: [
                {
                  fieldType: FieldTypesEnum.FAMILY,
                  fieldSettings: { familyType },
                },
              ],
            },
          ],
        },
      ],
    } as Form

    const sample = service.mapFormToJsonSample(form)
    const field = sample.fields[0]

    expect(field.fieldSettings?.familyType).toBe(familyType)
    expect(Object.keys(field.values[0].json)).toEqual(expectedKeys)
    expect(field.values[0].json).toMatchObject({
      nationalId: '0101302399',
      name: 'Test Nafn',
    })
    if (familyType === FamilyTypes.SPOUSE) {
      expect(field.values[0].json.maritalStatus).toBeTruthy()
    }
  })
})
