import { User } from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import defaults from 'lodash/defaults'
import pick from 'lodash/pick'
import zipObject from 'lodash/zipObject'
import {
  filterDependency,
  filterOnlyParents,
} from '../../../utils/dependenciesHelper'
import { FieldSettingsFactory } from '../../dataTypes/fieldSettings/fieldSettings.factory'
import { Form } from '../forms/models/form.model'
import { ListItem } from '../listItems/models/listItem.model'
import { RegistrationSlot } from '../registrationSlots/models/registrationSlot.model'
import { Screen } from '../screens/models/screen.model'
import { Section } from '../sections/models/section.model'
import { CreateFieldDto } from './models/dto/createField.dto'
import { FieldDto } from './models/dto/field.dto'
import { UpdateFieldDto } from './models/dto/updateField.dto'
import { UpdateFieldsDisplayOrderDto } from './models/dto/updateFieldsDisplayOrder.dto'
import { Field } from './models/field.model'
import { Sequelize } from 'sequelize-typescript'
import omit from 'lodash/omit'

@Injectable()
export class FieldsService {
  constructor(
    @InjectModel(Field)
    private readonly fieldModel: typeof Field,
    @InjectModel(Screen)
    private readonly screenModel: typeof Screen,
    @InjectModel(Section)
    private readonly sectionModel: typeof Section,
    @InjectModel(Form)
    private readonly formModel: typeof Form,
    @InjectModel(ListItem)
    private readonly listItemModel: typeof ListItem,
    @InjectModel(RegistrationSlot)
    private readonly registrationSlotModel: typeof RegistrationSlot,
    private readonly sequelize: Sequelize,
  ) {}

  async findById(id: string): Promise<Field> {
    const field = await this.fieldModel.findByPk(id)

    if (!field) {
      throw new NotFoundException(`Field with id '${id}' not found`)
    }

    return field
  }

  async create(user: User, createFieldDto: CreateFieldDto): Promise<FieldDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const { screenId, fieldType, displayOrder } = createFieldDto

