import { User } from '@island.is/auth-nest-tools'
import { validate } from 'class-validator'

import { ListItem } from '../listItems/models/listItem.model'
import { UpdateScreenDto } from './models/dto/updateScreen.dto'
import { ScreensService } from './screens.service'

describe('UpdateScreenDto inputFieldIds', () => {
  it.each([
    { inputFieldIds: undefined, valid: true },
    { inputFieldIds: null, valid: true },
    { inputFieldIds: [], valid: true },
    {
      inputFieldIds: ['92b84bd5-f7f9-4dff-a297-5a23594fceb2'],
      valid: true,
    },
    { inputFieldIds: ['not-a-uuid'], valid: false },
    {
      inputFieldIds: ['92b84bd5-f7f9-4dff-a297-5a23594fceb2', 'invalid'],
      valid: false,
    },
  ])(
    'accepts inputFieldIds=$inputFieldIds: $valid',
    async ({ inputFieldIds, valid }) => {
      const dto = Object.assign(new UpdateScreenDto(), { inputFieldIds })
      expect(await validate(dto)).toHaveLength(valid ? 0 : 1)
    },
  )
})

describe('ScreensService.update', () => {
  const user = { nationalId: 'owner', scope: [] } as unknown as User

  const setup = (submissionServiceUrl = 'external') => {
    const screen = {
      id: 'screen-id',
      identifier: 'existing-identifier',
      sectionId: 'section-id',
      name: { is: '', en: '' },
      inputFieldIds: ['previous-field'],
      save: jest.fn().mockResolvedValue(undefined),
    }
    const transaction = { LOCK: { UPDATE: 'UPDATE' } }
    const formModel = {
      findByPk: jest.fn().mockResolvedValue({
        organizationNationalId: user.nationalId,
        submissionServiceUrl,
      }),
    }
    const service = Object.assign(Object.create(ScreensService.prototype), {
      screenModel: { findByPk: jest.fn().mockResolvedValue(screen) },
      sectionModel: {
        findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
      },
      formModel,
      sequelize: { transaction: jest.fn((callback) => callback(transaction)) },
    }) as ScreensService

    return { service, screen, formModel, transaction }
  }

  it.each(['external', 'zendesk'])(
    'prevents old validation snapshots from restoring connections for %s',
    async (submissionServiceUrl) => {
      const { service, screen, formModel, transaction } =
        setup(submissionServiceUrl)
      await service.update(user, screen.id, {
        name: { is: 'Edited name', en: '' },
        shouldValidate: true,
        inputFieldIds: ['updated-field'],
      })
      expect(screen).toMatchObject({
        name: { is: 'Edited name', en: '' },
        shouldValidate: submissionServiceUrl !== 'zendesk',
        inputFieldIds:
          submissionServiceUrl === 'zendesk' ? [] : ['updated-field'],
      })
      expect(formModel.findByPk).toHaveBeenCalledWith('form-id', {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      expect(screen.save).toHaveBeenCalledWith({ transaction })
    },
  )

  it.each([
    { name: { is: 'Edited name', en: '' } },
    { name: { is: 'Edited name', en: '' }, inputFieldIds: undefined },
    { name: { is: 'Edited name', en: '' }, inputFieldIds: null },
  ])('preserves saved connections for update %j', async (update) => {
    const { service, screen } = setup()

    await service.update(user, screen.id, update)

    expect(screen.inputFieldIds).toEqual(['previous-field'])
    expect(screen.name).toEqual(update.name)
    expect(screen.save).toHaveBeenCalledTimes(1)
  })

  it('clears saved connections when given an empty array', async () => {
    const { service, screen } = setup()

    await service.update(user, screen.id, { inputFieldIds: [] })

    expect(screen.inputFieldIds).toEqual([])
    expect(screen.save).toHaveBeenCalledTimes(1)
  })

  it.each([null, undefined])(
    'preserves the name when the update contains %s',
    async (name) => {
      const { service, screen } = setup()
      screen.name = { is: 'Existing screen', en: 'Existing screen' }
      const update = Object.assign(new UpdateScreenDto(), {
        name,
        isMulti: false,
        multiMax: 0,
      })

      await service.update(user, screen.id, update)

      expect(screen.name).toEqual({
        is: 'Existing screen',
        en: 'Existing screen',
      })
      expect(screen).toMatchObject({ isMulti: false, multiMax: 0 })
      expect(screen.save).toHaveBeenCalledTimes(1)
    },
  )

  it('preserves the name when it is omitted', async () => {
    const { service, screen } = setup()
    screen.name = { is: 'Existing screen', en: 'Existing screen' }

    await service.update(user, screen.id, { identifier: 'new-identifier' })

    expect(screen.name).toEqual({
      is: 'Existing screen',
      en: 'Existing screen',
    })
    expect(screen.identifier).toBe('new-identifier')
    expect(screen.save).toHaveBeenCalledTimes(1)
  })

  it('allows clearing both name translations', async () => {
    const { service, screen } = setup()
    screen.name = { is: 'Existing screen', en: 'Existing screen' }

    await service.update(user, screen.id, { name: { is: '', en: '' } })

    expect(screen.name).toEqual({ is: '', en: '' })
    expect(screen.save).toHaveBeenCalledTimes(1)
  })

  it.each([null, undefined])(
    'preserves the identifier when the update contains %s',
    async (identifier) => {
      const { service, screen } = setup()
      const name = { is: 'Updated screen', en: 'Updated screen' }

      await service.update(user, screen.id, {
        identifier,
        name,
      } as unknown as UpdateScreenDto)

      expect(screen.identifier).toBe('existing-identifier')
      expect(screen.name).toEqual(name)
      expect(screen.save).toHaveBeenCalledTimes(1)
    },
  )

  it('preserves the identifier when it is omitted', async () => {
    const { service, screen } = setup()

    await service.update(user, screen.id, { name: { is: 'Updated', en: '' } })

    expect(screen.identifier).toBe('existing-identifier')
    expect(screen.save).toHaveBeenCalledTimes(1)
  })

  it.each(['new-identifier', ''])(
    'updates the identifier to "%s"',
    async (identifier) => {
      const { service, screen } = setup()

      await service.update(user, screen.id, { identifier })

      expect(screen.identifier).toBe(identifier)
      expect(screen.save).toHaveBeenCalledTimes(1)
    },
  )
})

describe('ScreensService.create', () => {
  it('returns the generated identifier so subsequent updates retain it', async () => {
    const user = { nationalId: 'owner', scope: [] } as unknown as User
    const screen = {
      id: 'screen-id',
      identifier: 'generated-identifier',
      sectionId: 'section-id',
      save: jest.fn().mockResolvedValue(undefined),
    }
    const screenModel = Object.assign(
      jest.fn().mockImplementation(() => screen),
      { findByPk: jest.fn() },
    )
    const service = Object.assign(Object.create(ScreensService.prototype), {
      screenModel,
      sectionModel: {
        findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
      },
      formModel: {
        findByPk: jest.fn().mockResolvedValue({
          organizationNationalId: user.nationalId,
        }),
      },
    }) as ScreensService

    const result = await service.create(user, {
      sectionId: screen.sectionId,
      displayOrder: 0,
    })

    expect(result).toEqual({
      id: screen.id,
      identifier: screen.identifier,
      sectionId: screen.sectionId,
    })
    expect(screen.save).toHaveBeenCalledTimes(1)
  })
})

describe('ScreensService.delete', () => {
  it.each([
    { fields: [] },
    { fields: [{ id: 'field-id', list: [{ id: 'option-id' }] }] },
  ])(
    'removes references to the screen and its descendants: %j',
    async ({ fields }) => {
      const user = { nationalId: 'owner', scope: [] } as unknown as User
      const screen = {
        id: 'screen-id',
        sectionId: 'section-id',
        fields,
        $get: jest.fn().mockResolvedValue(fields),
        destroy: jest.fn().mockResolvedValue(undefined),
      }
      const form = {
        organizationNationalId: user.nationalId,
        dependencies: [
          { parentProp: 'screen-id', childProps: ['kept-id'] },
          ...(fields.length
            ? [{ parentProp: 'option-id', childProps: ['kept-id'] }]
            : []),
          {
            parentProp: 'kept-parent',
            childProps: [
              'screen-id',
              ...(fields.length ? ['field-id', 'option-id'] : []),
              'kept-id',
            ],
          },
        ],
        save: jest.fn().mockResolvedValue(undefined),
      }
      const service = Object.assign(Object.create(ScreensService.prototype), {
        screenModel: { findByPk: jest.fn().mockResolvedValue(screen) },
        sectionModel: {
          findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
        },
        formModel: { findByPk: jest.fn().mockResolvedValue(form) },
      }) as ScreensService

      await service.delete(user, screen.id)

      expect(screen.$get).toHaveBeenCalledWith('fields', {
        include: [ListItem],
      })
      expect(form.dependencies).toEqual([
        { parentProp: 'kept-parent', childProps: ['kept-id'] },
      ])
      expect(form.save).toHaveBeenCalledTimes(1)
      expect(screen.destroy).toHaveBeenCalledTimes(1)
    },
  )
})
