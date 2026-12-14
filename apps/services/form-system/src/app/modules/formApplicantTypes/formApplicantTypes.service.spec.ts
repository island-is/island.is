import { User } from '@island.is/auth-nest-tools'
import { ApplicantTypesEnum } from '@island.is/form-system/shared'
import { FormApplicantTypesService } from './formApplicantTypes.service'

const user: User = {
  nationalId: 'owner',
  scope: [],
  authorization: '',
  client: '',
}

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
    const transaction = {}
    const createField = jest.fn().mockImplementation(async (values) => ({
      ...values,
      id: 'field',
    }))
    const service = Object.assign(
      Object.create(FormApplicantTypesService.prototype),
      {
        formModel: {
          findByPk: jest.fn().mockResolvedValue({
            id: 'form',
            organizationNationalId: user.nationalId,
            sections: [{ id: 'parties' }],
          }),
        },
        screenModel: {
          create: jest.fn().mockImplementation(async (values) => ({
            ...values,
            id: 'screen',
          })),
        },
        fieldModel: { create: createField },
        sequelize: {
          transaction: jest
            .fn()
            .mockImplementation(async (callback) => callback(transaction)),
        },
      },
    ) as FormApplicantTypesService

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
