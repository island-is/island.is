import { User } from '@island.is/auth-nest-tools'
import {
  ApplicantTypesEnum,
  ApplicationStatus,
  AssetTypes,
  FamilyTypes,
  FieldTypesEnum,
  FormStatus,
  NotificationCommands,
  SectionTypes,
} from '@island.is/form-system/shared'
import { Transaction } from 'sequelize'
import { ApplicationsService } from './applications.service'
import { SectionDto } from '../sections/models/dto/section.dto'
import { ScreenDto } from '../screens/models/dto/screen.dto'
import axios from 'axios'
import PDFDocument from 'pdfkit'
import { AuthDelegationType } from '@island.is/shared/types'
import type { Locale } from '@island.is/shared/types'
import { Value } from './models/value.model'
import { ApplicationMapper } from './models/application.mapper'
import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { NotifyService } from '../services/notify.service'

describe('ApplicationsService POPULATE', () => {
  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined)
  })

  afterEach(() => jest.restoreAllMocks())

  const setup = (
    population: unknown,
    fieldType = FieldTypesEnum.FILE,
    applicantType = ApplicantTypesEnum.INDIVIDUAL,
    isDropdown = false,
    assetType = AssetTypes.REAL_ESTATE,
  ) => {
    const user: User = {
      nationalId: '0101307789',
      scope: [],
      authorization: '',
      client: 'test',
    }
    const application = {
      id: 'application-id',
      formId: 'form-id',
      status: ApplicationStatus.DRAFT,
      isTest: false,
      nationalId: user.nationalId,
      actorNationalId: user.nationalId,
    }
    const form = {
      id: application.formId,
      slug: 'form',
      submissionServiceUrl: '/service',
      delegations: [],
    }
    const field = {
      id: 'field-id',
      identifier: 'documents',
      fieldType,
      values: isDropdown ? [{ id: 'answer', order: 0, json: {} }] : [],
      fieldSettings: {
        shouldPopulate: true,
        assetType,
        isDropdown,
      },
    }
    const rows: unknown[] = []
    const transaction = { LOCK: { UPDATE: 'UPDATE' } }
    const create = jest.fn(async (value) => {
      const row = { ...value, id: `row-${rows.length}` }
      rows.push(row)
      return row
    })
    const sendNotification = jest.fn().mockResolvedValue({
      operationSuccessful: true,
      population,
    })
    const mapFormToApplicationDto = jest.fn().mockReturnValue({
      sections: [{ screens: [{ id: 'screen-id', fields: [field] }] }],
    })
    const mapper = new ApplicationMapper()
    const service = Object.assign(
      Object.create(ApplicationsService.prototype),
      {
        logger: { error: jest.fn() },
        applicationModel: {
          findByPk: jest.fn().mockResolvedValue(application),
        },
        formModel: { findByPk: jest.fn().mockResolvedValue(form) },
        getApplicationForm: jest.fn().mockResolvedValue({
          ...form,
          sections: [
            {
              sectionType: SectionTypes.PARTIES,
              screens: [{ fields: [{ fieldSettings: { applicantType } }] }],
            },
          ],
        }),
        applicationMapper: {
          mapFormToApplicationDto,
          mapScreenToNotificationFields:
            mapper.mapScreenToNotificationFields.bind(mapper),
          mapConnectedFieldsToApplicationJsonFields:
            mapper.mapConnectedFieldsToApplicationJsonFields.bind(mapper),
        },
        sequelize: {
          query: jest.fn().mockResolvedValue([]),
          transaction: jest.fn((callback) => callback(transaction)),
        },
        valueModel: { findAll: jest.fn(async () => [...rows]), create },
        notifyService: {
          sendNotification,
          logRequest: NotifyService.prototype.logRequest,
        },
      },
    ) as ApplicationsService
    const run = (fieldId = field.id, screenDto?: ScreenDto) =>
      service.notifyExternalService(
        {
          command: NotificationCommands.POPULATE,
          screenDto,
          fieldId,
          applicationId: application.id,
          nationalId: '',
          actorNationalId: '',
          organizationNationalId: '',
          slug: '',
          isTest: false,
        },
        user,
      )

    return {
      run,
      create,
      rows,
      sendNotification,
      mapFormToApplicationDto,
      field,
      service,
      user,
      application,
      transaction,
    }
  }

  it.each([NotificationCommands.POPULATE, NotificationCommands.VALIDATE])(
    'includes configured earlier answers in %s without accepting client-selected IDs',
    async (command) => {
      const {
        run,
        sendNotification,
        mapFormToApplicationDto,
        field,
        service,
        user,
        application,
      } = setup({ items: [] })
      const previous = {
        id: 'previous-screen',
        sectionId: 'section',
        identifier: 'previous',
        displayOrder: 0,
        fields: [
          {
            id: 'previous-field',
            identifier: 'previous-answer',
            fieldType: FieldTypesEnum.TEXTBOX,
            values: [
              {
                order: 0,
                json: { text: 'Saved answer', number: null, date: null },
              },
            ],
          },
          {
            id: 'unselected-field',
            identifier: 'unselected',
            fieldType: FieldTypesEnum.TEXTBOX,
            values: [{ order: 0, json: { text: 'Do not send' } }],
          },
        ],
      }
      const current = {
        id: 'screen-id',
        sectionId: 'section',
        identifier: 'current',
        displayOrder: 1,
        inputFieldIds: ['previous-field', 'party-field'],
        fields: [
          {
            ...field,
            fieldSettings: {
              ...field.fieldSettings,
              inputFieldIds: ['previous-field', 'party-field'],
            },
            values: [
              {
                order: 0,
                json: { text: 'Current answer', number: null, date: null },
              },
            ],
          },
        ],
      }
      mapFormToApplicationDto.mockReturnValue({
        sections: [
          {
            id: 'parties',
            sectionType: SectionTypes.PARTIES,
            displayOrder: 0,
            screens: [
              {
                id: 'party-screen',
                sectionId: 'parties',
                fields: [
                  {
                    id: 'party-field',
                    identifier: 'party-answer',
                    fieldType: FieldTypesEnum.APPLICANT,
                    values: [{ order: 0, json: { nationalId: '0101302399' } }],
                  },
                ],
              },
            ],
          },
          { id: 'section', displayOrder: 1, screens: [previous, current] },
        ],
      })

      if (command === NotificationCommands.POPULATE) {
        await run()
      } else {
        await service.notifyExternalService(
          {
            command,
            applicationId: application.id,
            nationalId: '',
            actorNationalId: '',
            organizationNationalId: '',
            slug: '',
            isTest: false,
            screenDto: Object.assign(new ScreenDto(), {
              ...current,
              inputFieldIds: ['unselected-field'],
            }),
          },
          user,
        )
      }
      const request = sendNotification.mock.calls[0][0]
      expect(
        request.fields.map(
          ({ identifier }: { identifier: string }) => identifier,
        ),
      ).toEqual(
        command === NotificationCommands.POPULATE
          ? ['previous-answer']
          : ['documents', 'previous-answer'],
      )
      expect(request.fields).toContainEqual(
        expect.objectContaining({
          identifier: 'previous-answer',
          screenIdentifier: 'previous',
          values: [{ order: 0, json: { text: 'Saved answer' } }],
        }),
      )
      expect(request.fields[0].values[0].json).toEqual({
        text:
          command === NotificationCommands.POPULATE
            ? 'Saved answer'
            : 'Current answer',
      })
    },
  )

  it('persists and reuses checkbox requirements in display metadata, not answer JSON', async () => {
    const items = [true, false].map((isRequired) => ({
      value: { checkboxValue: false },
      displayMetadata: { isRequired },
    }))
    const { run, create, sendNotification } = setup(
      { items },
      FieldTypesEnum.CHECKBOX,
    )
    const result = await run()
    const expected = items.map(({ value, displayMetadata }) => ({
      json: value,
      displayMetadata,
    }))
    expect(
      create.mock.calls.map(([row]) => ({
        json: row.json,
        displayMetadata: row.displayMetadata,
      })),
    ).toEqual(expected)
    expect(result.screen?.fields?.[0].values).toMatchObject(expected)
    expect(await run()).toEqual(result)
    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it('requires the current Tengja selection before populating a hidden field', async () => {
    const { run, field, mapFormToApplicationDto, sendNotification } = setup({
      items: [{ displayMetadata: { label: { is: 'Proof' } } }],
    })
    const controller = { id: 'toggle', fieldType: FieldTypesEnum.CHECKBOX }
    const screen = {
      id: 'screen-id',
      fields: [controller, { ...field, isHidden: true }],
    }
    mapFormToApplicationDto.mockReturnValue({
      dependencies: [
        {
          parentProp: controller.id,
          childProps: [field.id],
          isSelected: false,
        },
      ],
      sections: [{ screens: [screen] }],
    })
    const input = (checkboxValue: boolean) =>
      Object.assign(new ScreenDto(), {
        id: screen.id,
        fields: [{ id: controller.id, values: [{ json: { checkboxValue } }] }],
      })

    await expect(run(field.id, input(false))).rejects.toThrow(
      BadRequestException,
    )
    expect(sendNotification).not.toHaveBeenCalled()
    await expect(run(field.id, input(true))).resolves.toMatchObject({
      operationSuccessful: true,
    })
    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it('saves upload-slot labels as metadata beside their optional value and reuses the rows', async () => {
    const { run, create, sendNotification } = setup({
      items: [
        {
          value: {
            value: 'proof-of-identity',
          },
          displayMetadata: {
            label: { is: 'Skilríki', en: 'Proof of identity' },
          },
        },
        {
          displayMetadata: {
            label: { is: 'Fylgiskjal', en: 'Supporting document' },
          },
        },
      ],
    })
    const first = await run()
    const second = await run()
    expect(second).toEqual(first)
    expect(sendNotification).toHaveBeenCalledTimes(1)
    expect(sendNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        command: 'POPULATE',
        fieldIdentifier: 'documents',
      }),
      '/service',
    )
    expect(
      create.mock.calls.map(([row]) => ({
        order: row.order,
        json: row.json,
        displayMetadata: row.displayMetadata,
      })),
    ).toEqual([
      {
        order: 0,
        json: {
          value: 'proof-of-identity',
          s3Key: [],
        },
        displayMetadata: { label: { is: 'Skilríki', en: 'Proof of identity' } },
      },
      {
        order: 1,
        json: {
          s3Key: [],
        },
        displayMetadata: {
          label: { is: 'Fylgiskjal', en: 'Supporting document' },
        },
      },
    ])
  })

  it('does not persist empty successes or call the provider for an unrelated field', async () => {
    const { run, create, sendNotification } = setup({
      items: [],
    })

    await expect(run('unrelated-field')).rejects.toBeInstanceOf(
      BadRequestException,
    )
    await expect(run()).resolves.toMatchObject({ operationSuccessful: true })
    await expect(run()).resolves.toMatchObject({ operationSuccessful: true })
    expect(sendNotification).toHaveBeenCalledTimes(2)
    expect(create).not.toHaveBeenCalled()
  })

  it('refetches a cleared national ID despite its saved population metadata', async () => {
    const json = { nationalId: '0101302399', name: 'Test Person' }
    const { run, rows, sendNotification } = setup(
      { items: [{ value: json }] },
      FieldTypesEnum.NATIONAL_ID,
    )
    const row = {
      id: 'existing',
      order: 0,
      json: { nationalId: '', name: '' },
      displayMetadata: {},
    }
    const update = jest.fn(async (changes: Partial<typeof row>) =>
      Object.assign(row, changes),
    )
    rows.push(Object.assign(row, { update }))

    await expect(run()).resolves.toMatchObject({
      screen: { fields: [{ values: [{ id: row.id, json }] }] },
    })
    await run()
    expect(update).toHaveBeenCalledTimes(1)
    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it.each([
    [FieldTypesEnum.NATIONAL_ID, 0],
    [FieldTypesEnum.NATIONAL_ID, 1],
    [FieldTypesEnum.ASSETS, 1],
  ] as const)(
    'removes surplus cleared %s rows when the provider returns %s entries',
    async (fieldType, count) => {
      const json =
        fieldType === FieldTypesEnum.NATIONAL_ID
          ? { nationalId: '0101302399', name: 'Test Person' }
          : { registrationNumber: 'AB123', model: 'Toyota' }
      const { run, rows, transaction, sendNotification } = setup(
        {
          items: Array.from({ length: count }, () => ({
            value: json,
          })),
        },
        fieldType,
        ApplicantTypesEnum.INDIVIDUAL,
        false,
        AssetTypes.VEHICLE,
      )
      const savedRows = Array.from({ length: 2 }, (_, order) => {
        const row = {
          id: `existing-${order}`,
          order,
          json: { nationalId: '', name: '' },
          displayMetadata: {},
        }
        return Object.assign(row, {
          update: jest.fn(async (changes: Partial<typeof row>) =>
            Object.assign(row, changes),
          ),
          destroy: jest.fn(async () => {
            rows.splice(rows.indexOf(row), 1)
          }),
        })
      })
      rows.push(...savedRows)

      const result = await run()
      expect(result.screen?.fields?.[0]?.values).toHaveLength(count)
      expect(rows).toHaveLength(count)
      savedRows
        .slice(count)
        .forEach((row) =>
          expect(row.destroy).toHaveBeenCalledWith({ transaction }),
        )
      if (count) {
        expect(savedRows[0].update).toHaveBeenCalledWith(
          expect.objectContaining({ order: 0 }),
          {
            transaction,
          },
        )
        await expect(run()).resolves.toEqual(result)
        expect(sendNotification).toHaveBeenCalledTimes(1)
      }
    },
  )

  it.each([FieldTypesEnum.NATIONAL_ID, FieldTypesEnum.ASSETS])(
    'preserves all %s rows when any meaningful answer is saved',
    async (fieldType) => {
      const { run, rows, sendNotification } = setup(
        { items: [] },
        fieldType,
        ApplicantTypesEnum.INDIVIDUAL,
        false,
        AssetTypes.VEHICLE,
      )
      const destroy = jest.fn()
      rows.push(
        {
          id: 'answered',
          order: 0,
          json:
            fieldType === FieldTypesEnum.NATIONAL_ID
              ? { nationalId: '0101302399' }
              : { registrationNumber: 'AB123' },
          destroy,
        },
        { id: 'cleared', order: 1, json: {}, displayMetadata: {}, destroy },
      )
      const result = await run()
      expect(result.screen?.fields?.[0]?.values).toHaveLength(2)
      expect(rows).toHaveLength(2)
      expect(destroy).not.toHaveBeenCalled()
      expect(sendNotification).not.toHaveBeenCalled()
    },
  )

  it.each([0, 1, 2])(
    'returns one editable vehicle row with a persisted ID after an empty population (existing rows: %s)',
    async (count) => {
      const { run, rows, create, transaction } = setup(
        { items: [] },
        FieldTypesEnum.ASSETS,
        ApplicantTypesEnum.INDIVIDUAL,
        false,
        AssetTypes.VEHICLE,
      )
      const existing = Array.from({ length: count }, (_, order) => {
        const row = {
          id: `existing-${order}`,
          order,
          json: { registrationNumber: '', model: '' },
          displayMetadata: {},
        }
        return Object.assign(row, {
          update: jest.fn(async (changes: Partial<typeof row>) =>
            Object.assign(row, changes),
          ),
          destroy: jest.fn(async () => {
            rows.splice(rows.indexOf(row), 1)
          }),
        })
      })
      rows.push(...existing)
      const response = await run()
      const values = response.screen?.fields?.[0]?.values
      expect(values).toEqual([
        {
          id: count ? existing[0].id : 'row-0',
          order: 0,
          json: {},
          displayMetadata: {},
        },
      ])
      expect(rows).toHaveLength(1)
      expect(create).toHaveBeenCalledTimes(count ? 0 : 1)
      if (count) {
        expect(existing[0].destroy).not.toHaveBeenCalled()
        expect(existing[0].update).toHaveBeenCalledWith(
          { order: 0, json: {}, displayMetadata: {} },
          { transaction },
        )
      }
      existing
        .slice(1)
        .forEach((row) =>
          expect(row.destroy).toHaveBeenCalledWith({ transaction }),
        )
    },
  )

  it('repopulates cleared real estate despite metadata without replacing partial answers', async () => {
    const json = { propertyNumber: '1234567', address: 'First street' }
    const { run, rows, sendNotification } = setup(
      { items: [{ value: json }] },
      FieldTypesEnum.ASSETS,
    )
    const row = {
      id: 'existing',
      order: 0,
      json: { propertyNumber: '', address: 'An existing address' },
      displayMetadata: {},
    }
    const update = jest.fn(async (changes: Partial<typeof row>) =>
      Object.assign(row, changes),
    )
    rows.push(Object.assign(row, { update }))

    await run()
    expect(sendNotification).not.toHaveBeenCalled()
    row.json.address = ''
    await expect(run()).resolves.toMatchObject({
      screen: { fields: [{ values: [{ id: row.id, json }] }] },
    })
    expect(sendNotification).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])(
    'populates vehicles as saved values or transient dropdown choices (dropdown: %s)',
    async (isDropdown) => {
      const items = ['AB123', 'CD456'].map((registrationNumber) => ({
        value: {
          registrationNumber,
          model: 'Toyota',
          color: { is: 'Blár', en: 'Blue' },
        },
      }))
      const { run, create, sendNotification } = setup(
        { items },
        FieldTypesEnum.ASSETS,
        ApplicantTypesEnum.INDIVIDUAL,
        isDropdown,
        AssetTypes.VEHICLE,
      )
      const result = await run()
      if (isDropdown) {
        expect(result.populationOptions?.map((option) => option.json)).toEqual(
          items.map((item) => item.value),
        )
        expect(result.screen?.fields?.[0]?.values).toEqual([
          { id: 'answer', order: 0, json: {} },
        ])
        expect(create).not.toHaveBeenCalled()
      } else {
        expect(
          result.screen?.fields?.[0]?.values?.map((value) => value.json),
        ).toEqual(items.map((item) => item.value))
        await run()
        expect(create).toHaveBeenCalledTimes(2)
        expect(sendNotification).toHaveBeenCalledTimes(1)
      }
    },
  )

  it('preserves partial vehicle answers and repopulates cleared ones despite metadata', async () => {
    const json = { registrationNumber: 'AB123', model: 'Toyota' }
    const { run, rows, sendNotification } = setup(
      { items: [{ value: json }] },
      FieldTypesEnum.ASSETS,
      ApplicantTypesEnum.INDIVIDUAL,
      false,
      AssetTypes.VEHICLE,
    )
    const row = {
      id: 'existing',
      order: 0,
      json: { registrationNumber: '', model: 'Saved model' },
      displayMetadata: {},
    }
    const update = jest.fn(async (changes: Partial<typeof row>) =>
      Object.assign(row, changes),
    )
    rows.push(Object.assign(row, { update }))
    await run()
    expect(sendNotification).not.toHaveBeenCalled()
    row.json.model = ''
    await expect(run()).resolves.toMatchObject({
      screen: { fields: [{ values: [{ id: row.id, json }] }] },
    })
    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it('preserves saved zero ISK amounts and repopulates cleared currency despite metadata', async () => {
    const json = { iskNumber: '125.000' }
    const { run, rows, sendNotification } = setup(
      { items: [{ value: json }] },
      FieldTypesEnum.ISK_NUMBERBOX,
    )
    const row = {
      id: 'existing',
      order: 0,
      json: { iskNumber: '0' },
      displayMetadata: {},
    }
    const update = jest.fn(async (changes: Partial<typeof row>) =>
      Object.assign(row, changes),
    )
    rows.push(Object.assign(row, { update }))
    await run()
    expect(sendNotification).not.toHaveBeenCalled()
    row.json.iskNumber = ''
    await expect(run()).resolves.toMatchObject({
      screen: { fields: [{ values: [{ id: row.id, json }] }] },
    })
    expect(sendNotification).toHaveBeenCalledTimes(1)
  })

  it.each([
    {
      fieldType: FieldTypesEnum.EMAIL,
      savedValue: { email: 'saved@example.com' },
      populatedValue: { email: 'demo@example.com' },
    },
    {
      fieldType: FieldTypesEnum.PHONE_NUMBER,
      savedValue: { phoneNumber: '+3545551234' },
      populatedValue: { phoneNumber: '+3545812345' },
    },
    {
      fieldType: FieldTypesEnum.NUMBERBOX,
      savedValue: { number: 0 },
      populatedValue: { number: 125 },
    },
  ])(
    'preserves saved $fieldType answers and repopulates cleared values despite metadata',
    async ({ fieldType, savedValue, populatedValue }) => {
      const { run, rows, sendNotification } = setup(
        { items: [{ value: populatedValue }] },
        fieldType,
      )
      const row: Pick<Value, 'id' | 'order' | 'json' | 'displayMetadata'> = {
        id: 'existing',
        order: 0,
        json: savedValue,
        displayMetadata: {},
      }
      const update = jest.fn(async (changes: Partial<typeof row>) =>
        Object.assign(row, changes),
      )
      rows.push(Object.assign(row, { update }))
      await expect(run()).resolves.toMatchObject({
        screen: { fields: [{ values: [{ id: row.id, json: savedValue }] }] },
      })
      expect(sendNotification).not.toHaveBeenCalled()
      row.json = {}
      await expect(run()).resolves.toMatchObject({
        screen: {
          fields: [{ values: [{ id: row.id, json: populatedValue }] }],
        },
      })
      expect(sendNotification).toHaveBeenCalledTimes(1)
    },
  )

  it('saves more than 50 national IDs as separate ordered items', async () => {
    const items = Array.from({ length: 51 }, (_, index) => ({
      value: {
        nationalId: String(1000000000 + index),
        name: `Person ${index}`,
      },
    }))
    const { run } = setup({ items }, FieldTypesEnum.NATIONAL_ID)

    const result = await run()
    expect(result.screen?.fields?.[0]?.values).toEqual(
      items.map(({ value }, order) => ({
        id: `row-${order}`,
        order,
        json: value,
        displayMetadata: {},
      })),
    )
  })

  it.each([
    [
      FieldTypesEnum.ASSETS,
      (index: number) => ({ propertyNumber: String(1234567 + index) }),
    ],
    [
      FieldTypesEnum.DROPDOWN_LIST,
      (index: number) => ({ value: String(index) }),
    ],
    [
      FieldTypesEnum.RADIO_BUTTONS,
      (index: number) => ({ value: String(index) }),
    ],
  ] as const)(
    'returns transient %s choices without saving them',
    async (fieldType, makeValue) => {
      const items = Array.from({ length: 51 }, (_, index) => ({
        value: makeValue(index),
      }))
      const { run, create, sendNotification } = setup(
        { items },
        fieldType,
        ApplicantTypesEnum.INDIVIDUAL,
        true,
      )
      const result = await run()
      expect(result.populationOptions?.map((option) => option.json)).toEqual(
        items.map((item) => item.value),
      )
      expect(result.screen?.fields?.[0]?.values).toEqual([
        { id: 'answer', order: 0, json: {} },
      ])
      await run()
      expect(sendNotification).toHaveBeenCalledTimes(2)
      expect(create).not.toHaveBeenCalled()
    },
  )

  it.each([FieldTypesEnum.DROPDOWN_LIST, FieldTypesEnum.RADIO_BUTTONS])(
    'returns transient options for repeated %s without modifying saved rows',
    async (fieldType) => {
      const value = { value: 'provider-option' }
      const { run, create, mapFormToApplicationDto, field } = setup(
        { items: [{ value }] },
        fieldType,
      )
      const values = [
        { id: 'first', order: 0, json: { value: 'first-answer' } },
        { id: 'second', order: 1, json: { value: 'second-answer' } },
      ]
      mapFormToApplicationDto.mockReturnValue({
        sections: [
          {
            screens: [
              {
                id: 'screen-id',
                isMulti: true,
                fields: [{ ...field, isPartOfMultiset: true, values }],
              },
            ],
          },
        ],
      })

      const result = await run()
      expect(result.populationOptions?.map((option) => option.json)).toEqual([
        value,
      ])
      expect(result.screen?.fields?.[0]?.values).toEqual(values)
      expect(create).not.toHaveBeenCalled()
    },
  )

  it('rejects POPULATE if the loaded form does not allow the applicant login type', async () => {
    const { run, sendNotification } = setup(
      { items: [] },
      FieldTypesEnum.FILE,
      ApplicantTypesEnum.LEGAL_ENTITY,
    )
    await expect(run()).rejects.toBeInstanceOf(ForbiddenException)
    expect(sendNotification).not.toHaveBeenCalled()
  })

  it.each([FieldTypesEnum.FILE, FieldTypesEnum.DROPDOWN_LIST])(
    'returns the provider screen error without saving values for %s',
    async (fieldType) => {
      const { run, create, sendNotification } = setup(undefined, fieldType)
      const screenError = {
        hasError: true,
        title: { is: 'Villa', en: 'Error' },
        message: { is: 'Reyndu síðar', en: 'Try again later' },
      }
      sendNotification.mockResolvedValueOnce({
        operationSuccessful: false,
        screenError,
      })

      await expect(run()).resolves.toEqual({
        operationSuccessful: false,
        screenError,
      })
      expect(create).not.toHaveBeenCalled()
    },
  )

  it.each([
    [
      FieldTypesEnum.NATIONAL_ID,
      [{ nationalId: '0101302399', name: 'Dæmi Dæmason' }],
    ],
    [FieldTypesEnum.MESSAGE, [{ text: 'Þetta eru sýniskilaboð.' }]],
    [FieldTypesEnum.ISK_NUMBERBOX, [{ iskNumber: '125.000' }]],
    [FieldTypesEnum.EMAIL, [{ email: 'demo@example.com' }]],
    [FieldTypesEnum.PHONE_NUMBER, [{ phoneNumber: '+3545812345' }]],
    [FieldTypesEnum.NUMBERBOX, [{ number: 125 }]],
    [
      FieldTypesEnum.ASSETS,
      [
        {
          propertyNumber: '1234567',
          address: 'Dæmigata 1',
          postalCode: '101',
          municipality: 'Reykjavík',
        },
        {
          propertyNumber: '1234568',
          address: 'Dæmigata 2',
          postalCode: '200',
          municipality: 'Kópavogur',
        },
      ],
    ],
    [
      FieldTypesEnum.FILE,
      [
        {
          value: 'proof-of-identity',
          s3Key: [],
        },
        {
          value: 'supporting-document',
          s3Key: [],
        },
      ],
    ],
    [
      FieldTypesEnum.CHECKBOX,
      Array.from({ length: 6 }, (_, index) => ({
        checkboxValue: false,
        value: `option-${index + 1}`,
      })),
    ],
  ] as const)(
    'saves %s mock data through the normal POPULATE path without contacting X-Road locally',
    async (fieldType, expectedValues) => {
      const env = jest.replaceProperty(process, 'env', {
        ...process.env,
        NODE_ENV: 'development',
        name: 'local',
      })
      jest.useFakeTimers()
      try {
        const {
          run,
          create,
          sendNotification,
          field,
          mapFormToApplicationDto,
          application,
        } = setup(undefined, fieldType)
        application.isTest = true
        mapFormToApplicationDto.mockReturnValue({
          sections: [
            {
              id: 'section',
              screens: [
                {
                  id: 'previous-screen',
                  identifier: 'previous',
                  sectionId: 'section',
                  displayOrder: 0,
                  fields: [
                    {
                      id: 'previous-field',
                      identifier: 'previous-answer',
                      fieldType: FieldTypesEnum.TEXTBOX,
                      values: [{ order: 0, json: { text: 'Saved input' } }],
                    },
                  ],
                },
                {
                  id: 'screen-id',
                  sectionId: 'section',
                  displayOrder: 1,
                  fields: [
                    {
                      ...field,
                      fieldSettings: {
                        ...field.fieldSettings,
                        inputFieldIds: ['previous-field'],
                      },
                    },
                  ],
                },
              ],
            },
          ],
        })
        const pending = run()
        await jest.advanceTimersByTimeAsync(499)
        expect(create).not.toHaveBeenCalled()
        await jest.advanceTimersByTimeAsync(1)
        const result = await pending
        const localizedText = {
          is: expect.stringMatching(/\S/),
          en: expect.stringMatching(/\S/),
        }
        expect(result.screen?.fields?.[0]?.values).toMatchObject(
          expectedValues.map((json, order) => ({
            order,
            json,
            displayMetadata:
              fieldType === FieldTypesEnum.CHECKBOX
                ? {
                    label: localizedText,
                    subLabel: localizedText,
                    tooltip: localizedText,
                  }
                : fieldType === FieldTypesEnum.FILE
                ? { label: localizedText }
                : {},
          })),
        )
        expect(sendNotification).not.toHaveBeenCalled()
        expect(console.log).toHaveBeenCalledTimes(1)
        const [label, payload] = jest.mocked(console.log).mock.calls[0]
        expect(label).toBe(
          'Form system POPULATE request to local mock (/service):',
        )
        expect(JSON.parse(payload)).toMatchObject({
          notification: {
            command: NotificationCommands.POPULATE,
            applicationId: 'application-id',
            isTest: true,
            fieldIdentifier: 'documents',
            fields: [
              {
                identifier: 'previous-answer',
                screenIdentifier: 'previous',
                values: [{ order: 0, json: { text: 'Saved input' } }],
              },
            ],
          },
        })
      } finally {
        jest.useRealTimers()
        env.restore()
      }
    },
  )

  it.each([FieldTypesEnum.DROPDOWN_LIST, FieldTypesEnum.RADIO_BUTTONS])(
    'returns the local %s default without saving it to the answer row',
    async (fieldType) => {
      const env = jest.replaceProperty(process, 'env', {
        ...process.env,
        NODE_ENV: 'development',
        name: 'local',
      })
      jest.useFakeTimers()
      try {
        const { run, create, sendNotification, application } = setup(
          undefined,
          fieldType,
          ApplicantTypesEnum.INDIVIDUAL,
          true,
        )
        application.isTest = true
        const pending = run()
        await jest.advanceTimersByTimeAsync(500)
        const result = await pending
        expect(
          result.populationOptions?.map((option) => option.isSelected),
        ).toEqual([true, undefined, undefined])
        expect(
          result.populationOptions?.filter(
            (option) => option.displayMetadata?.tooltip,
          ),
        ).toHaveLength(fieldType === FieldTypesEnum.RADIO_BUTTONS ? 1 : 0)
        expect(result.populationOptions?.map((option) => option.json)).toEqual([
          { value: 'option-1', label: { is: 'Valkostur 1', en: 'Option 1' } },
          { value: 'option-2', label: { is: 'Valkostur 2', en: 'Option 2' } },
          { value: 'option-3', label: { is: 'Valkostur 3', en: 'Option 3' } },
        ])
        expect(result.screen?.fields?.[0]?.values).toEqual([
          { id: 'answer', order: 0, json: {} },
        ])
        expect(create).not.toHaveBeenCalled()
        expect(sendNotification).not.toHaveBeenCalled()
      } finally {
        jest.useRealTimers()
        env.restore()
      }
    },
  )

  it('contacts the provider locally for non-test applications', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'development',
      name: 'local',
    })
    try {
      const { run, sendNotification } = setup({ items: [] })
      const result = await run()
      expect(sendNotification).toHaveBeenCalledTimes(1)
      expect(result.screen?.fields?.[0]?.values).toEqual([])
    } finally {
      env.restore()
    }
  })

  it('still contacts the provider in shared development', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'development',
      name: 'dev',
    })
    try {
      const { run, sendNotification, application } = setup({ items: [] })
      application.isTest = true
      await run()
      expect(sendNotification).toHaveBeenCalledTimes(1)
    } finally {
      env.restore()
    }
  })
})

