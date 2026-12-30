import { User } from '@island.is/auth-nest-tools'
import { ApplicantTypesEnum } from '@island.is/form-system/shared'
import { Transaction } from 'sequelize'
import { FormApplicantTypesService } from './formApplicantTypes.service'

const user: User = {
  nationalId: 'owner',
  scope: [],
  authorization: '',
  client: '',
}

const setup = () => {
  const transaction = {}
  const findByPk = jest.fn().mockResolvedValue({
    id: 'form',
    organizationNationalId: user.nationalId,
    sections: [{ id: 'parties' }],
  })
  const findAll = jest.fn().mockResolvedValue([])
  const createScreen = jest.fn(async (values) => ({ ...values, id: 'screen' }))
  const createField = jest.fn(async (values) => ({ ...values, id: 'field' }))
  const service = Object.assign(
    Object.create(FormApplicantTypesService.prototype),
    {
      formModel: { findByPk },
      screenModel: { create: createScreen, findAll },
      fieldModel: { create: createField },
      sequelize: {
        transaction: jest.fn(async (callback) => callback(transaction)),
      },
    },
  ) as FormApplicantTypesService
  return { service, transaction, findByPk, findAll, createScreen, createField }
}

it.each([
  ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION,
  ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER,
])(
  'reuses the saved %s applicant under the form lock',
  async (applicantTypeId) => {
    const {
      service,
      transaction,
      findByPk,
      findAll,
      createScreen,
      createField,
    } = setup()
    const fieldSettings = {
      applicantType: applicantTypeId,
      isAddressRequired: true,
    }
    findAll.mockResolvedValue([
      {
        id: 'other',
        fields: [
          { fieldSettings: { applicantType: ApplicantTypesEnum.INDIVIDUAL } },
        ],
      },
      { id: 'saved', fields: [{ id: 'saved-field', fieldSettings }] },
    ])

    const screen = await service.create(user, {
      formId: 'form',
      applicantTypeId,
    })

    expect(findByPk).toHaveBeenCalledWith(
      'form',
      expect.objectContaining({ transaction, lock: Transaction.LOCK.UPDATE }),
    )
    expect(findAll).toHaveBeenCalledWith(
      expect.objectContaining({ transaction, where: { sectionId: 'parties' } }),
    )
    expect(screen).toMatchObject({
      id: 'saved',
      fields: [{ id: 'saved-field', fieldSettings }],
    })
    expect(createScreen).not.toHaveBeenCalled()
    expect(createField).not.toHaveBeenCalled()
  },
)

it.each([
  [ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION, false],
  [ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY, false],
  [ApplicantTypesEnum.INDIVIDUAL, true],
])(
  'sets the personal email lookup default for %s on creation',
  async (applicantTypeId, fetchEmailFromMyPages) => {
    const { service } = setup()
    const screen = await service.create(user, {
      formId: 'form',
      applicantTypeId,
    })

    expect(screen.fields?.[0].fieldSettings).toMatchObject({
      fetchEmailFromMyPages,
      isEmailRequired: true,
    })
  },
)

it.each([
  [ApplicantTypesEnum.INDIVIDUAL, 'Umsækjandi', 'Applicant'],
  [
    ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
    'Umboðsaðili',
    'Authorised representative',
  ],
  [
    ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION,
    'Umboðsveitandi',
    'Authorising individual',
  ],
  [
    ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_LEGAL_ENTITY,
    'Umboðsaðili lögaðila',
    'Legal entity representative',
  ],
  [ApplicantTypesEnum.LEGAL_ENTITY, 'Lögaðili', 'Legal entity'],
  [
    ApplicantTypesEnum.INDIVIDUAL_WITH_PROCURATION,
    'Prókúruhafi',
    'Procuration holder',
  ],
  [
    ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER,
    'Lögaðili',
    'Legal entity',
  ],
  [ApplicantTypesEnum.LEGAL_GUARDIAN, 'Forsjáraðili', 'Legal guardian'],
  [ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN, 'Barn', 'Child'],
])(
  'persists and returns both default names for %s on creation',
  async (applicantTypeId, is, en) => {
    const { service, transaction, createField } = setup()

    const screen = await service.create(user, {
      formId: 'form',
      applicantTypeId,
    })

    expect(createField).toHaveBeenCalledWith(
      expect.objectContaining({
        name: { is, en },
        screenId: 'screen',
        fieldType: 'APPLICANT',
        fieldSettings: expect.objectContaining({
          applicantType: applicantTypeId,
        }),
      }),
      { transaction },
    )
    expect(screen.fields?.[0].name).toEqual({ is, en })
  },
)
