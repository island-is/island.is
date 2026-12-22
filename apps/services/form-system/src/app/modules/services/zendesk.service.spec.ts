import { LOGGER_PROVIDER } from '@island.is/logging'
import { Test } from '@nestjs/testing'
import { environment } from '../../../environments'
import { FileService } from '../file/file.service'
import { ZendeskService } from './zendesk.service'
import {
  ApplicantTypesEnum,
  AssetTypes,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/shared'
import { ApplicationDto } from '../applications/models/dto/application.dto'
import { FieldDto } from '../fields/models/dto/field.dto'
import { ScreenDto } from '../screens/models/dto/screen.dto'
import { SectionDto } from '../sections/models/dto/section.dto'
import { SectionInfo } from '../../dataTypes/sectionInfo.model'

describe('ZendeskService', () => {
  const originalEnvironment = process.env.name
  const originalProduction = environment.production
  const config = {
    FORM_SYSTEM_ZENDESK_TENANT_ID_SANDBOX: 'digitaliceland1715002531',
    FORM_SYSTEM_ZENDESK_TENANT_ID_PROD: 'digitaliceland',
    FORM_SYSTEM_ZENDESK_API_KEY_SANDBOX: 'sandbox-test-key',
    FORM_SYSTEM_ZENDESK_API_KEY_PROD: 'production-test-key',
    HEILSA_API_KEY: 'heilsa-test-key',
    HASKOLI_ISLANDS_API_KEY: 'university-test-key',
  }
  const originalConfig = Object.fromEntries(
    Object.keys(config).map((key) => [key, process.env[key]]),
  )

  beforeEach(() => {
    Object.assign(process.env, config)
    environment.production = true
  })

  afterEach(() => {
    environment.production = originalProduction
    for (const [key, value] of Object.entries({
      ...originalConfig,
      name: originalEnvironment,
    })) {
      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }
  })

  const setup = async () => {
    const module = await Test.createTestingModule({
      providers: [
        ZendeskService,
        {
          provide: LOGGER_PROVIDER,
          useValue: { info: jest.fn(), error: jest.fn() },
        },
        {
          provide: FileService,
          useValue: {
            getFile: jest
              .fn()
              .mockResolvedValue(Buffer.from('attachment').toString('base64')),
          },
        },
      ],
    }).compile()
    const service = module.get(ZendeskService)
    const fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ticket: { id: 1 } }),
    })
    service.enhancedFetch = fetch
    return { service, fetch, fileService: module.get(FileService) }
  }

  const applicationWithFields = (
    fields: FieldDto[],
    isMulti = true,
  ): ApplicationDto => ({
    id: 'application',
    sections: [
      Object.assign(new SectionDto(), {
        name: { is: 'Section' },
        sectionType: SectionTypes.INPUT,
        screens: [
          Object.assign(new ScreenDto(), {
            name: { is: 'Screen' },
            isMulti,
            fields,
          }),
        ],
      }),
    ],
  })

  it.each([false, true])(
    'renders each checkbox as standalone in the ticket and custom field (populated: %s)',
    async (populated) => {
      process.env.name = 'local'
      const { service, fetch } = await setup()
      const application = applicationWithFields(
        [
          Object.assign(new FieldDto(), {
            id: 'notifications',
            name: { is: 'Tilkynningar' },
            informationText: { is: 'Veldu tilkynningar.' },
            fieldType: FieldTypesEnum.CHECKBOX,
            isRequired: true,
            isPartOfMultiset: false,
            fieldSettings: {
              isCheckboxGroup: !populated,
              shouldPopulate: populated,
              zendeskIsCustomField: true,
              zendeskCustomFieldId: '456',
            },
            list: [
              {
                id: 'email',
                label: { is: 'Tölvupóstur', en: 'Email' },
                subLabel: { is: 'Lýsing' },
              },
              { id: 'sms', label: { is: 'SMS', en: 'SMS' } },
              { id: 'push', label: { is: 'Ýtitilkynning', en: 'Push' } },
            ],
            values: [
              {
                order: 0,
                json: { checkboxValue: !populated, value: 'email-tag' },
                ...(populated && {
                  displayMetadata: {
                    label: { is: 'Tölvupóstur', en: 'Email' },
                    subLabel: { is: 'Lýsing' },
                  },
                }),
              },
              {
                order: 1,
                json: { checkboxValue: populated, value: 'sms-tag' },
                ...(populated && {
                  displayMetadata: { label: { is: 'SMS', en: 'SMS' } },
                }),
              },
              ...(populated
                ? [
                    {
                      order: 2,
                      json: { checkboxValue: false, value: 'push-tag' },
                      displayMetadata: {
                        label: { is: 'Ýtitilkynning', en: 'Push' },
                      },
                    },
                  ]
                : []),
            ],
          }),
        ],
        false,
      )
      await expect(service.sendToZendesk(application)).resolves.toBe(true)
      const ticket = JSON.parse(fetch.mock.calls[0][1].body).ticket
      expect(ticket.comment.html_body).toContain('Tölvupóstur')
      expect(ticket.comment.html_body).toContain('SMS')
      expect(ticket.comment.html_body).toContain('Ýtitilkynning')
      expect(ticket.comment.html_body).not.toContain('email-tag')
      expect(ticket.comment.html_body).not.toContain('sms-tag')
      expect(ticket.comment.html_body).not.toContain('<strong>1.</strong>')
      const body = ticket.comment.html_body as string
      expect(body.match(/Veldu tilkynningar\./g)).toHaveLength(1)
      expect(body.match(/Tilkynningar/g)).toHaveLength(1)
      expect(body).toMatch(
        /Veldu tilkynningar\..*>Tilkynningar \*<\/h5>.*>Tölvupóstur<br \/>Lýsing<\/h5>/,
      )
      expect(body).not.toMatch(/(Tölvupóstur|SMS|Ýtitilkynning)\s*\*/)
      expect(body.match(/padding-left:16px">Hakað við<\/p>/g)).toHaveLength(1)
      expect(
        body.match(/padding-left:16px">Ekki hakað við<\/p>/g),
      ).toHaveLength(2)
      expect(ticket.custom_fields).toContainEqual({
        id: 456,
        value: populated ? 'SMS' : 'Tölvupóstur',
      })
    },
  )

  it('renders inline links with escaped labels and URLs in premise descriptions', async () => {
    process.env.name = 'local'
    const { service, fetch } = await setup()
    const application = applicationWithFields([], false)
    application.sectionInfo = new SectionInfo()
    application.sectionInfo.additionalPremises = [
      {
        title: { is: 'Title', en: '' },
        description: {
          is: 'Sjá [Lesa meira á Ísland.is](http://island.is)\n[A & B](https://example.is?a=1&b=2) [Other](javascript:void(0))',
          en: '',
        },
      },
    ]
    await service.sendToZendesk(application)
    const body = JSON.parse(fetch.mock.calls[0][1].body).ticket.comment
      .html_body
    expect(body).toContain(
      'Sjá <a href="https://island.is">Lesa meira á Ísland.is</a><br /><a href="https://example.is?a=1&amp;b=2">A &amp; B</a> [Other](javascript:void(0))',
    )
  })

  it('lists vehicle registration, model and color in display order', async () => {
    process.env.name = 'local'
    const { service, fetch } = await setup()
    const application = applicationWithFields(
      [
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.ASSETS,
          fieldSettings: { assetType: AssetTypes.VEHICLE },
          values: [
            {
              json: {
                color: { is: 'Blár' },
                model: 'Toyota',
                registrationNumber: 'AB123',
              },
            },
          ],
        }),
      ],
      false,
    )
    await service.sendToZendesk(application)
    const body = JSON.parse(fetch.mock.calls[0][1].body).ticket.comment
      .html_body
    expect(body).toContain(
      '<strong>Skráningarnúmer:</strong> AB123<br /><strong>Tegund:</strong> Toyota<br /><strong>Litur:</strong> Blár',
    )
  })

  it('renders localized PDF content and escaped message links in the ticket body', async () => {
    process.env.name = 'local'
    const { service, fetch } = await setup()
    const application = applicationWithFields(
      [
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.MESSAGE,
          name: { en: 'Read <this>' },
          informationText: { en: '<b>Important</b> &amp; helpful' },
          fieldSettings: {
            hasLink: true,
            buttonText: { en: 'Read more' },
            url: 'example.com?a=1&b=2',
          },
        }),
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.NATIONAL_ID,
          name: { en: 'Identity' },
          values: [{ json: { nationalId: '0101232989' } }],
        }),
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.APPLICANT,
          values: [{ json: { phoneNumber: '+3545812345' } }],
        }),
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.TEXTBOX,
          name: { en: 'Notes' },
          isRequired: true,
        }),
      ],
      false,
    )
    application.sectionInfo = new SectionInfo()
    application.formName = { is: 'Umsókn', en: 'Form & title' }
    application.slug = 'sample-form'
    application.organizationName = { is: 'Stofnun', en: 'Agency & Co' }
    await service.sendToZendesk(application, undefined, undefined, 'en')
    const body: string = JSON.parse(fetch.mock.calls[0][1].body).ticket.comment
      .html_body
    expect(body).not.toContain('Form &amp; title')
    expect(body).toContain('padding-left:16px">Not checked</p>')
    expect(body).toContain(
      '<p style="margin:0">sample-form</p><p style="margin:0">Agency &amp; Co</p>',
    )
    expect(body).toMatch(
      /Data collection.*Information from Registers Iceland.*Section.*Screen.*Read &lt;this&gt;/,
    )
    expect(body).toContain('Important &amp; helpful')
    expect(body).toContain(
      '<a href="https://example.com?a=1&amp;b=2">Read more</a>',
    )
    expect(body).toContain('010123-2989')
    expect(body).toContain('+354 5812345')
    expect(body).toMatch(/Notes \*.*padding-left:16px">No answer provided/)
    expect(body).toContain('number: application')
  })

  it('does not substitute the form name for missing header details', async () => {
    process.env.name = 'local'
    const { service, fetch } = await setup()
    await service.sendToZendesk({ formName: { is: 'Umsókn', en: 'Form' } })
    const ticket = JSON.parse(fetch.mock.calls[0][1].body).ticket
    expect(ticket.subject).toBe('Umsókn')
    expect(ticket.comment.html_body).not.toContain('Umsókn')
  })

  it('uses Rafræn skilríki for the Icelandic parties heading', async () => {
    process.env.name = 'local'
    const { service, fetch } = await setup()
    await service.sendToZendesk({
      sections: [
        Object.assign(new SectionDto(), {
          sectionType: SectionTypes.PARTIES,
          name: { is: 'Aðilar', en: 'Parties' },
          screens: [],
        }),
      ],
    })
    const body = JSON.parse(fetch.mock.calls[0][1].body).ticket.comment
      .html_body
    expect(body).toContain('Rafræn skilríki')
    expect(body).not.toContain('Aðilar')
  })

  it.each([
    [ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION, 'Í umboði fyrir'],
    [ApplicantTypesEnum.LEGAL_ENTITY, 'Í umboði fyrir'],
    [
      ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER,
      'Með prókúru fyrir',
    ],
    [ApplicantTypesEnum.WARD_OF_LEGAL_GUARDIAN, 'Með forsjá yfir'],
  ])(
    'identifies the signed-in person and represented %s independently of the screen title',
    async (applicantType, role) => {
      process.env.name = 'local'
      const { service, fetch } = await setup()
      const application = applicationWithFields(
        [
          Object.assign(new FieldDto(), {
            fieldType: FieldTypesEnum.APPLICANT,
            name: { is: 'Tengiliður' },
            values: [{ json: { name: 'Alex', isLoggedInUser: true } }],
          }),
          Object.assign(new FieldDto(), {
            fieldType: FieldTypesEnum.APPLICANT,
            values: [{ json: { name: 'Sam', applicantType } }],
          }),
        ],
        false,
      )
      const section = application.sections?.[0]
      if (!section) throw new Error('Missing parties fixture')
      section.sectionType = SectionTypes.PARTIES
      await service.sendToZendesk(application)
      const body = JSON.parse(fetch.mock.calls[0][1].body).ticket.comment
        .html_body
      expect(body).toMatch(
        /Tengiliður<\/h4>.*Rafræn skilríki einstaklings.*Alex/,
      )
      expect(body).not.toContain('Screen</h4>')
      expect(body).toContain(`>${role}</h5>`)
      expect(body.indexOf(role)).toBeLessThan(body.indexOf('Sam'))
      expect(body).not.toContain(applicantType)
    },
  )

  it('links authored checkbox captions but preserves provider captions as escaped text', async () => {
    process.env.name = 'local'
    const { service, fetch } = await setup()
    await service.sendToZendesk(
      applicationWithFields(
        [
          Object.assign(new FieldDto(), {
            id: 'consent',
            name: { is: '[Consent](https://example.is/consent)' },
            fieldType: FieldTypesEnum.CHECKBOX,
            isPartOfMultiset: false,
            values: [
              {
                json: { checkboxValue: true },
                displayMetadata: {
                  label: {
                    is: 'Accept the [<conditions> & notices](https://example.is/terms?a=1&b=2)',
                    en: '',
                  },
                  subLabel: { is: '[Details](https://example.is/details)' },
                },
              },
            ],
          }),
          Object.assign(new FieldDto(), {
            id: 'terms',
            name: {
              is: '<strong class="caption">Read</strong> [<conditions><em>the terms</em> &amp; notices](https://example.is/authored?a=1&b=2)',
            },
            fieldType: FieldTypesEnum.CHECKBOX,
            fieldSettings: {
              subLabel: {
                is: 'Read the [configured details](https://example.is/configured-details)',
              },
            },
            values: [
              {
                json: { checkboxValue: true },
                displayMetadata: { isRequired: true },
              },
            ],
          }),
        ],
        false,
      ),
    )
    const body = JSON.parse(fetch.mock.calls[0][1].body).ticket.comment
      .html_body
    expect(body).toContain('<a href="https://example.is/consent">Consent</a>')
    expect(body).toContain(
      'Accept the [&lt;conditions&gt; &amp; notices](https://example.is/terms?a=1&amp;b=2)',
    )
    expect(body).toContain('<br />[Details](https://example.is/details)')
    expect(body).toContain(
      'Read <a href="https://example.is/authored?a=1&amp;b=2">the terms &amp; notices</a>',
    )
    expect(body).toContain(
      '<br />Read the <a href="https://example.is/configured-details">configured details</a>',
    )
    expect(body).not.toContain('<a href="https://example.is/terms')
    expect(body).not.toContain('<a href="https://example.is/details')
    expect(body).not.toContain('<conditions>')
  })

  it.each([
    { locale: undefined, expected: '12345,14159', custom: '12.345,14159' },
    { locale: 'is', expected: '12345,14159', custom: '12.345,14159' },
    { locale: 'en', expected: '12345.14159', custom: '12,345.14159' },
  ] as const)(
    'formats numeric answers in the ticket body and custom field for $locale',
    async ({ locale, expected, custom }) => {
      process.env.name = 'local'
      const { service, fetch } = await setup()
      const application = applicationWithFields(
        [
          Object.assign(new FieldDto(), {
            id: 'decimal',
            name: { is: 'Tala' },
            fieldType: FieldTypesEnum.NUMBERBOX,
            fieldSettings: {
              zendeskIsCustomField: true,
              zendeskCustomFieldId: '456',
            },
            values: [{ json: { number: 12345.14159 } }],
          }),
        ],
        false,
      )

      await expect(
        service.sendToZendesk(application, undefined, undefined, locale),
      ).resolves.toBe(true)

      const ticket = JSON.parse(fetch.mock.calls[0][1].body).ticket
      expect(ticket.comment.html_body).toContain(`>${expected}<`)
      expect(ticket.custom_fields).toContainEqual({ id: 456, value: custom })
    },
  )

  it.each([
    { isMulti: true, itemCount: 1 },
    { isMulti: true, itemCount: 2 },
    { isMulti: false, itemCount: 2 },
  ])(
    'renders summary grouping for multiset=$isMulti with $itemCount rows',
    async ({ isMulti, itemCount }) => {
      process.env.name = 'local'
      const { service, fetch } = await setup()
      const field = (name: string, values: string[], repeated = false) =>
        Object.assign(new FieldDto(), {
          id: name,
          name: { is: name },
          fieldType: FieldTypesEnum.TEXTBOX,
          isPartOfMultiset: repeated,
          values: values.map((text) => ({ json: { text } })),
        })
      const firstAnswers = Array.from(
        { length: itemCount },
        (_, index) => `First answer ${index + 1}`,
      )
      const secondAnswers = Array.from(
        { length: itemCount },
        (_, index) => `Second answer ${index + 1}`,
      )
      await service.sendToZendesk(
        applicationWithFields(
          [
            field('Before', ['Before answer']),
            field('First field', firstAnswers, true),
            field('Standalone field', ['Only once']),
            field('Second field', secondAnswers, true),
            field('After', ['After answer']),
          ],
          isMulti,
        ),
      )

      const body: string = JSON.parse(fetch.mock.calls[0][1].body).ticket
        .comment.html_body
      const expected = [
        'Before',
        'Before answer',
        ...(isMulti
          ? firstAnswers.flatMap((answer, index) => [
              'First field',
              answer,
              'Second field',
              secondAnswers[index],
            ])
          : [
              'First field',
              ...firstAnswers,
              'Standalone field',
              'Only once',
              'Second field',
              ...secondAnswers,
            ]),
        ...(isMulti ? ['Standalone field', 'Only once'] : []),
        'After',
        'After answer',
      ]
      const relevant = new Set(expected)
      const content = Array.from(body.matchAll(/>([^<>]+)</g), ([, text]) =>
        text.trim(),
      ).filter((text) => relevant.has(text))
      expect(content).toEqual(expected)
      const groupNumbers = Array.from(
        body.matchAll(/<h5\b[^>]*>(\d+)\.<\/h5>/g),
        ([, number]) => number,
      )
      expect(groupNumbers).toEqual(isMulti && itemCount > 1 ? ['1', '2'] : [])
    },
  )

  it('omits hidden row answers and uploads standalone attachments only once', async () => {
    process.env.name = 'local'
    const { service, fetch, fileService } = await setup()
    fetch.mockImplementation(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes('/uploads.json')
          ? { upload: { token: 'attachment-token' } }
          : { ticket: { id: 1 } },
    }))
    const key = 'application/123_report.pdf'
    const application = applicationWithFields([
      Object.assign(new FieldDto(), {
        id: 'parent',
        name: { is: 'Parent' },
        fieldType: FieldTypesEnum.CHECKBOX,
        isPartOfMultiset: true,
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: true } },
        ],
      }),
      Object.assign(new FieldDto(), {
        id: 'child',
        name: { is: 'Child' },
        fieldType: FieldTypesEnum.TEXTBOX,
        isPartOfMultiset: true,
        fieldSettings: {
          zendeskIsCustomField: true,
          zendeskCustomFieldId: '456',
        },
        values: [
          { json: { text: 'Hidden answer' } },
          { json: { text: 'Visible <answer>' } },
        ],
      }),
      Object.assign(new FieldDto(), {
        id: 'attachment',
        name: { is: 'Attachment' },
        fieldType: FieldTypesEnum.FILE,
        isPartOfMultiset: false,
        values: [{ json: { s3Key: [key] } }],
      }),
    ])
    application.dependencies = [
      { parentProp: 'parent', childProps: ['child'], isSelected: true },
    ]

    await expect(service.sendToZendesk(application)).resolves.toBe(true)

    const request = fetch.mock.calls.find(([url]) =>
      url.includes('/tickets.json'),
    )
    if (!request) throw new Error('Missing ticket request')
    const ticket = JSON.parse(request[1].body).ticket
    expect(ticket.comment.html_body).toContain('Visible &lt;answer&gt;')
    expect(ticket.comment.html_body).not.toContain('Hidden answer')
    expect(ticket.custom_fields).toContainEqual({
      id: 456,
      value: '2. Visible <answer>',
    })
    expect(ticket.comment.html_body.match(/report\.pdf/g)).toHaveLength(1)
    expect(ticket.comment.uploads).toEqual(['attachment-token'])
    expect(fileService.getFile).toHaveBeenCalledTimes(1)
    expect(fileService.getFile).toHaveBeenCalledWith(key)
  })

  it.each(
    [undefined, 'local', 'dev'].flatMap((deployment) =>
      [false, true].flatMap((isTest) =>
        ['digitaliceland', 'heilsa', 'haskoliislands'].map(
          (storedInstance) => ({
            deployment,
            isTest,
            storedInstance,
          }),
        ),
      ),
    ),
  )(
    'uses sandbox on $deployment with isTest=$isTest and tenant $storedInstance',
    async ({ deployment, isTest, storedInstance }) => {
      if (deployment === undefined) {
        delete process.env.name
      } else {
        process.env.name = deployment
      }
      const { service, fetch } = await setup()

      await expect(
        service.sendToZendesk({ isTest }, storedInstance, '123'),
      ).resolves.toBe(true)

      expect(fetch).toHaveBeenCalledWith(
        'https://digitaliceland1715002531.zendesk.com/api/v2/tickets.json',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization:
              'Basic ' +
              Buffer.from(
                'stafraentisland@gmail.com/token:sandbox-test-key',
              ).toString('base64'),
          }),
        }),
      )
      const body = JSON.parse(fetch.mock.calls[0][1].body)
      expect(body.ticket.brand_id).toBeUndefined()
      expect(body.ticket.custom_fields).toContainEqual({
        id: 123,
        value: 'No subject',
      })
    },
  )

  it.each([
    {
      isTest: false,
      storedInstance: undefined,
      tenant: 'digitaliceland',
      key: 'production-test-key',
      user: 'stafraentisland@gmail.com',
    },
    {
      isTest: false,
      storedInstance: 'heilsa',
      tenant: 'heilsa',
      key: 'heilsa-test-key',
      user: 'admin@stafraentisland.is',
    },
    {
      isTest: false,
      storedInstance: 'haskoliislands',
      tenant: 'haskoliislands',
      key: 'university-test-key',
      user: 'stafraentisland@hi.is',
    },
    {
      isTest: true,
      storedInstance: 'heilsa',
      tenant: 'digitaliceland1715002531',
      key: 'sandbox-test-key',
      user: 'stafraentisland@gmail.com',
    },
  ])(
    'preserves production routing to $tenant for isTest=$isTest',
    async ({ isTest, storedInstance, tenant, key, user }) => {
      process.env.name = 'prod'
      const { service, fetch } = await setup()

      await service.sendToZendesk({ isTest }, storedInstance, '123')

      expect(fetch).toHaveBeenCalledWith(
        `https://${tenant}.zendesk.com/api/v2/tickets.json`,
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization:
              'Basic ' + Buffer.from(`${user}/token:${key}`).toString('base64'),
          }),
        }),
      )
      expect(JSON.parse(fetch.mock.calls[0][1].body).ticket.brand_id).toBe(
        isTest ? undefined : 123,
      )
    },
  )
})
