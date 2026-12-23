import { User } from '@island.is/auth-nest-tools'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { plainToInstance } from 'class-transformer'
import { validateSync } from 'class-validator'

import { FieldsService } from './fields.service'
import { ListItem } from '../listItems/models/listItem.model'
import { Field } from './models/field.model'
import { UpdateFieldDto } from './models/dto/updateField.dto'

describe('FieldsService.create', () => {
  it('persists and returns the default upload settings for new FILE fields', async () => {
    const user = { nationalId: 'owner', scope: [] } as unknown as User
    const create = jest.fn(async (field: Partial<Field>) => ({
      ...field,
      id: 'field-id',
    }))
    const service = Object.assign(Object.create(FieldsService.prototype), {
      fieldModel: { create },
      screenModel: {
        findByPk: jest.fn().mockResolvedValue({ sectionId: 'section-id' }),
      },
      sectionModel: {
        findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
      },
      formModel: {
        findByPk: jest.fn().mockResolvedValue({
          organizationNationalId: user.nationalId,
        }),
      },
    }) as FieldsService
    const input = {
      screenId: 'screen-id',
      fieldType: FieldTypesEnum.FILE,
      displayOrder: 0,
    }
    const fileSettings = {
      maxFiles: 1,
      fileTypes: '.pdf',
      fileMaxSize: 10485760,
    }

    const result = await service.create(user, input)

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        ...input,
        fieldSettings: expect.objectContaining(fileSettings),
      }),
    )
    expect(result.fieldSettings).toMatchObject(fileSettings)
  })
})