describe('ApplicationsService.deleteApplication', () => {
  const setup = () => {
    const user: User = {
      nationalId: '0101307789',
      scope: [],
      authorization: '',
      client: 'test',
    }
    const transaction = { id: 'transaction' }
    const commit = jest.fn().mockResolvedValue(undefined)
    const application = {
      id: 'application-id',
      formId: 'form-id',
      nationalId: user.nationalId,
      actorNationalId: user.nationalId,
      values: [
        {
          id: 'array-value',
          fieldType: FieldTypesEnum.FILE,
          json: { s3Key: ['first-key', 'second-key', '', null, 42] },
        },
        {
          id: 'scalar-value',
          fieldType: FieldTypesEnum.FILE,
          json: { s3Key: 'scalar-key' },
        },
        {
          id: 'serialized-value',
          fieldType: FieldTypesEnum.FILE,
          json: JSON.stringify({ s3Key: ['serialized-key'] }),
        },
        {
          id: 'text-value',
          fieldType: FieldTypesEnum.TEXTBOX,
          json: { s3Key: ['not-an-attachment'] },
        },
      ],
      destroy: jest.fn().mockResolvedValue(undefined),
    }
    const applicationModel = {
      findByPk: jest.fn().mockResolvedValue(application),
    }
    const formModel = {
      findByPk: jest.fn().mockResolvedValue({ delegations: [] }),
    }
    const applicationEventModel = {
      destroy: jest.fn().mockResolvedValue(1),
    }
    const valueModel = {
      destroy: jest.fn(async () => {
        application.values = []
        return 1
      }),
    }
    const fileService = {
      deleteFileFromStorage: jest.fn().mockResolvedValue(undefined),
    }
    const service = Object.assign(
      Object.create(ApplicationsService.prototype),
      {
        applicationModel,
        formModel,
        applicationEventModel,
        valueModel,
        fileService,
        logger: { debug: jest.fn(), warn: jest.fn() },
        sequelize: {
          transaction: jest.fn(async (callback) => {
            const result = await callback(transaction)
            await commit()
            return result
          }),
        },
      },
    ) as ApplicationsService
    const run = () => service.deleteApplication(application.id, user)
    return {
      run,
      user,
      transaction,
      commit,
      application,
      applicationModel,
      formModel,
      applicationEventModel,
      valueModel,
      fileService,
    }
  }

  it('deletes all attachment objects only after committing application, value and event deletion', async () => {
    const {
      run,
      transaction,
      commit,
      application,
      applicationModel,
      formModel,
      applicationEventModel,
      valueModel,
      fileService,
    } = setup()

    await run()

    expect(applicationModel.findByPk).toHaveBeenCalledWith(application.id, {
      include: [{ model: Value, as: 'values', separate: true }],
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    expect(formModel.findByPk).toHaveBeenCalledWith(application.formId, {
      transaction,
    })
    expect(applicationEventModel.destroy).toHaveBeenCalledWith({
      where: { applicationId: application.id },
      transaction,
    })
    expect(valueModel.destroy).toHaveBeenCalledWith({
      where: { applicationId: application.id },
      transaction,
    })
    expect(application.destroy).toHaveBeenCalledWith({ transaction })
    expect(
      applicationEventModel.destroy.mock.invocationCallOrder[0],
    ).toBeLessThan(valueModel.destroy.mock.invocationCallOrder[0])
    expect(valueModel.destroy.mock.invocationCallOrder[0]).toBeLessThan(
      application.destroy.mock.invocationCallOrder[0],
    )
    expect(application.destroy.mock.invocationCallOrder[0]).toBeLessThan(
      commit.mock.invocationCallOrder[0],
    )
    expect(fileService.deleteFileFromStorage.mock.calls).toEqual([
      ['first-key'],
      ['second-key'],
      ['scalar-key'],
      ['serialized-key'],
    ])
    for (const order of fileService.deleteFileFromStorage.mock
      .invocationCallOrder) {
      expect(order).toBeGreaterThan(commit.mock.invocationCallOrder[0])
    }
  })

  it('still deletes an application with no attachments', async () => {
    const { run, application, fileService, commit } = setup()
    application.values = []

    await run()

    expect(application.destroy).toHaveBeenCalled()
    expect(commit).toHaveBeenCalledTimes(1)
    expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
  })

  it.each(['events', 'values', 'application', 'commit'])(
    'leaves stored attachments intact if %s deletion or commit fails',
    async (failure) => {
      const {
        run,
        application,
        applicationEventModel,
        valueModel,
        fileService,
        commit,
      } = setup()
      const operation =
        failure === 'events'
          ? applicationEventModel.destroy
          : failure === 'values'
          ? valueModel.destroy
          : failure === 'application'
          ? application.destroy
          : commit
      operation.mockRejectedValueOnce(new Error('Database failure'))

      await expect(run()).rejects.toThrow('Database failure')

      expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
    },
  )

  it.each(['owner', 'actor', 'delegation'])(
    'does not delete data or stored files if the %s check fails',
    async (failure) => {
      const {
        run,
        user,
        application,
        formModel,
        applicationEventModel,
        valueModel,
        fileService,
      } = setup()
      if (failure === 'owner') application.nationalId = 'other-owner'
      if (failure === 'actor') application.actorNationalId = 'other-actor'
      if (failure === 'delegation') {
        user.delegationType = [AuthDelegationType.Custom]
        formModel.findByPk.mockResolvedValueOnce({
          delegations: ['required-scope'],
        })
      }

      await expect(run()).rejects.toThrow('User does not have permission')

      expect(applicationEventModel.destroy).not.toHaveBeenCalled()
      expect(valueModel.destroy).not.toHaveBeenCalled()
      expect(application.destroy).not.toHaveBeenCalled()
      expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
    },
  )

  it.each(['application', 'form'])(
    'does not delete stored files if the %s is missing',
    async (missing) => {
      const { run, applicationModel, formModel, fileService } = setup()
      const model = missing === 'application' ? applicationModel : formModel
      model.findByPk.mockResolvedValueOnce(null)

      await expect(run()).rejects.toThrow('not found')

      expect(fileService.deleteFileFromStorage).not.toHaveBeenCalled()
    },
  )

  it('surfaces storage deletion failures after database cleanup has committed', async () => {
    const { run, application, fileService, commit } = setup()
    fileService.deleteFileFromStorage.mockRejectedValueOnce(
      new Error('Storage unavailable'),
    )

    await expect(run()).rejects.toThrow('Storage unavailable')

    expect(application.destroy).toHaveBeenCalled()
    expect(commit).toHaveBeenCalledTimes(1)
    for (const order of fileService.deleteFileFromStorage.mock
      .invocationCallOrder) {
      expect(order).toBeGreaterThan(commit.mock.invocationCallOrder[0])
    }
  })
})

describe('ApplicationsService.createApplicationPdf', () => {
  const nationalId = '1234567890'
  const logo = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  const createService = (organizationLogo: {
    is: string | null
    en: string | null
  }) => {
    const findOne = jest.fn().mockResolvedValue({ logo: organizationLogo })
    const warn = jest.fn()
    const service = Object.assign(
      Object.create(ApplicationsService.prototype),
      {
        organizationModel: { findOne },
        logger: { warn },
      },
    ) as ApplicationsService
    return { service, findOne, warn }
  }

  afterEach(() => jest.restoreAllMocks())

  it.each(['is', 'en'] as const)(
    'loads the Icelandic logo even for a %s PDF',
    async (locale) => {
      const get = jest.spyOn(axios, 'get').mockResolvedValue({ data: logo })
      const image = jest.spyOn(PDFDocument.prototype, 'image')
      const { service, findOne } = createService({
        is: 'https://images.ctfassets.net/space/icelandic-logo.png',
        en: 'https://images.ctfassets.net/space/english-logo.png',
      })

      const pdf = await service.createApplicationPdf(
        { organizationNationalId: nationalId },
        locale,
      )

      expect(findOne).toHaveBeenCalledWith({ where: { nationalId } })
      expect(get).toHaveBeenCalledWith(
        'https://images.ctfassets.net/space/icelandic-logo.png?fm=png&w=240&h=120&fit=pad',
        expect.objectContaining({
          responseType: 'arraybuffer',
          maxRedirects: 0,
        }),
      )
      expect(image.mock.calls[0][0]).toEqual(logo)
      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
    },
  )

  it('does not fall back to the English logo when logo.is is missing', async () => {
    const get = jest.spyOn(axios, 'get')
    const image = jest.spyOn(PDFDocument.prototype, 'image')
    const { service } = createService({
      is: null,
      en: 'https://images.ctfassets.net/space/english-logo.png',
    })

    await service.createApplicationPdf({ organizationNationalId: nationalId })

    expect(get).not.toHaveBeenCalled()
    expect(image).not.toHaveBeenCalled()
  })

  it('rejects non-Contentful logo URLs without fetching them', async () => {
    const get = jest.spyOn(axios, 'get')
    const { service } = createService({
      is: 'https://example.com/logo.png',
      en: null,
    })

    await expect(
      service.createApplicationPdf({ organizationNationalId: nationalId }),
    ).rejects.toThrow('Organization logo must be a Contentful image')
    expect(get).not.toHaveBeenCalled()
  })

  it('logs download failures and generates the PDF without a logo', async () => {
    const error = new Error('Logo unavailable')
    jest.spyOn(axios, 'get').mockRejectedValue(error)
    const image = jest.spyOn(PDFDocument.prototype, 'image')
    const { service, warn } = createService({
      is: 'https://images.ctfassets.net/space/logo.png',
      en: null,
    })

    const pdf = await service.createApplicationPdf({
      id: 'application-id',
      organizationNationalId: nationalId,
    })
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
    expect(image).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(
      'Failed to download organization logo for PDF',
      {
        applicationId: 'application-id',
        error,
      },
    )
  })
})

describe('ApplicationsService.create value JSON', () => {
  it.each([
    {
      fieldType: FieldTypesEnum.CHECKBOX,
      fieldSettings: { isCheckboxGroup: true },
      list: [
        {
          id: 'email',
          value: 'email-tag',
          label: { is: 'Tölvupóstur', en: 'Email' },
          isSelected: true,
          subLabel: { is: 'Lýsing', en: 'Description' },
          tooltip: { is: 'Hjálp', en: 'Help' },
        },
        {
          id: 'sms',
          value: 'sms-tag',
          label: { is: 'SMS', en: 'SMS' },
          isSelected: false,
        },
        { id: 'post', value: 'post-tag', label: { is: 'Póstur', en: 'Post' } },
      ],
      expectedJson: undefined,
      expectedRows: [
        {
          order: 0,
          json: { checkboxValue: true, value: 'email-tag' },
        },
        {
          order: 1,
          json: { checkboxValue: false, value: 'sms-tag' },
        },
        {
          order: 2,
          json: { checkboxValue: false, value: 'post-tag' },
        },
      ],
    },
    {
      fieldType: FieldTypesEnum.CHECKBOX,
      fieldSettings: { isCheckboxGroup: true },
      list: [],
      expectedJson: undefined,
      expectedRows: [],
    },
    {
      fieldType: FieldTypesEnum.CHECKBOX,
      fieldSettings: { isCheckboxGroup: false },
      expectedJson: { checkboxValue: false, value: null },
    },
    {
      fieldType: FieldTypesEnum.FILE,
      fieldSettings: {},
      expectedJson: { s3Key: [], value: null },
    },
    {
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: { assetType: AssetTypes.REAL_ESTATE },
      expectedJson: {
        address: '',
        postalCode: '',
        municipality: '',
        propertyNumber: '',
      },
    },
    {
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: { assetType: AssetTypes.VEHICLE },
      expectedJson: { color: null, model: '', registrationNumber: '' },
    },
    {
      fieldType: FieldTypesEnum.FAMILY,
      fieldSettings: { familyType: FamilyTypes.CHILD },
      expectedJson: { nationalId: '', name: '' },
    },
    {
      fieldType: FieldTypesEnum.FAMILY,
      fieldSettings: { familyType: FamilyTypes.NATIONAL_ID_ESTATE },
      expectedJson: { nationalId: '', name: '' },
    },
    {
      fieldType: FieldTypesEnum.FAMILY,
      fieldSettings: { familyType: FamilyTypes.SPOUSE },
      expectedJson: { nationalId: '', name: '', maritalStatus: '' },
    },
    {
      fieldType: FieldTypesEnum.TEXTBOX,
      fieldSettings: {},
      expectedJson: { text: '' },
    },
  ])(
    'persists only subtype keys for $fieldType with $fieldSettings',
    async (testCase) => {
      const { fieldType, fieldSettings, expectedJson } = testCase
      const transaction = {}
      const createValue = jest.fn().mockResolvedValue(undefined)
      const service = {
        getForm: jest.fn().mockResolvedValue({
          id: 'form-id',
          status: FormStatus.IN_DEVELOPMENT,
          sections: [
            {
              screens: [
                {
                  fields: [
                    {
                      id: 'field-id',
                      fieldType,
                      fieldSettings,
                      ...('list' in testCase && { list: testCase.list }),
                    },
                  ],
                },
              ],
            },
          ],
        }),
        isFakeUserAllowed: jest.fn().mockReturnValue(true),
        getAllowedLoginTypes: jest.fn().mockResolvedValue([]),
        getLoginTypes: jest.fn().mockResolvedValue([]),
        isLoginAllowed: jest.fn().mockReturnValue(true),
        hasDelegation: jest.fn().mockReturnValue(true),
        formModel: {
          findByPk: jest.fn().mockResolvedValue({
            status: FormStatus.IN_DEVELOPMENT,
          }),
        },
        applicationModel: {
          create: jest.fn().mockResolvedValue({ id: 'application-id' }),
        },
        applicationEventModel: {
          create: jest.fn().mockResolvedValue(undefined),
        },
        valueModel: { create: createValue },
        sequelize: {
          transaction: jest
            .fn()
            .mockImplementation((callback) => callback(transaction)),
        },
        logger: { error: jest.fn() },
        getApplication: jest.fn().mockResolvedValue({ id: 'application-id' }),
      }
      const user = { nationalId: '0101307789' } as User

      await ApplicationsService.prototype.create.call(
        service as unknown as ApplicationsService,
        'form-slug',
        user,
      )

      const expectedRows =
        'expectedRows' in testCase
          ? testCase.expectedRows ?? []
          : [{ json: expectedJson }]
      expect(createValue).toHaveBeenCalledTimes(expectedRows.length)
      expectedRows.forEach((row, index) => {
        expect(createValue).toHaveBeenNthCalledWith(
          index + 1,
          {
            fieldId: 'field-id',
            fieldType,
            applicationId: 'application-id',
            ...row,
          },
          { transaction },
        )
      })
    },
  )
})

describe('ApplicationsService.create form locking', () => {
  const setup = (status = FormStatus.PUBLISHED) => {
    const transaction = { id: 'transaction' }
    const form = {
      id: 'form-id',
      status,
      isInaccessible: false,
      sections: [],
    }
    const lockedForm = { ...form }
    const formModel = {
      findByPk: jest.fn().mockResolvedValue(lockedForm),
    }
    const applicationModel = {
      create: jest.fn().mockResolvedValue({ id: 'application-id' }),
    }
    const applicationEventModel = {
      create: jest.fn().mockResolvedValue(undefined),
    }
    const service = Object.assign(
      Object.create(ApplicationsService.prototype),
      {
        getForm: jest.fn().mockResolvedValue(form),
        formModel,
        applicationModel,
        applicationEventModel,
        isFakeUserAllowed: jest.fn().mockReturnValue(true),
        getAllowedLoginTypes: jest.fn().mockResolvedValue([]),
        getLoginTypes: jest.fn().mockResolvedValue([]),
        isLoginAllowed: jest.fn().mockReturnValue(true),
        hasDelegation: jest.fn().mockReturnValue(true),
        sequelize: {
          transaction: jest.fn((callback) => callback(transaction)),
        },
        logger: { error: jest.fn() },
        getApplication: jest.fn().mockResolvedValue({}),
      },
    ) as ApplicationsService

    return {
      create: () =>
        service.create('form-slug', { nationalId: '0101307789' } as User),
      lockedForm,
      transaction,
      formModel,
      applicationModel,
      applicationEventModel,
    }
  }

  it.each([
    FormStatus.PUBLISHED,
    FormStatus.IN_DEVELOPMENT,
    FormStatus.PUBLISHED_BEING_CHANGED,
  ])('locks an eligible %s form before inserting a draft', async (status) => {
    const { create, transaction, formModel, applicationModel } = setup(status)

    await create()

    expect(formModel.findByPk).toHaveBeenCalledWith('form-id', {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    expect(formModel.findByPk.mock.invocationCallOrder[0]).toBeLessThan(
      applicationModel.create.mock.invocationCallOrder[0],
    )
    expect(applicationModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ApplicationStatus.DRAFT,
        isTest: status !== FormStatus.PUBLISHED,
      }),
      { transaction },
    )
  })

  it.each(['archived', 'inaccessible', 'deleted', 'changed status'])(
    'does not insert a draft if the form is %s after the initial read',
    async (change) => {
      const {
        create,
        lockedForm,
        formModel,
        applicationModel,
        applicationEventModel,
      } = setup()
      if (change === 'archived') {
        lockedForm.status = FormStatus.ARCHIVED
      } else if (change === 'inaccessible') {
        lockedForm.isInaccessible = true
      } else if (change === 'deleted') {
        formModel.findByPk.mockResolvedValueOnce(null)
      } else {
        lockedForm.status = FormStatus.PUBLISHED_BEING_CHANGED
      }

      await expect(create()).rejects.toThrow()

      expect(formModel.findByPk).toHaveBeenCalledWith(
        'form-id',
        expect.objectContaining({ lock: Transaction.LOCK.UPDATE }),
      )
      expect(applicationModel.create).not.toHaveBeenCalled()
      expect(applicationEventModel.create).not.toHaveBeenCalled()
    },
  )
})

describe.each([
  { hasSummaryScreen: true, withScreens: true },
  { hasSummaryScreen: true, withScreens: false },
  { hasSummaryScreen: false, withScreens: true },
  { hasSummaryScreen: false, withScreens: false },
])(
  'ApplicationsService.saveScreen hasSummaryScreen=$hasSummaryScreen withScreens=$withScreens',
  ({ hasSummaryScreen, withScreens }) => {
    const setupSaveScreen = () => {
      const application = {
        id: 'application',
        formId: 'form',
        completed: [] as string[],
        draftFinishedSteps: 1,
        draftTotalSteps: 0,
        save: jest.fn().mockResolvedValue(undefined),
      }
      const sections: SectionDto[] = [
        { id: 'input', sectionType: SectionTypes.INPUT },
        { id: 'payment', sectionType: SectionTypes.PAYMENT },
        { id: 'next-input', sectionType: SectionTypes.INPUT },
      ].map((section, displayOrder) => ({
        ...section,
        name: { is: '', en: '' },
        displayOrder,
        isHidden: false,
        isCompleted: false,
        screens:
          section.sectionType === SectionTypes.PAYMENT && withScreens
            ? [
                {
                  id: 'payment-screen',
                  identifier: 'payment-screen',
                  sectionId: section.id,
                  name: { is: '', en: '' },
                  displayOrder: 0,
                  isHidden: false,
                  isCompleted: false,
                  multiMax: 1,
                  isMulti: false,
                  shouldValidate: false,
                  fields: [],
                },
              ]
            : [],
      }))
      const service = Object.assign(
        Object.create(ApplicationsService.prototype),
        {
          applicationModel: {
            findByPk: jest.fn().mockResolvedValue(application),
          },
          formModel: {
            findByPk: jest.fn().mockResolvedValue({ hasSummaryScreen }),
          },
          getLoginTypes: jest.fn().mockResolvedValue([]),
          hasDelegation: jest.fn().mockReturnValue(true),
          doesUserMatchApplication: jest.fn().mockReturnValue(true),
          sequelize: {
            transaction: jest
              .fn()
              .mockImplementation((callback) => callback({})),
          },
        },
      ) as ApplicationsService

      return {
        application,
        save: (sectionId: string, increment: boolean) =>
          service.saveScreen(
            {
              applicationId: application.id,
              sectionId,
              screenId:
                sectionId === 'payment' && withScreens
                  ? 'payment-screen'
                  : undefined,
              sections,
              increment,
            },
            { nationalId: '0101307789' } as User,
          ),
      }
    }

    it('only counts payment completion as a separate step without a summary', async () => {
      const { application, save } = setupSaveScreen()

      await save('payment', true)

      expect(application.draftFinishedSteps).toBe(hasSummaryScreen ? 1 : 2)
      expect(application.completed).toContain('payment')
      if (withScreens) {
        expect(application.completed).toContain('payment-screen')
      }

      await save('payment', true)
      expect(application.draftFinishedSteps).toBe(hasSummaryScreen ? 1 : 2)
    })

    it('only reverses a payment step without a summary, while clearing completion IDs', async () => {
      const { application, save } = setupSaveScreen()
      application.completed = [
        'payment',
        ...(withScreens ? ['payment-screen'] : []),
      ]
      application.draftFinishedSteps = hasSummaryScreen ? 1 : 2

      await save('next-input', false)

      expect(application.draftFinishedSteps).toBe(1)
      expect(application.completed).not.toContain('payment')
      expect(application.completed).not.toContain('payment-screen')
    })

    it('continues counting ordinary sections in either summary configuration', async () => {
      const { application, save } = setupSaveScreen()

      await save('input', true)
      expect(application.draftFinishedSteps).toBe(2)

      await save('payment', false)
      expect(application.draftFinishedSteps).toBe(1)
      expect(application.completed).not.toContain('input')
    })
  },
)

describe.each([
  'CHECKBOX_GROUP',
  FieldTypesEnum.CHECKBOX,
  FieldTypesEnum.DROPDOWN_LIST,
  FieldTypesEnum.RADIO_BUTTONS,
])('ApplicationsService.saveScreen hidden %s values', (mode) => {
  const isCheckboxGroup = mode === 'CHECKBOX_GROUP'
  const fieldType = isCheckboxGroup ? FieldTypesEnum.CHECKBOX : mode
  it.each([
    { hiddenLevel: 'field', onCurrentScreen: false },
    { hiddenLevel: 'screen', onCurrentScreen: false },
    { hiddenLevel: 'section', onCurrentScreen: false },
    { hiddenLevel: 'field', onCurrentScreen: true },
    { hiddenLevel: 'screen', onCurrentScreen: true },
    { hiddenLevel: 'section', onCurrentScreen: true },
  ])(
    'clears stored values for hidden $hiddenLevel with onCurrentScreen=$onCurrentScreen',
    async ({ hiddenLevel, onCurrentScreen }) => {
      const transaction = {}
      const application = {
        id: 'application',
        formId: 'form',
        save: jest.fn().mockResolvedValue(undefined),
      }
      const sections: SectionDto[] = ['current', 'other'].map((id) => ({
        id,
        name: { is: '', en: '' },
        sectionType: SectionTypes.INPUT,
        displayOrder: 0,
        isHidden: id === 'other' && hiddenLevel === 'section',
        isCompleted: false,
        screens: [
          {
            id: `${id}-screen`,
            identifier: `${id}-screen`,
            sectionId: id,
            name: { is: '', en: '' },
            displayOrder: 0,
            isHidden: id === 'other' && hiddenLevel === 'screen',
            isCompleted: false,
            multiMax: 1,
            isMulti: false,
            shouldValidate: false,
            fields: [fieldType, FieldTypesEnum.TEXTBOX].map((type) => ({
              id: `${id}-${type}`,
              identifier: `${id}-${type}`,
              screenId: `${id}-screen`,
              name: { is: '', en: '' },
              informationText: { is: '', en: '' },
              tooltip: { is: '', en: '' },
              displayOrder: 0,
              fieldType: type,
              ...(isCheckboxGroup &&
                type === fieldType && { fieldSettings: { isCheckboxGroup } }),
              isHidden: id === 'other' && hiddenLevel === 'field',
              isPartOfMultiset: onCurrentScreen && type === fieldType,
              isRequired: false,
              values: [],
            })),
          },
        ],
      }))
      const update = jest.fn().mockResolvedValue([2])
      const destroy = jest.fn()
      const create = jest.fn()
      const literal = jest.fn((sql: string) => sql)
      const escape = jest.fn((json: string) => `'${json}'`)
      const service = Object.assign(
        Object.create(ApplicationsService.prototype),
        {
          applicationModel: {
            findByPk: jest.fn().mockResolvedValue(application),
          },
          formModel: { findByPk: jest.fn().mockResolvedValue({}) },
          getLoginTypes: jest.fn().mockResolvedValue([]),
          hasDelegation: jest.fn().mockReturnValue(true),
          doesUserMatchApplication: jest.fn().mockReturnValue(true),
          valueModel: { update, destroy, create },
          sequelize: {
            transaction: jest
              .fn()
              .mockImplementation((callback) => callback(transaction)),
            literal,
            escape,
          },
        },
      ) as ApplicationsService

      await service.saveScreen(
        {
          applicationId: application.id,
          sectionId: onCurrentScreen ? 'other' : 'current',
          screenId: onCurrentScreen ? 'other-screen' : 'current-screen',
          sections,
        },
        { nationalId: '0101307789' } as User,
      )

      const resetJson = JSON.stringify(
        fieldType === FieldTypesEnum.CHECKBOX
          ? { checkboxValue: false }
          : { label: null, value: null },
      )
      expect(escape).toHaveBeenCalledWith(resetJson)
      const allowedKeys =
        fieldType === FieldTypesEnum.CHECKBOX
          ? ['checkboxValue', 'value']
          : ['label', 'value']
      expect(update).toHaveBeenCalledTimes(1)
      expect(update).toHaveBeenCalledWith(
        {
          json: expect.stringContaining(
            `WHERE '${JSON.stringify(
              allowedKeys,
            )}'::jsonb ? key) || '${resetJson}'::jsonb`,
          ),
        },
        {
          where: {
            applicationId: application.id,
            fieldId: `other-${fieldType}`,
            fieldType,
          },
          transaction,
        },
      )
      expect(destroy).not.toHaveBeenCalled()
      expect(create).not.toHaveBeenCalled()
      expect(application.save).toHaveBeenCalledWith({ transaction })
    },
  )
})

it.each([
  {
    fieldType: FieldTypesEnum.DATE_PICKER,
    fieldSettings: undefined,
    json: { date: null, months: null },
    keys: ['date'],
    patch: { date: null },
  },
  {
    fieldType: FieldTypesEnum.CHECKBOX,
    fieldSettings: { isCheckboxGroup: true },
    json: { checkboxValue: true, value: 'email-tag', text: 'Unrelated value' },
    keys: ['checkboxValue', 'value'],
    patch: { checkboxValue: true, value: 'email-tag' },
  },
  ...[undefined, {}].map((fieldSettings) => ({
    fieldType: FieldTypesEnum.FAMILY,
    fieldSettings,
    json: { nationalId: '0101302399', months: null },
    keys: ['nationalId', 'name', 'maritalStatus'],
    patch: { nationalId: '0101302399' },
  })),
])(
  'saves $fieldType values without dropping allowed stored properties (case %#)',
  async ({ fieldType, fieldSettings, json, keys, patch }) => {
    const field = {
      id: 'date-field',
      identifier: 'date-field',
      screenId: 'screen',
      name: { is: '', en: '' },
      displayOrder: 0,
      fieldType,
      fieldSettings,
      informationText: { is: '', en: '' },
      tooltip: { is: '', en: '' },
      isPartOfMultiset: false,
      isHidden: false,
      isRequired: false,
      values: [{ id: 'answer', order: 0, json }],
    }
    const update = jest.fn()
    const escape = jest.fn((json: string) => `'${json}'`)
    const service = Object.assign(
      Object.create(ApplicationsService.prototype),
      {
        applicationModel: {
          findByPk: jest.fn().mockResolvedValue({
            id: 'application',
            formId: 'form',
            values: [
              {
                id: 'answer',
                fieldId: field.id,
                json: { maritalStatus: 'Married' },
              },
            ],
            save: jest.fn(),
          }),
        },
        formModel: { findByPk: jest.fn().mockResolvedValue({}) },
        getLoginTypes: jest.fn().mockResolvedValue([]),
        hasDelegation: jest.fn().mockReturnValue(true),
        doesUserMatchApplication: jest.fn().mockReturnValue(true),
        valueModel: { update },
        sequelize: {
          transaction: jest.fn(async (callback) => callback({})),
          literal: (sql: string) => sql,
          escape,
        },
      },
    ) as ApplicationsService

    await service.saveScreen(
      {
        applicationId: 'application',
        sectionId: 'section',
        screenId: 'screen',
        sections: [
          {
            id: 'section',
            name: { is: '', en: '' },
            sectionType: SectionTypes.INPUT,
            displayOrder: 0,
            isHidden: false,
            isCompleted: false,
            screens: [
              {
                id: 'screen',
                identifier: 'screen',
                sectionId: 'section',
                name: { is: '', en: '' },
                displayOrder: 0,
                isHidden: false,
                isCompleted: false,
                multiMax: 1,
                isMulti: false,
                shouldValidate: false,
                fields: [field],
              },
            ],
          },
        ],
      },
      {
        nationalId: '0101307789',
        scope: [],
        authorization: '',
        client: 'test',
      },
    )

    expect(escape.mock.calls).toEqual([
      [JSON.stringify(keys)],
      [JSON.stringify(patch)],
    ])
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith(
      {
        json: expect.stringContaining(
          `WHERE '${JSON.stringify(keys)}'::jsonb ? key`,
        ),
      },
      expect.objectContaining({
        where: {
          id: 'answer',
          applicationId: 'application',
          fieldId: field.id,
          fieldType: field.fieldType,
        },
      }),
    )
  },
)

it('stores only the participant id for each registration value on save', async () => {
  const destroy = jest.fn()
  const create = jest.fn()
  const transaction = {}
  const service = Object.assign(Object.create(ApplicationsService.prototype), {
    applicationModel: {
      findByPk: jest.fn().mockResolvedValue({
        id: 'application',
        formId: 'form',
        values: [],
        save: jest.fn(),
      }),
    },
    formModel: { findByPk: jest.fn().mockResolvedValue({}) },
    getLoginTypes: jest.fn().mockResolvedValue([]),
    hasDelegation: jest.fn().mockReturnValue(true),
    doesUserMatchApplication: jest.fn().mockReturnValue(true),
    valueModel: { destroy, create },
    sequelize: {
      transaction: jest.fn(async (callback) => callback(transaction)),
    },
  }) as ApplicationsService

  await service.saveScreen(
    {
      applicationId: 'application',
      sectionId: 'section',
      screenId: 'screen',
      sections: [
        {
          id: 'section',
          name: { is: '', en: '' },
          sectionType: SectionTypes.INPUT,
          displayOrder: 0,
          isHidden: false,
          isCompleted: false,
          screens: [
            {
              id: 'screen',
              identifier: 'screen',
              sectionId: 'section',
              name: { is: '', en: '' },
              displayOrder: 0,
              isHidden: false,
              isCompleted: false,
              multiMax: 1,
              isMulti: false,
              shouldValidate: false,
              fields: [
                {
                  id: 'registration',
                  identifier: 'registration',
                  screenId: 'screen',
                  name: { is: '', en: '' },
                  displayOrder: 0,
                  fieldType: FieldTypesEnum.REGISTRATION,
                  informationText: { is: '', en: '' },
                  tooltip: { is: '', en: '' },
                  isPartOfMultiset: false,
                  isHidden: false,
                  isRequired: false,
                  values: [1, 2].map((index) => ({
                    id: `value-${index}`,
                    order: index - 1,
                    json: {
                      participantId: `participant-${index}`,
                      name: `Þátttakandi ${index}`,
                      nationalId: `010130000${index}`,
                      status: 'RESERVED',
                    },
                  })),
                },
              ],
            },
          ],
        },
      ],
    },
    { nationalId: '0101307789' } as User,
  )

  expect(destroy).toHaveBeenCalledWith({
    where: { fieldId: 'registration', applicationId: 'application' },
    transaction,
  })
  expect(create.mock.calls.map(([value]) => value)).toEqual(
    [1, 2].map((index) => ({
      fieldId: 'registration',
      fieldType: FieldTypesEnum.REGISTRATION,
      applicationId: 'application',
      order: index - 1,
      json: { participantId: `participant-${index}` },
    })),
  )
})

it.each([
  {
    children: [
      { name: 'First child', nationalId: '0101202989' },
      { name: 'Second child', nationalId: '0101212989' },
    ],
  },
  { children: [{ name: 'Second child', nationalId: '0101212989' }] },
  { children: [] },
])(
  'saves and reopens child selections, including an empty selection (case %#)',
  async ({ children }) => {
    const transaction = {}
    const application = {
      id: 'application',
      formId: 'form',
      save: jest.fn().mockResolvedValue(undefined),
    }
    const sections: SectionDto[] = [
      {
        id: 'section',
        name: { is: '', en: '' },
        sectionType: SectionTypes.INPUT,
        displayOrder: 0,
        isHidden: false,
        isCompleted: false,
        screens: [
          {
            id: 'screen',
            identifier: 'screen',
            sectionId: 'section',
            name: { is: '', en: '' },
            displayOrder: 0,
            isHidden: false,
            isCompleted: false,
            multiMax: 1,
            isMulti: false,
            shouldValidate: false,
            fields: [
              {
                id: 'children',
                identifier: 'children',
                screenId: 'screen',
                name: { is: 'Children', en: 'Children' },
                informationText: { is: '', en: '' },
                tooltip: { is: '', en: '' },
                displayOrder: 0,
                fieldType: FieldTypesEnum.FAMILY,
                fieldSettings: {
                  familyType: FamilyTypes.CHILD,
                },
                isHidden: false,
                isPartOfMultiset: false,
                isRequired: false,
                values: children.map((json, order) => ({
                  id: `child-${order}`,
                  order,
                  json: { ...json, text: 'Not a child value', months: null },
                })),
              },
            ],
          },
        ],
      },
    ]
    let storedValues = [
      {
        id: 'previous-child',
        order: 0,
        json: { name: 'First child', nationalId: '0101202989' },
      },
    ]
    const destroy = jest.fn(async () => {
      const count = storedValues.length
      storedValues = []
      return count
    })
    const create = jest.fn(
      async (value: {
        order: number
        json: { name: string; nationalId: string }
      }) => {
        storedValues.push({ id: `saved-${value.order}`, ...value })
      },
    )
    const update = jest.fn()
    const formModel = {
      findByPk: jest.fn().mockResolvedValue({}),
      findOne: jest.fn().mockImplementation(async () => ({
        id: 'form',
        slug: 'form-slug',
        sections: sections.map((section) => ({
          ...section,
          screens: section.screens?.map((screen) => ({
            ...screen,
            fields: [
              { ...screen.fields?.[0], values: storedValues },
              {
                id: 'empty-spouse',
                fieldType: FieldTypesEnum.FAMILY,
                fieldSettings: { familyType: FamilyTypes.SPOUSE },
                values: [],
              },
              {
                id: 'empty-text',
                fieldType: FieldTypesEnum.TEXTBOX,
                values: [],
              },
              {
                id: 'saved-text',
                fieldType: FieldTypesEnum.TEXTBOX,
                values: [{ id: 'text-value', json: { text: 'Saved' } }],
              },
            ],
          })),
        })),
      })),
    }
    const service = Object.assign(
      Object.create(ApplicationsService.prototype),
      {
        applicationModel: {
          findByPk: jest.fn().mockResolvedValue(application),
          findOne: jest.fn().mockResolvedValue(application),
        },
        formModel,
        applicationMapper: new ApplicationMapper(),
        getAllowedLoginTypes: jest.fn().mockResolvedValue([]),
        getLoginTypes: jest.fn().mockResolvedValue([]),
        hasDelegation: jest.fn().mockReturnValue(true),
        doesUserMatchApplication: jest.fn().mockReturnValue(true),
        valueModel: { destroy, create, update },
        sequelize: {
          transaction: jest.fn(async (callback) => callback(transaction)),
        },
        registrationParticipantsService: { applyParticipants: jest.fn() },
      },
    ) as ApplicationsService
    const user: User = {
      nationalId: '0101307789',
      scope: [],
      authorization: '',
      client: 'test',
    }

    await service.saveScreen(
      {
        applicationId: application.id,
        screenId: 'screen',
        sectionId: 'section',
        sections,
      },
      user,
    )

    expect(destroy).toHaveBeenCalledWith({
      where: { fieldId: 'children', applicationId: application.id },
      transaction,
    })
    expect(create).toHaveBeenCalledTimes(children.length)
    children.forEach((json, order) => {
      expect(create).toHaveBeenNthCalledWith(
        order + 1,
        {
          fieldId: 'children',
          fieldType: FieldTypesEnum.FAMILY,
          applicationId: application.id,
          order,
          json,
        },
        { transaction },
      )
      expect(destroy.mock.invocationCallOrder[0]).toBeLessThan(
        create.mock.invocationCallOrder[order],
      )
    })
    expect(update).not.toHaveBeenCalled()

    const reopened = await service.getApplication(
      application.id,
      'form-slug',
      null,
    )
    const fields = reopened.application?.sections?.[0].screens?.[0].fields

    expect(fields?.map((field) => field.id)).toEqual(['children', 'saved-text'])
    expect(fields?.[0].values?.map((value) => value.json)).toEqual(children)
    expect(fields?.[1].values).toEqual([
      { id: 'text-value', json: { text: 'Saved' } },
    ])
    expect(formModel.findOne.mock.calls[0]).toMatchObject([
      {
        include: [
          {
            include: [
              {
                include: [
                  {
                    include: [
                      {},
                      {
                        model: Value,
                        required: false,
                        where: { applicationId: application.id },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {},
        ],
      },
    ])
  },
)

describe('ApplicationsService.calculateDraftTotalSteps', () => {
  it.each([
    { hasSummaryScreen: true, hiddenTotal: 3, visibleTotal: 3 },
    { hasSummaryScreen: false, hiddenTotal: 2, visibleTotal: 3 },
  ])(
    'counts a newly visible payment with hasSummaryScreen=$hasSummaryScreen',
    async ({ hasSummaryScreen, hiddenTotal, visibleTotal }) => {
      const paymentSection = {
        id: 'payment',
        sectionType: SectionTypes.PAYMENT,
        isHidden: true,
      }
      const sections = [
        { id: 'premises', sectionType: SectionTypes.PREMISES, isHidden: false },
        { id: 'parties', sectionType: SectionTypes.PARTIES, isHidden: false },
        { id: 'input', sectionType: SectionTypes.INPUT, isHidden: false },
        { id: 'hidden-input', sectionType: SectionTypes.INPUT, isHidden: true },
        {
          id: 'summary',
          sectionType: SectionTypes.SUMMARY,
          isHidden: !hasSummaryScreen,
        },
        paymentSection,
        {
          id: 'completed',
          sectionType: SectionTypes.COMPLETED,
          isHidden: false,
        },
      ].map((section, displayOrder) => ({
        ...section,
        name: { is: '', en: '' },
        displayOrder,
        isCompleted: false,
      }))

      await expect(
        ApplicationsService.prototype['calculateDraftTotalSteps'](
          sections,
          hasSummaryScreen,
        ),
      ).resolves.toBe(hiddenTotal)

      const visibleSections = sections.map((section) =>
        section.id === paymentSection.id
          ? { ...section, isHidden: false }
          : section,
      )

      await expect(
        ApplicationsService.prototype['calculateDraftTotalSteps'](
          visibleSections,
          hasSummaryScreen,
        ),
      ).resolves.toBe(visibleTotal)
    },
  )
})

describe('ApplicationsService.getApplication transaction', () => {
  it.each([false, true])(
    'loads the application and its form with a transaction supplied: %s',
    async (withTransaction) => {
      const transaction: Transaction | undefined = withTransaction
        ? {
            commit: jest.fn(),
            rollback: jest.fn(),
            afterCommit: jest.fn(),
            LOCK: Transaction.LOCK,
          }
        : undefined
      const application = { id: 'application-id', formId: 'form-id' }
      const form = {
        id: 'form-id',
        slug: 'form-slug',
        sections: [{ sectionType: SectionTypes.PARTIES, screens: [] }],
      }
      const applicationModel = {
        findOne: jest.fn().mockResolvedValue(application),
      }
      const formModel = {
        findOne: jest.fn().mockResolvedValue(form),
      }
      const service = Object.assign(
        Object.create(ApplicationsService.prototype),
        {
          applicationModel,
          formModel,
          applicationMapper: {
            mapFormToApplicationDto: jest.fn().mockReturnValue({
              id: application.id,
            }),
          },
          logger: { warn: jest.fn(), error: jest.fn() },
          registrationParticipantsService: { applyParticipants: jest.fn() },
        },
      ) as ApplicationsService

      const response = withTransaction
        ? await service.getApplication(
            application.id,
            form.slug,
            null,
            transaction,
          )
        : await service.getApplication(application.id, form.slug, null)

      expect(response.application).toMatchObject({ id: application.id })
      expect(applicationModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: application.id },
          transaction,
        }),
      )
      expect(formModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: form.id },
          transaction,
        }),
      )
    },
  )
})

describe('ApplicationsService.submit payment visibility', () => {
  const user = { nationalId: '0101307789' } as User

  const setupSubmission = ({
    fieldHidden = false,
    screenHidden = false,
    sectionHidden = false,
    fulfilled = false,
    paymentLocale = undefined as Locale | undefined,
    hasSummaryScreen = false,
    fieldType = FieldTypesEnum.PAYMENT as string,
  } = {}) => {
    const application = {
      id: 'application-id',
      formId: 'form-id',
      status: ApplicationStatus.DRAFT as string,
      save: jest.fn().mockResolvedValue(undefined),
    }
    const transaction = { id: 'transaction' }
    const registrationFinalize = jest.fn().mockResolvedValue(undefined)
    const service = {
      applicationModel: {
        findByPk: jest.fn().mockResolvedValue(application),
      },
      formModel: {
        findByPk: jest.fn().mockResolvedValue({
          id: 'form-id',
          hasPayment: true,
          hasSummaryScreen,
        }),
      },
      getLoginTypes: jest.fn().mockResolvedValue([]),
      hasDelegation: jest.fn().mockReturnValue(true),
      doesUserMatchApplication: jest.fn().mockReturnValue(true),
      getApplication: jest.fn().mockResolvedValue({
        application: {
          id: 'application-id',
          hasSummaryScreen,
          sections: [
            {
              sectionType: SectionTypes.PAYMENT,
              isHidden: sectionHidden,
              screens: [
                {
                  isHidden: screenHidden,
                  fields: [{ fieldType, isHidden: fieldHidden }],
                },
              ],
            },
          ],
        },
      }),
      paymentModel: {
        findOne: jest
          .fn()
          .mockResolvedValue(
            fulfilled
              ? { fulfilled, definition: { locale: paymentLocale } }
              : null,
          ),
      },
      applicationEventModel: {
        create: jest.fn().mockResolvedValue({ destroy: jest.fn() }),
      },
      serviceManager: { send: jest.fn().mockResolvedValue(true) },
      logger: { info: jest.fn() },
      sequelize: {
        transaction: jest.fn((callback) => callback(transaction)),
      },
      registrationParticipantsService: {
        prepareSubmit: jest.fn().mockResolvedValue({
          statuses: new Map(),
          finalize: registrationFinalize,
        }),
        applyParticipants: jest.fn(),
      },
    }
    const instance = Object.assign(
      Object.create(ApplicationsService.prototype),
      service,
    ) as ApplicationsService

    return {
      service,
      application,
      transaction,
      registrationFinalize,
      submit: (submittingUser?: User, locale?: Locale) =>
        ApplicationsService.prototype.submit.call(
          instance,
          application.id,
          submittingUser,
          locale,
        ),
    }
  }

  it.each([false, true])(
    'submits with hidden payment fields and hasSummaryScreen=%s',
    async (hasSummaryScreen) => {
      const { service, submit } = setupSubmission({
        fieldHidden: true,
        hasSummaryScreen,
      })

      await expect(submit(user)).resolves.toMatchObject({
        submissionFailed: false,
      })
      expect(service.paymentModel.findOne).not.toHaveBeenCalled()
      expect(service.serviceManager.send).toHaveBeenCalledTimes(1)
    },
  )

  it.each([
    { screenHidden: true },
    { sectionHidden: true },
    { fieldType: FieldTypesEnum.PAYMENT_QUANTITY },
  ])('does not require payment for %j', async (settings) => {
    const { service, submit } = setupSubmission(settings)

    await expect(submit(user)).resolves.toMatchObject({
      submissionFailed: false,
    })
    expect(service.paymentModel.findOne).not.toHaveBeenCalled()
  })

  it('rejects an unfulfilled visible payment', async () => {
    const { service, submit } = setupSubmission()

    await expect(submit(user)).rejects.toThrow('Payment not fulfilled')
    expect(service.serviceManager.send).not.toHaveBeenCalled()
  })

  it('uses the stored locale when a fulfilled payment submits without user context', async () => {
    const { submit, service } = setupSubmission({
      fulfilled: true,
      paymentLocale: 'en',
    })

    await expect(submit()).resolves.toMatchObject({ submissionFailed: false })
    expect(service.serviceManager.send).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'application-id' }),
      '',
      '',
      'en',
    )
  })

  it('passes the requested locale from an authenticated submission', async () => {
    const { submit, service } = setupSubmission({ fieldHidden: true })

    await expect(submit(user, 'en')).resolves.toMatchObject({
      submissionFailed: false,
    })
    expect(service.serviceManager.send).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'application-id' }),
      '',
      '',
      'en',
    )
  })

  it('still requires user context when every payment is hidden', async () => {
    const { service, submit } = setupSubmission({ fieldHidden: true })

    await expect(submit()).rejects.toThrow('without user context')
    expect(service.serviceManager.send).not.toHaveBeenCalled()
  })

  it('holds the application lock through sending and saving the completed status', async () => {
    const { service, application, transaction, submit } = setupSubmission({
      fieldHidden: true,
    })
    let transactionActive = false
    service.sequelize.transaction.mockImplementation(async (callback) => {
      transactionActive = true
      try {
        return await callback(transaction)
      } finally {
        transactionActive = false
      }
    })
    service.serviceManager.send.mockImplementation(async () => {
      expect(transactionActive).toBe(true)
      expect(service.applicationModel.findByPk).toHaveBeenCalledWith(
        application.id,
        {
          transaction,
          lock: Transaction.LOCK.UPDATE,
        },
      )
      expect(application.save).not.toHaveBeenCalled()
      return true
    })
    application.save.mockImplementation(async () => {
      expect(transactionActive).toBe(true)
      expect(application.status).toBe(ApplicationStatus.COMPLETED)
    })

    await expect(submit(user)).resolves.toMatchObject({
      submissionFailed: false,
    })

    expect(application.save).toHaveBeenCalledWith({ transaction })
    expect(service.getApplication).toHaveBeenCalledWith(
      application.id,
      '',
      null,
      transaction,
    )
    expect(service.applicationEventModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ applicationId: application.id }),
      { transaction },
    )
    expect(transactionActive).toBe(false)
  })

  it.each(['completed', 'deleted'])(
    'does not send if the application was %s while waiting for the row lock',
    async (state) => {
      const { service, application, submit } = setupSubmission({
        fieldHidden: true,
      })
      let releaseLock!: () => void
      const lockReleased = new Promise<void>((resolve) => {
        releaseLock = resolve
      })
      service.applicationModel.findByPk.mockImplementation(async () => {
        await lockReleased
        application.status = ApplicationStatus.COMPLETED
        return state === 'deleted' ? null : application
      })

      const result = submit(user)
      expect(service.serviceManager.send).not.toHaveBeenCalled()
      const rejection = expect(result).rejects.toThrow(
        state === 'deleted' ? 'not found' : 'not a draft',
      )
      releaseLock()
      await rejection

      expect(service.serviceManager.send).not.toHaveBeenCalled()
      expect(service.applicationEventModel.create).not.toHaveBeenCalled()
      expect(application.save).not.toHaveBeenCalled()
    },
  )

  it('keeps the draft eligible for retry when sending fails', async () => {
    const { service, application, transaction, registrationFinalize, submit } =
      setupSubmission({
        fieldHidden: true,
      })
    const destroy = jest.fn().mockResolvedValue(undefined)
    service.applicationEventModel.create.mockResolvedValue({ destroy })
    service.serviceManager.send.mockResolvedValue(false)

    await expect(submit(user)).resolves.toMatchObject({
      submissionFailed: true,
    })

    expect(application.status).toBe(ApplicationStatus.DRAFT)
    expect(application.save).not.toHaveBeenCalled()
    expect(destroy).toHaveBeenCalledWith({ transaction })
    expect(registrationFinalize).not.toHaveBeenCalled()
  })

  it('confirms registrations only after the application has been sent', async () => {
    const { service, registrationFinalize, submit } = setupSubmission({
      fieldHidden: true,
    })
    service.serviceManager.send.mockImplementation(async () => {
      expect(registrationFinalize).not.toHaveBeenCalled()
      return true
    })

    await expect(submit(user)).resolves.toMatchObject({
      submissionFailed: false,
    })
    expect(registrationFinalize).toHaveBeenCalledTimes(1)
  })

  it('sends the registration statuses the participants get on submit', async () => {
    const { service, transaction, submit } = setupSubmission({
      fieldHidden: true,
    })
    const statuses = new Map([['participant', 'REGISTERED']])
    service.registrationParticipantsService.prepareSubmit.mockResolvedValue({
      statuses,
      finalize: jest.fn(),
    })
    service.serviceManager.send.mockImplementation(async () => {
      expect(
        service.registrationParticipantsService.applyParticipants,
      ).toHaveBeenCalledWith(expect.anything(), transaction, statuses)
      return true
    })

    await submit(user)

    expect(service.serviceManager.send).toHaveBeenCalledTimes(1)
  })

  it('does not send the application when its registrations are invalid', async () => {
    const { service, application, registrationFinalize, submit } =
      setupSubmission({
        fieldHidden: true,
      })
    const validationError = {
      hasError: true,
      title: { is: 'Sæti ekki lengur laus', en: 'Seats no longer available' },
    }
    service.registrationParticipantsService.prepareSubmit.mockResolvedValue({
      validationError,
      finalize: registrationFinalize,
    })

    await expect(submit(user)).resolves.toEqual({
      submissionFailed: true,
      validationError,
    })
    expect(service.serviceManager.send).not.toHaveBeenCalled()
    expect(application.save).not.toHaveBeenCalled()
  })
})