    const screen = await this.screenModel.findByPk(screenId)
    if (!screen) {
      throw new NotFoundException(`Screen with id '${screenId}' not found`)
    }
    const section = await this.sectionModel.findByPk(screen.sectionId)
    if (!section) {
      throw new NotFoundException(
        `Section with id '${screen.sectionId}' not found`,
      )
    }
    const form = await this.formModel.findByPk(section.formId)
    if (!form) {
      throw new NotFoundException(`Form with id '${section.formId}' not found`)
    }
    const formOwnerNationalId = form.organizationNationalId
    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new UnauthorizedException(
        `User does not have permission to create field for screen with id '${screenId}'`,
      )
    }

    const newField: Field = await this.fieldModel.create({
      screenId: screenId,
      fieldType: fieldType,
      displayOrder: displayOrder,
      fieldSettings: FieldSettingsFactory.getDefaultSettings(fieldType),
    } as Field)

    const keys = [
      'id',
      'identifier',
      'screenId',
      'name',
      'displayOrder',
      'informationText',
      'tooltip',
      'isPartOfMultiset',
      'isRequired',
      'fieldType',
      'fieldSettings',
    ]
    const fieldDto: FieldDto = defaults(
      pick(newField, keys),
      zipObject(keys, Array(keys.length).fill(null)),
    ) as FieldDto

    return fieldDto
  }

  async update(
    user: User,
    id: string,
    updateFieldDto: UpdateFieldDto,
  ): Promise<void> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const initialField = await this.findById(id)
    const newFieldType = updateFieldDto.fieldType

    const screen = await this.screenModel.findByPk(initialField.screenId)
    if (!screen) {
      throw new NotFoundException(
        `Screen with id '${initialField.screenId}' not found`,
      )
    }
    const section = await this.sectionModel.findByPk(screen.sectionId)
    if (!section) {
      throw new NotFoundException(
        `Section with id '${screen.sectionId}' not found`,
      )
    }
    await this.sequelize.transaction(async (transaction) => {
      const form = await this.formModel.findByPk(section.formId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      if (!form) {
        throw new NotFoundException(
          `Form with id '${section.formId}' not found`,
        )
      }

      const formOwnerNationalId = form.organizationNationalId
      if (user.nationalId !== formOwnerNationalId && !isAdmin) {
        throw new UnauthorizedException(
          `User does not have permission to update field with id '${id}'`,
        )
      }

      const field = await this.fieldModel.findByPk(id, {
        transaction,
        include: [ListItem],
      })
      if (!field) {
        throw new NotFoundException(`Field with id '${id}' not found`)
      }
      const currentFieldType = field.fieldType

      if (
        currentFieldType === FieldTypesEnum.REGISTRATION &&
        newFieldType != null &&
        newFieldType !== currentFieldType
      ) {
        await this.registrationSlotModel.destroy({
          where: { fieldId: field.id },
          transaction,
        })
      }

      if (
        newFieldType != null &&
        newFieldType !== currentFieldType &&
        (currentFieldType === FieldTypesEnum.DROPDOWN_LIST ||
          currentFieldType === FieldTypesEnum.RADIO_BUTTONS ||
          currentFieldType === FieldTypesEnum.CHECKBOX)
      ) {
        let listItemIds: string[] = []

        if (
          currentFieldType === FieldTypesEnum.DROPDOWN_LIST ||
          currentFieldType === FieldTypesEnum.RADIO_BUTTONS
        ) {
          listItemIds = field.list?.map((item) => item.id) || []
          // TODO: listItems should be deleted from the database as well
          if (
            newFieldType !== FieldTypesEnum.DROPDOWN_LIST &&
            newFieldType !== FieldTypesEnum.RADIO_BUTTONS
          ) {
            await this.listItemModel.destroy({
              where: {
                fieldId: field.id,
              },
              transaction,
            })
          }
        }
        if (
          currentFieldType === FieldTypesEnum.CHECKBOX &&
          typeof field.fieldSettings?.isCheckboxGroup === 'boolean'
        ) {
          listItemIds = field.list?.map((item) => item.id) ?? []
          await this.listItemModel.destroy({
            where: { fieldId: field.id },
            transaction,
          })
        }

        const { dependencies } = form
        const ids =
          currentFieldType === FieldTypesEnum.CHECKBOX
            ? [id, ...listItemIds]
            : listItemIds.length > 0
            ? listItemIds
            : id
        const newDependencies = filterOnlyParents(dependencies, ids)
        form.dependencies = newDependencies
        await form.save({ transaction })
      }

      const nextFieldSettings =
        updateFieldDto.fieldSettings === undefined
          ? field.fieldSettings
          : updateFieldDto.fieldSettings
      const nextIsCheckboxGroup =
        Boolean(nextFieldSettings?.isCheckboxGroup) &&
        !(
          nextFieldSettings?.shouldPopulate === true &&
          form.submissionServiceUrl !== 'zendesk'
        )

      if (
        currentFieldType === FieldTypesEnum.CHECKBOX &&
        field.fieldSettings?.isCheckboxGroup &&
        !nextIsCheckboxGroup &&
        (newFieldType == null || newFieldType === FieldTypesEnum.CHECKBOX)
      ) {
        const optionIds = field.list?.map((item) => item.id) ?? []
        field.list = []
        if (optionIds.length > 0) {
          await this.listItemModel.destroy({
            where: { fieldId: id },
            transaction,
          })
          if (
            form.dependencies?.some((dependency) =>
              optionIds.includes(dependency.parentProp),
            )
          ) {
            form.dependencies = filterOnlyParents(form.dependencies, optionIds)
            await form.save({ transaction })
          }
        }
      }

      Object.assign(field, updateFieldDto)
      if (
        field.fieldType === FieldTypesEnum.CHECKBOX &&
        field.fieldSettings?.shouldPopulate &&
        form.submissionServiceUrl !== 'zendesk'
      ) {
        field.fieldSettings = {
          ...field.fieldSettings,
          isCheckboxGroup: false,
        }
      }
      if (
        field.fieldType === FieldTypesEnum.CHECKBOX &&
        field.fieldSettings?.isCheckboxGroup
      ) {
        field.isPartOfMultiset = false
      }

      if (form.submissionServiceUrl === 'zendesk' && field.fieldSettings) {
        field.fieldSettings = omit(field.fieldSettings, [
          'shouldPopulate',
          'inputFieldIds',
          'isReadonly',
        ])
      } else if (
        updateFieldDto.fieldSettings &&
        (!updateFieldDto.fieldSettings.shouldPopulate ||
          (field.fieldType === FieldTypesEnum.CHECKBOX &&
            field.fieldSettings?.isCheckboxGroup))
      ) {
        field.fieldSettings = omit(
          field.fieldSettings,
          field.fieldSettings?.isCheckboxGroup
            ? ['shouldPopulate', 'inputFieldIds', 'isReadonly']
            : ['isReadonly'],
        )
      }
      if (
        ((field.fieldType === FieldTypesEnum.CHECKBOX &&
          field.fieldSettings?.isCheckboxGroup) ||
          field.fieldSettings?.shouldPopulate) &&
        form.dependencies?.some((dependency) => dependency.parentProp === id)
      ) {
        form.dependencies = filterOnlyParents(form.dependencies, id)
        await form.save({ transaction })
      }
      await field.save({ transaction })
    })
  }

  async updateDisplayOrder(
    user: User,
    updateFieldsDisplayOrderDto: UpdateFieldsDisplayOrderDto,
  ): Promise<void> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const { fieldsDisplayOrderDto } = updateFieldsDisplayOrderDto

    for (let i = 0; i < fieldsDisplayOrderDto.length; i++) {
      const field = await this.fieldModel.findByPk(fieldsDisplayOrderDto[i].id)

      if (!field) {
        throw new NotFoundException(
          `Field with id '${fieldsDisplayOrderDto[i].id}' not found`,
        )
      }

      const screen = await this.screenModel.findByPk(field.screenId)
      if (!screen) {
        throw new NotFoundException(
          `Screen with id '${field.screenId}' not found`,
        )
      }
      const section = await this.sectionModel.findByPk(screen.sectionId)
      if (!section) {
        throw new NotFoundException(
          `Section with id '${screen.sectionId}' not found`,
        )
      }
      const form = await this.formModel.findByPk(section.formId)
      if (!form) {
        throw new NotFoundException(
          `Form with id '${section.formId}' not found`,
        )
      }

      const formOwnerNationalId = form.organizationNationalId
      if (user.nationalId !== formOwnerNationalId && !isAdmin) {
        throw new UnauthorizedException(
          `User does not have permission to update display order of field with id '${field.id}'`,
        )
      }

      await field.update({
        displayOrder: i,
        screenId: fieldsDisplayOrderDto[i].screenId,
      })
    }
  }

  async delete(user: User, id: string): Promise<void> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const field = await this.fieldModel.findByPk(id, { include: [ListItem] })

    if (!field) {
      throw new NotFoundException(`Field with id '${id}' not found`)
    }
    // Make sure to delete all instances of the fieldId in the dependencies array

    const screen = await this.screenModel.findByPk(field.screenId)
    if (!screen) {
      throw new NotFoundException(
        `Screen with id '${field.screenId}' not found`,
      )
    }
    const section = await this.sectionModel.findByPk(screen.sectionId)
    if (!section) {
      throw new NotFoundException(
        `Section with id '${screen.sectionId}' not found`,
      )
    }
    const form = await this.formModel.findByPk(section.formId)
    if (!form) {
      throw new NotFoundException(`Form with id '${section.formId}' not found`)
    }

    const formOwnerNationalId = form.organizationNationalId
    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new UnauthorizedException(
        `User does not have permission to delete field with id '${id}'`,
      )
    }

    let listItemIds: string[] = []

    if (
      field.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
      field.fieldType === FieldTypesEnum.RADIO_BUTTONS ||
      field.fieldType === FieldTypesEnum.CHECKBOX
    ) {
      // If the field is a dropdown or radio buttons, we need to remove any dependencies that reference its options
      listItemIds = field.list?.map((item) => item.id) || []
    }

    const { dependencies } = form
    const idsToRemove = [id, ...listItemIds]
    const newDependencies = filterDependency(dependencies, idsToRemove)
    form.dependencies = newDependencies
    await form.save()

    await field.destroy()
  }
}