describe('FieldsService.update', () => {
  const user = { nationalId: 'owner', scope: [] } as unknown as User
  const fieldTypes = [
    FieldTypesEnum.CHECKBOX,
    FieldTypesEnum.DROPDOWN_LIST,
    FieldTypesEnum.RADIO_BUTTONS,
  ]

  const setup = (fieldType: string, submissionServiceUrl = 'external') => {
    const field = {
      id: 'field-id',
      identifier: 'old-identifier',
      screenId: 'screen-id',
      fieldType,
      list: [{ id: 'list-item-id' }],
      save: jest.fn().mockResolvedValue(undefined),
    }
    const parentProp =
      fieldType === FieldTypesEnum.CHECKBOX ? field.id : field.list[0].id
    const dependencies = [
      { parentProp, childProps: ['child-id'] },
      { parentProp: 'other-parent-id', childProps: ['other-child-id'] },
    ]
    const form = {
      organizationNationalId: user.nationalId,
      dependencies,
      submissionServiceUrl,
      save: jest.fn().mockResolvedValue(undefined),
    }
    const destroy = jest.fn().mockResolvedValue(1)
    const transaction = { LOCK: { UPDATE: 'UPDATE' } }
    const formModel = { findByPk: jest.fn().mockResolvedValue(form) }
    const fieldModel = { findByPk: jest.fn().mockResolvedValue(field) }
    const service = Object.assign(Object.create(FieldsService.prototype), {
      fieldModel,
      screenModel: {
        findByPk: jest.fn().mockResolvedValue({ sectionId: 'section-id' }),
      },
      sectionModel: {
        findByPk: jest.fn().mockResolvedValue({ formId: 'form-id' }),
      },
      formModel,
      listItemModel: { destroy },
      sequelize: { transaction: jest.fn((callback) => callback(transaction)) },
    }) as FieldsService

    return {
      service,
      field,
      form,
      dependencies,
      destroy,
      transaction,
      formModel,
      fieldModel,
    }
  }

  it.each([
    [FieldTypesEnum.TEXTBOX, true],
    [FieldTypesEnum.REGISTRATION, false],
    [undefined, false],
  ])(
    'deletes registration slots only when the type changes (new type=%s)',
    async (fieldType, shouldDelete) => {
      const { service, field, transaction } = setup(FieldTypesEnum.REGISTRATION)
      const registrationSlotModel = { destroy: jest.fn().mockResolvedValue(1) }
      Object.assign(service, { registrationSlotModel })

      await service.update(user, field.id, { fieldType })

      if (shouldDelete) {
        expect(registrationSlotModel.destroy).toHaveBeenCalledWith({
          where: { fieldId: field.id },
          transaction,
        })
      } else {
        expect(registrationSlotModel.destroy).not.toHaveBeenCalled()
      }
    },
  )

  it.each([false, true])(
    'removes only field-parent dependencies when saving group mode (previous group=%s)',
    async (isCheckboxGroup) => {
      const { service, field, form, transaction } = setup(
        FieldTypesEnum.CHECKBOX,
      )
      Object.assign(field, { fieldSettings: { isCheckboxGroup } })
      form.dependencies.push(
        { parentProp: 'list-item-id', childProps: ['option-child'] },
        { parentProp: 'incoming', childProps: [field.id, 'other-child'] },
      )
      const kept = form.dependencies.slice(1)

      await service.update(user, field.id, {
        fieldSettings: { isCheckboxGroup: true },
      })

      expect(form.dependencies).toEqual(kept)
      expect(form.save).toHaveBeenCalledTimes(1)
      expect(form.save).toHaveBeenCalledWith({ transaction })
      expect(field.save).toHaveBeenCalledWith({ transaction })
    },
  )

  it('preserves field-parent dependencies when saving single-checkbox mode', async () => {
    const { service, field, form, dependencies } = setup(
      FieldTypesEnum.CHECKBOX,
    )
    await service.update(user, field.id, {
      fieldSettings: { isCheckboxGroup: false },
    })
    expect(form.dependencies).toBe(dependencies)
    expect(form.save).not.toHaveBeenCalled()
  })

  it.each([FieldTypesEnum.CHECKBOX, FieldTypesEnum.TEXTBOX])(
    'removes only field-parent dependencies transactionally when enabling Populate for %s',
    async (fieldType) => {
      const { service, field, form, transaction } = setup(fieldType)
      const kept = [
        { parentProp: 'list-item-id', childProps: ['option-child'] },
        { parentProp: 'incoming', childProps: [field.id, 'other-child'] },
      ]
      form.dependencies = [
        { parentProp: field.id, childProps: ['child'] },
        ...kept,
      ]
      await service.update(user, field.id, {
        fieldSettings: { shouldPopulate: true },
      })
      expect(form.dependencies).toEqual(kept)
      expect(form.save).toHaveBeenCalledTimes(1)
      expect(form.save).toHaveBeenCalledWith({ transaction })
      expect(field.save).toHaveBeenCalledWith({ transaction })
    },
  )

  it('keeps field-parent dependencies when disabling Populate', async () => {
    const { service, field, form, dependencies } = setup(
      FieldTypesEnum.CHECKBOX,
    )
    Object.assign(field, { fieldSettings: { shouldPopulate: true } })
    await service.update(user, field.id, {
      fieldSettings: { shouldPopulate: false },
    })
    expect(form.dependencies).toBe(dependencies)
    expect(form.save).not.toHaveBeenCalled()
  })

  it.each([undefined, false, true])(
    'replaces checkbox lists with Populate transactionally (incoming group flag: %s)',
    async (isCheckboxGroup) => {
      const { service, field, form, destroy, transaction } = setup(
        FieldTypesEnum.CHECKBOX,
      )
      Object.assign(field, { fieldSettings: { isCheckboxGroup: true } })
      const kept = [
        { parentProp: 'incoming', childProps: [field.id] },
        { parentProp: 'other-parent', childProps: ['other-child'] },
      ]
      form.dependencies = [
        { parentProp: field.id, childProps: ['child'] },
        { parentProp: 'list-item-id', childProps: ['option-child'] },
        ...kept,
      ]
      await service.update(user, field.id, {
        fieldSettings: {
          shouldPopulate: true,
          isCheckboxGroup,
          inputFieldIds: ['input'],
        },
      })
      expect(destroy).toHaveBeenCalledWith({
        where: { fieldId: field.id },
        transaction,
      })
      expect(field).toMatchObject({
        list: [],
        fieldSettings: {
          shouldPopulate: true,
          isCheckboxGroup: false,
          inputFieldIds: ['input'],
        },
      })
      expect(form.dependencies).toEqual(kept)
      expect(form.save).toHaveBeenCalledWith({ transaction })
      expect(field.save).toHaveBeenCalledWith({ transaction })
    },
  )

  it('deletes all group options and only their parent dependencies when switching to single mode', async () => {
    const { service, field, form, destroy, transaction } = setup(
      FieldTypesEnum.CHECKBOX,
    )
    Object.assign(field, {
      fieldSettings: { isCheckboxGroup: true },
      list: [{ id: 'list-item-id' }, { id: 'second-option' }],
    })
    const kept = [
      ...form.dependencies,
      { parentProp: 'incoming', childProps: [field.id, 'other-child'] },
    ]
    form.dependencies = [
      ...kept,
      { parentProp: 'list-item-id', childProps: ['first-child'] },
      { parentProp: 'second-option', childProps: ['second-child'] },
    ]

    await service.update(user, field.id, {
      fieldSettings: { isCheckboxGroup: false },
    })

    expect(destroy).toHaveBeenCalledTimes(1)
    expect(destroy).toHaveBeenCalledWith({
      where: { fieldId: field.id },
      transaction,
    })
    expect(form.dependencies).toEqual(kept)
    expect(form.save).toHaveBeenCalledWith({ transaction })
    expect(field).toMatchObject({ fieldSettings: { isCheckboxGroup: false } })
    expect(field.save).toHaveBeenCalledWith({ transaction })
  })

  it('deletes group options even when they have no parent dependencies', async () => {
    const { service, field, form, destroy } = setup(FieldTypesEnum.CHECKBOX)
    Object.assign(field, { fieldSettings: { isCheckboxGroup: true } })
    await service.update(user, field.id, {
      fieldSettings: { isCheckboxGroup: false },
    })
    expect(destroy).toHaveBeenCalledTimes(1)
    expect(form.save).not.toHaveBeenCalled()
  })

  it.each([{}, { isLarge: true }])(
    'cleans up options when replacement settings omit group mode (%j)',
    async (fieldSettings) => {
      const { service, field, form, destroy, transaction } = setup(
        FieldTypesEnum.CHECKBOX,
      )
      Object.assign(field, { fieldSettings: { isCheckboxGroup: true } })
      const kept = [...form.dependencies]
      form.dependencies.push({
        parentProp: 'list-item-id',
        childProps: ['option-child'],
      })

      await service.update(user, field.id, { fieldSettings })

      expect(destroy).toHaveBeenCalledWith({
        where: { fieldId: field.id },
        transaction,
      })
      expect(field).toMatchObject({ list: [], fieldSettings })
      expect(form.dependencies).toEqual(kept)
      expect(form.save).toHaveBeenCalledWith({ transaction })
    },
  )

  it('preserves checkbox-group options and connections when settings are omitted', async () => {
    const { service, field, form, destroy } = setup(FieldTypesEnum.CHECKBOX)
    Object.assign(field, { fieldSettings: { isCheckboxGroup: true } })
    form.dependencies = [
      { parentProp: 'list-item-id', childProps: ['option-child'] },
    ]
    const dependencies = [...form.dependencies]
    await service.update(user, field.id, { name: { is: 'Updated', en: '' } })
    expect(destroy).not.toHaveBeenCalled()
    expect(field).toMatchObject({
      list: [{ id: 'list-item-id' }],
      fieldSettings: { isCheckboxGroup: true },
    })
    expect(form.dependencies).toEqual(dependencies)
    expect(form.save).not.toHaveBeenCalled()
  })

  it('uses settings read after the form lock for a name-only Zendesk update', async () => {
    const { service, field, fieldModel, formModel, transaction } = setup(
      FieldTypesEnum.TEXTBOX,
      'zendesk',
    )
    const stale = {
      ...field,
      fieldSettings: {
        isLarge: false,
        maxLength: 10,
        shouldPopulate: true,
        inputFieldIds: ['previous-field'],
      },
    }
    const current = {
      ...field,
      fieldSettings: {
        isLarge: true,
        maxLength: 50,
        shouldPopulate: false,
        inputFieldIds: [],
      },
      save: jest.fn().mockResolvedValue(undefined),
    }
    fieldModel.findByPk
      .mockResolvedValueOnce(stale)
      .mockResolvedValueOnce(current)

    await service.update(user, field.id, {
      name: { is: 'Updated name', en: '' },
    })

    expect(current).toMatchObject({
      name: { is: 'Updated name', en: '' },
      fieldSettings: { isLarge: true, maxLength: 50 },
    })
    expect(current.fieldSettings).not.toHaveProperty('shouldPopulate')
    expect(current.fieldSettings).not.toHaveProperty('inputFieldIds')
    expect(stale.save).not.toHaveBeenCalled()
    expect(current.save).toHaveBeenCalledWith({ transaction })
    expect(fieldModel.findByPk).toHaveBeenNthCalledWith(2, field.id, {
      transaction,
      include: [ListItem],
    })
    expect(formModel.findByPk.mock.invocationCallOrder[0]).toBeLessThan(
      fieldModel.findByPk.mock.invocationCallOrder[1],
    )
  })

  it('reports a field removed before the locked reload instead of saving its old snapshot', async () => {
    const { service, field, fieldModel } = setup(
      FieldTypesEnum.TEXTBOX,
      'zendesk',
    )
    fieldModel.findByPk.mockResolvedValueOnce(field).mockResolvedValueOnce(null)
    await expect(
      service.update(user, field.id, { name: { is: 'Updated name', en: '' } }),
    ).rejects.toThrow(`Field with id '${field.id}' not found`)
    expect(field.save).not.toHaveBeenCalled()
  })

  it.each([
    ['external', true],
    ['external', false],
    ['zendesk', true],
  ])(
    'preserves edits for %s with populate=%s',
    async (submissionServiceUrl, shouldPopulate) => {
      const { service, field, formModel, transaction } = setup(
        FieldTypesEnum.TEXTBOX,
        submissionServiceUrl,
      )
      const settings = {
        shouldPopulate,
        isReadonly: true,
        inputFieldIds: ['previous-field'],
        isLarge: true,
      }
      await service.update(user, field.id, {
        name: { is: 'Edited name', en: '' },
        fieldSettings: settings,
      })
      expect(field).toEqual(
        expect.objectContaining({
          name: { is: 'Edited name', en: '' },
          fieldSettings:
            submissionServiceUrl === 'zendesk'
              ? { isLarge: true }
              : {
                  shouldPopulate,
                  inputFieldIds: ['previous-field'],
                  isLarge: true,
                  ...(shouldPopulate && { isReadonly: true }),
                },
        }),
      )
      expect(formModel.findByPk).toHaveBeenCalledWith('form-id', {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      expect(field.save).toHaveBeenCalledWith({ transaction })
    },
  )
  it('rejects the removed description property in field updates', () => {
    const input = plainToInstance(UpdateFieldDto, {
      description: { is: 'Legacy description', en: '' },
    })

    expect(
      validateSync(input, { whitelist: true, forbidNonWhitelisted: true }),
    ).toEqual([
      expect.objectContaining({
        property: 'description',
        constraints: { whitelistValidation: expect.any(String) },
      }),
    ])
  })

  it('rejects the removed hasDescription setting in field updates', () => {
    const input = plainToInstance(UpdateFieldDto, {
      fieldSettings: { hasDescription: true },
    })

    expect(
      validateSync(input, { whitelist: true, forbidNonWhitelisted: true }),
    ).toMatchObject([
      {
        property: 'fieldSettings',
        children: [
          {
            property: 'hasDescription',
            constraints: { whitelistValidation: expect.any(String) },
          },
        ],
      },
    ])
  })

  it('updates independent information and tooltip content', async () => {
    const { service, field } = setup(FieldTypesEnum.TEXTBOX)
    const informationText = { is: 'Instructions', en: '' }
    const tooltip = { is: 'Help', en: '' }

    await service.update(user, field.id, {
      informationText,
      tooltip,
      fieldSettings: { isLarge: true },
    })

    expect(field).toMatchObject({
      informationText,
      tooltip,
      fieldSettings: { isLarge: true },
    })
  })

  it('updates localized checkbox sublabels directly', async () => {
    const { service, field } = setup(FieldTypesEnum.CHECKBOX)
    const subLabel = { is: 'Checkbox help', en: '' }

    await service.update(user, field.id, {
      fieldSettings: { isLarge: true, subLabel },
    })

    expect(field).toMatchObject({
      fieldSettings: { isLarge: true, subLabel },
    })
    expect(field).not.toHaveProperty('description')
  })

  it.each([true, false])(
    'discards retained checkbox options when changing the field type (group mode: %s)',
    async (isCheckboxGroup) => {
      const { service, field, form, destroy, transaction, fieldModel } = setup(
        FieldTypesEnum.CHECKBOX,
      )
      Object.assign(field, { fieldSettings: { isCheckboxGroup } })
      form.dependencies.push({
        parentProp: 'list-item-id',
        childProps: ['option-child'],
      })

      await service.update(user, field.id, {
        fieldType: FieldTypesEnum.TEXTBOX,
      })

      expect(destroy).toHaveBeenCalledWith({
        where: { fieldId: field.id },
        transaction,
      })
      expect(form.dependencies).toEqual([
        { parentProp: 'other-parent-id', childProps: ['other-child-id'] },
      ])
      expect(fieldModel.findByPk).toHaveBeenNthCalledWith(2, field.id, {
        transaction,
        include: [ListItem],
      })
    },
  )

  describe.each(fieldTypes)('%s', (fieldType) => {
    it.each([false, true])(
      'preserves dependencies when renaming (includes field type: %s)',
      async (includeFieldType) => {
        const { service, field, form, dependencies, destroy } = setup(fieldType)

        await service.update(user, field.id, {
          identifier: 'new-identifier',
          ...(includeFieldType ? { fieldType } : {}),
        })

        expect(field.identifier).toBe('new-identifier')
        expect(field.save).toHaveBeenCalledTimes(1)
        expect(form.dependencies).toBe(dependencies)
        expect(form.save).not.toHaveBeenCalled()
        expect(destroy).not.toHaveBeenCalled()
      },
    )

    it('still removes parent dependencies when the field type changes', async () => {
      const { service, field, form, dependencies, destroy } = setup(fieldType)

      await service.update(user, field.id, {
        fieldType: FieldTypesEnum.TEXTBOX,
      })

      expect(form.dependencies).toEqual([dependencies[1]])
      expect(form.save).toHaveBeenCalledTimes(1)
      expect(field.fieldType).toBe(FieldTypesEnum.TEXTBOX)
      expect(field.save).toHaveBeenCalledTimes(1)
      if (fieldType === FieldTypesEnum.CHECKBOX) {
        expect(destroy).not.toHaveBeenCalled()
      } else {
        expect(destroy).toHaveBeenCalledWith({
          where: { fieldId: field.id },
          transaction: expect.anything(),
        })
      }
    })
  })

  it.each(fieldTypes)(
    'removes field and option references when deleting %s',
    async (fieldType) => {
      const { service, field, form } = setup(fieldType)
      const fieldDestroy = jest.fn().mockResolvedValue(undefined)
      Object.assign(field, { destroy: fieldDestroy })
      form.dependencies.push({
        parentProp: 'kept-parent',
        childProps: [field.id, 'list-item-id', 'kept-child'],
      })
      if (fieldType === FieldTypesEnum.CHECKBOX) {
        form.dependencies.push({
          parentProp: 'list-item-id',
          childProps: ['option-child'],
        })
      }

      await service.delete(user, field.id)

      expect(form.dependencies).toEqual([
        { parentProp: 'other-parent-id', childProps: ['other-child-id'] },
        { parentProp: 'kept-parent', childProps: ['kept-child'] },
      ])
      expect(form.save).toHaveBeenCalledTimes(1)
      expect(fieldDestroy).toHaveBeenCalledTimes(1)
    },
  )
})
