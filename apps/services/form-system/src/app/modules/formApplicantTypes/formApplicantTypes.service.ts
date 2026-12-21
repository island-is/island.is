import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/sequelize'
import { Form } from '../forms/models/form.model'
import { CreateFormApplicantTypeDto } from './models/dto/createFormApplicantType.dto'
import defaults from 'lodash/defaults'
import pick from 'lodash/pick'
import zipObject from 'lodash/zipObject'
import { ApplicantTypes } from '../../dataTypes/applicantTypes/applicantType.model'
import {
  applicantNameDefaults,
  ApplicantTypesEnum,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/shared'
import { ScreenDto } from '../screens/models/dto/screen.dto'
import { Field } from '../fields/models/field.model'
import { Screen } from '../screens/models/screen.model'
import { Section } from '../sections/models/section.model'
import { FieldSettings } from '../../dataTypes/fieldSettings/fieldSettings.model'
import { FieldDto } from '../fields/models/dto/field.dto'
import { DeleteFormApplicantTypeDto } from './models/dto/deleteFormApplicantType.dto'
import { Sequelize } from 'sequelize-typescript'
import { Transaction } from 'sequelize'
import { User } from '@island.is/auth-nest-tools'
import { AdminPortalScope } from '@island.is/auth/scopes'

@Injectable()
export class FormApplicantTypesService {
  constructor(
    @InjectModel(Form)
    private readonly formModel: typeof Form,
    @InjectModel(Screen)
    private readonly screenModel: typeof Screen,
    @InjectModel(Field)
    private readonly fieldModel: typeof Field,
    private readonly sequelize: Sequelize,
  ) {}

  async create(
    user: User,
    createFormApplicantTypeDto: CreateFormApplicantTypeDto,
  ): Promise<ScreenDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const applicantType = ApplicantTypes.find(
      (applicantType) =>
        applicantType.id === createFormApplicantTypeDto.applicantTypeId,
    )

    if (!applicantType) {
      throw new NotFoundException(
        `Form applicant type with id '${createFormApplicantTypeDto.applicantTypeId}' not found`,
      )
    }

    return this.sequelize.transaction(async (transaction) => {
      const form = await this.formModel.findByPk(
        createFormApplicantTypeDto.formId,
        {
          transaction,
          lock: Transaction.LOCK.UPDATE,
          include: [
            {
              model: Section,
              as: 'sections',
              where: { sectionType: SectionTypes.PARTIES },
            },
          ],
        },
      )

      if (!form) {
        throw new NotFoundException(
          `Form with id '${createFormApplicantTypeDto.formId}' not found`,
        )
      }

      const formOwnerNationalId = form.organizationNationalId
      if (user.nationalId !== formOwnerNationalId && !isAdmin) {
        throw new UnauthorizedException(
          `User does not have permission to create form applicant type with id '${createFormApplicantTypeDto.applicantTypeId}'`,
        )
      }

      // Read after acquiring the form lock so concurrent creates see the first insert.
      const sectionId = form.sections[0].id
      const screens = await this.screenModel.findAll({
        where: { sectionId },
        include: [
          {
            model: Field,
            as: 'fields',
            where: { fieldType: FieldTypesEnum.APPLICANT },
          },
        ],
        transaction,
      })
      for (const screen of screens) {
        const field = screen.fields.find(
          (field) => field.fieldSettings?.applicantType === applicantType.id,
        )
        if (field) {
          return this.mapToScreenDto(screen, field)
        }
      }

      const displayOrder =
        applicantType.id === ApplicantTypesEnum.LEGAL_ENTITY ||
        applicantType.id ===
          ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER ||
        applicantType.id === ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION ||
        applicantType.id === ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN
          ? 1
          : 0

      const newScreen = await this.screenModel.create(
        {
          sectionId,
          name: applicantType.description,
          displayOrder: displayOrder,
        } as Screen,
        { transaction },
      )

      const fieldSettings: FieldSettings = {
        applicantType: applicantType.id,
        ...(applicantType.id !== ApplicantTypesEnum.LEGAL_ENTITY &&
        applicantType.id !==
          ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER &&
        applicantType.id !== ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION &&
        applicantType.id !== ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN
          ? {
              isAddressRequired: false,
              isPhoneRequired: true,
              isEmailRequired: true,
              fetchEmailFromMyPages:
                applicantType.id !==
                  ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION &&
                applicantType.id !==
                  ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY,
            }
          : {}),
      }

      const newField = await this.fieldModel.create(
        {
          screenId: newScreen.id,
          name: { ...applicantNameDefaults[applicantType.id] },
          fieldType: FieldTypesEnum.APPLICANT,
          fieldSettings: fieldSettings,
        } as Field,
        { transaction },
      )

      return this.mapToScreenDto(newScreen, newField)
    })
  }

  async delete(
    user: User,
    deleteFormApplicantTypeDto: DeleteFormApplicantTypeDto,
  ): Promise<ScreenDto> {
    const isAdmin = user.scope.includes(AdminPortalScope.formSystemAdmin)

    const partiesSection = await Section.findOne({
      where: {
        formId: deleteFormApplicantTypeDto.formId,
        sectionType: SectionTypes.PARTIES,
      },
      include: [
        {
          model: Screen,
          as: 'screens',
          include: [
            {
              model: Field,
              as: 'fields',
            },
          ],
        },
      ],
    })

    if (!partiesSection) {
      throw new NotFoundException('PARTIES section not found for form')
    }

    const form = await this.formModel.findByPk(partiesSection.formId)
    if (!form) {
      throw new NotFoundException(
        `Form with id '${partiesSection.formId}' not found`,
      )
    }

    const formOwnerNationalId = form.organizationNationalId
    if (user.nationalId !== formOwnerNationalId && !isAdmin) {
      throw new UnauthorizedException(
        `User does not have permission to delete form applicant type with id '${deleteFormApplicantTypeDto.applicantTypeId}'`,
      )
    }

    const targetScreen = partiesSection?.screens?.find((screen) =>
      (screen.fields ?? []).some(
        (f) =>
          f.fieldSettings &&
          (f.fieldSettings as FieldSettings).applicantType ===
            deleteFormApplicantTypeDto.applicantTypeId,
      ),
    )

    if (
      !targetScreen ||
      !targetScreen.fields ||
      targetScreen.fields.length === 0
    ) {
      throw new NotFoundException(
        `Screen with applicant type id '${deleteFormApplicantTypeDto.applicantTypeId}' not found`,
      )
    }

    let screenDto: ScreenDto = new ScreenDto()

    screenDto = this.mapToScreenDto(targetScreen, targetScreen.fields[0])

    await this.sequelize.transaction(async (transaction) => {
      const lockedForm = await this.formModel.findByPk(form.id, {
        transaction,
        lock: Transaction.LOCK.UPDATE,
      })
      if (!lockedForm) {
        throw new NotFoundException(`Form with id '${form.id}' not found`)
      }
      const removedType = deleteFormApplicantTypeDto.applicantTypeId
      if (
        lockedForm.dependencies?.some(
          ({ parentProp }) => parentProp === removedType,
        )
      ) {
        lockedForm.dependencies = lockedForm.dependencies.filter(
          ({ parentProp }) => parentProp !== removedType,
        )
        await lockedForm.save({ fields: ['dependencies'], transaction })
      }
      await this.screenModel.destroy({
        where: { id: targetScreen.id },
        transaction,
      })
    })

    return screenDto
  }

  private mapToScreenDto(screen: Screen, field: Field): ScreenDto {
    const fieldKeys = [
      'id',
      'identifier',
      'screenId',
      'name',
      'displayOrder',
      'description',
      'isPartOfMultiset',
      'isRequired',
      'fieldType',
      'fieldSettings',
    ]
    const fieldDto: FieldDto = defaults(
      pick(field, fieldKeys),
      zipObject(fieldKeys, Array(fieldKeys.length).fill(null)),
    ) as FieldDto

    const screenKeys = [
      'id',
      'identifier',
      'sectionId',
      'name',
      'displayOrder',
      'isCompleted',
      'shouldValidate',
      'isHidden',
      'multiMax',
      'isMulti',
    ]
    const screenDto: ScreenDto = defaults(
      pick(screen, screenKeys),
      zipObject(screenKeys, Array(screenKeys.length).fill(null)),
    ) as ScreenDto

    screenDto.fields = [fieldDto]

    return screenDto
  }
}
