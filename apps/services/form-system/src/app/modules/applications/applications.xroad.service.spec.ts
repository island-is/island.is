import { FieldTypesEnum } from '@island.is/form-system/shared'
import { ApplicationsXRoadService } from './applications.xroad.service'
import { ApplicationMapper } from './models/application.mapper'
import { ApplicationDto } from './models/dto/application.dto'

describe('ApplicationsXRoadService.getApplication', () => {
  it('returns registration values with the participant details but not the id', async () => {
    const applicationDto = {
      id: 'application',
      sections: [
        {
          screens: [
            {
              fields: [
                {
                  identifier: 'course',
                  fieldType: FieldTypesEnum.REGISTRATION,
                  values: [
                    { order: 0, json: { participantId: 'participant' } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    } as unknown as ApplicationDto
    const applyParticipants = jest.fn(async (dto: ApplicationDto) => {
      const value = dto.sections?.[0].screens?.[0].fields?.[0].values?.[0]
      if (value) {
        value.json = {
          ...value.json,
          name: 'Jón Jónsson',
          status: 'REGISTERED',
        }
      }
    })
    const mapper = new ApplicationMapper()
    const service = Object.assign(
      Object.create(ApplicationsXRoadService.prototype),
      {
        logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
        applicationModel: {
          findByPk: jest.fn().mockResolvedValue({ id: 'application' }),
        },
        applicationEventModel: { create: jest.fn() },
        applicationsService: {
          getApplicationForm: jest
            .fn()
            .mockResolvedValue({ organizationNationalId: '0101300180' }),
        },
        applicationMapper: {
          mapFormToApplicationDto: () => applicationDto,
          mapApplicationDtoToApplicationJsonDto:
            mapper.mapApplicationDtoToApplicationJsonDto.bind(mapper),
        },
        registrationParticipantsService: { applyParticipants },
      },
    ) as ApplicationsXRoadService

    const json = await service.getApplication(
      'application',
      'IS/GOV/0101300180/client',
    )

    expect(applyParticipants).toHaveBeenCalledWith(applicationDto)
    expect(json.fields[0].values[0].json).toEqual({
      name: 'Jón Jónsson',
      status: 'REGISTERED',
    })
  })
})
