import {
  ApplicantTypesEnum,
  AssetTypes,
  FamilyTypes,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/shared'
import PDFDocument from 'pdfkit'
import { logger } from '@island.is/logging'
import { SectionInfo } from '../app/dataTypes/sectionInfo.model'
import { ApplicationDto } from '../app/modules/applications/models/dto/application.dto'
import { buildApplicationPdf } from './applicationPdf'
import { FieldDto } from '../app/modules/fields/models/dto/field.dto'
import { ScreenDto } from '../app/modules/screens/models/dto/screen.dto'
import { SectionDto } from '../app/modules/sections/models/dto/section.dto'

describe('buildApplicationPdf layout', () => {
  afterEach(() => jest.restoreAllMocks())

  const applicationWithFields = (fields: FieldDto[]): ApplicationDto => ({
    formName: { is: 'Fallback form name', en: '' },
    sections: [
      Object.assign(new SectionDto(), {
        sectionType: SectionTypes.INPUT,
        screens: [Object.assign(new ScreenDto(), { fields })],
      }),
    ],
  })

  it.each([true, false])(
    'marks only individually required choices when populated: %s',
    async (populated) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const options = [
        { label: { is: 'Email' }, isRequired: true },
        { label: { is: 'SMS' }, isRequired: false },
      ]
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            fieldType: FieldTypesEnum.CHECKBOX,
            name: { is: 'Tilkynningar' },
            isRequired: true,
            fieldSettings: { isCheckboxGroup: !populated },
            list: populated ? [] : options,
            values: options.map((option) => ({
              json: { checkboxValue: true },
              displayMetadata: populated ? option : undefined,
            })),
          }),
        ]),
      )
      const labels = text.mock.calls.map(([value]) => value)
      expect(labels).toEqual(
        expect.arrayContaining(['Tilkynningar', 'Email *', 'SMS']),
      )
      expect(labels).not.toContain('Tilkynningar *')
    },
  )

  it('renders each configured checkbox as a standalone checkbox including missing answers', async () => {
    const originalText = PDFDocument.prototype.text
    const bottoms = new Map<unknown, number>()
    const text = jest
      .spyOn(PDFDocument.prototype, 'text')
      .mockImplementation(function (this: PDFKit.PDFDocument, ...args) {
        const result = originalText.apply(this, args)
        bottoms.set(args[0], this.y)
        return result
      })
    const boxes = jest.spyOn(PDFDocument.prototype, 'roundedRect')
    const font = jest.spyOn(PDFDocument.prototype, 'font')
    await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          name: { is: 'Tilkynningar', en: 'Notifications' },
          informationText: {
            is: 'Veldu tilkynningar.',
            en: 'Choose notifications.',
          },
          fieldType: FieldTypesEnum.CHECKBOX,
          isRequired: true,
          fieldSettings: { isCheckboxGroup: true },
          list: [
            {
              id: 'email',
              label: { is: 'Tölvupóstur', en: 'Email' },
              subLabel: { is: 'Lýsing', en: 'Description' },
              value: 'email-tag',
            },
            { id: 'sms', label: { is: 'SMS', en: 'SMS' }, value: 'sms-tag' },
            {
              id: 'push',
              label: { is: 'Ýtitilkynning', en: 'Push' },
              value: 'push-tag',
            },
          ],
          values: [
            {
              order: 0,
              json: { checkboxValue: true, value: 'email-tag' },
            },
            {
              order: 1,
              json: { checkboxValue: false, value: 'sms-tag' },
            },
          ],
        }),
      ]),
      'en',
    )
    const content = text.mock.calls.map(([value]) => value)
    expect(content).toEqual(
      expect.arrayContaining([
        'Email\nDescription',
        'checked',
        'SMS',
        'Push',
        'Not checked',
      ]),
    )
    expect(content.filter((value) => value === 'Not checked')).toHaveLength(2)
    expect(
      content.filter((value) => value === 'Choose notifications.'),
    ).toHaveLength(1)
    expect(content.filter((value) => value === 'Notifications *')).toHaveLength(
      1,
    )
    const titleIndex = content.indexOf('Notifications *')
    expect(text.mock.calls[titleIndex][2]).toBeCloseTo(
      Number(bottoms.get('Choose notifications.')) + 8,
    )
    const titleBottom = Number(bottoms.get('Notifications *'))
    const firstOption = boxes.mock.calls.find(
      ([, y]) => Number(y) >= titleBottom,
    )
    expect(firstOption?.[1]).toBeCloseTo(titleBottom + 6)
    expect(text.mock.calls[titleIndex][1]).toBe(
      text.mock.calls[content.indexOf('Choose notifications.')][1],
    )
    expect(content.indexOf('Choose notifications.')).toBeLessThan(titleIndex)
    expect(titleIndex).toBeLessThan(content.indexOf('Email\nDescription'))
    const titleOrder = text.mock.invocationCallOrder[titleIndex]
    expect(
      font.mock.calls
        .filter((_, index) => font.mock.invocationCallOrder[index] < titleOrder)
        .pop()?.[0],
    ).toBe('Helvetica-Bold')
    expect(content).not.toContain('Email: checked\nSMS: Not checked')
    expect(content.join('\n')).not.toContain('email-tag')
  })

  it.each(['is', 'en'] as const)(
    'renders each populated checkbox and file using its metadata label in %s',
    async (locale) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const checkboxLabels = [
        { is: 'Fyrsta samþykki', en: 'First consent' },
        { is: 'Annað samþykki', en: 'Second consent' },
      ]
      const fileLabels = [
        { is: 'Skilríki', en: 'Proof of identity' },
        { is: 'Fylgiskjal', en: 'Supporting document' },
      ]
      const subLabel = { is: 'Lýsing', en: 'Description' }
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Generic checkboxes', en: 'Generic checkboxes' },
            informationText: { is: 'Veldu samþykki.', en: 'Choose consents.' },
            fieldType: FieldTypesEnum.CHECKBOX,
            values: checkboxLabels.map((label, order) => ({
              json: {
                checkboxValue: order === 0,
                value: `checkbox-id-${order}`,
              },
              displayMetadata: { label, subLabel },
            })),
          }),
          Object.assign(new FieldDto(), {
            name: { is: 'Generic files', en: 'Generic files' },
            fieldType: FieldTypesEnum.FILE,
            values: fileLabels.map((label, order) => ({
              json: {
                value: `slot-id-${order}`,
                s3Key: [`application/${order}_document-${order}.pdf`],
              },
              displayMetadata: { label },
            })),
          }),
        ]),
        locale,
      )
      const content = text.mock.calls.map(([value]) => value)
      const informationText =
        locale === 'is' ? 'Veldu samþykki.' : 'Choose consents.'
      expect(content.filter((value) => value === informationText)).toHaveLength(
        1,
      )
      expect(content).toContain('Generic checkboxes')
      const titleIndex = content.indexOf('Generic checkboxes')
      expect(content.indexOf(informationText)).toBeLessThan(titleIndex)
      expect(titleIndex).toBeLessThan(
        content.indexOf(`${checkboxLabels[0][locale]}\n${subLabel[locale]}`),
      )
      expect(content).toEqual(
        expect.arrayContaining([
          ...checkboxLabels.map(
            (label) => `${label[locale]}\n${subLabel[locale]}`,
          ),
          ...fileLabels.map((label) => label[locale]),
          locale === 'is' ? 'Hakað við' : 'checked',
          locale === 'is' ? 'Ekki hakað við' : 'Not checked',
          'document-0.pdf',
          'document-1.pdf',
        ]),
      )
      expect(content.join('\n')).not.toContain('checkbox-id-')
      expect(content.join('\n')).not.toContain('slot-id-')
      expect(content).not.toContain('Generic files')
    },
  )

  it.each([
    {
      locale: 'is',
      label: { is: '  ', en: ' English label ' },
      expected: 'English label',
    },
    {
      locale: 'en',
      label: { is: ' Icelandic label ', en: '  ' },
      expected: 'Icelandic label',
    },
  ] as const)(
    'falls back from whitespace-only metadata translations in $locale',
    async ({ locale, label, expected }) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Configured label', en: 'Configured label' },
            fieldType: FieldTypesEnum.CHECKBOX,
            values: [
              { json: { checkboxValue: true }, displayMetadata: { label } },
            ],
          }),
        ]),
        locale,
      )
      expect(text.mock.calls.map(([value]) => value)).toContain(expected)
    },
  )

  it.each([
    { locale: 'is', decimal: '3,14', precise: '1234,56789' },
    { locale: 'en', decimal: '3.14', precise: '1234.56789' },
  ] as const)(
    'formats number answers for $locale without grouping or rounding',
    async ({ locale, decimal, precise }) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      await buildApplicationPdf(
        applicationWithFields(
          [3.14, 1234.56789, 1234567].map((number) =>
            Object.assign(new FieldDto(), {
              name: { is: 'Tala', en: 'Number' },
              fieldType: FieldTypesEnum.NUMBERBOX,
              values: [{ json: { number } }],
            }),
          ),
        ),
        locale,
      )

      expect(text.mock.calls.map(([value]) => value)).toEqual(
        expect.arrayContaining([decimal, precise, '1234567']),
      )
    },
  )

  it.each([1, 2])(
    'renders %s multiset groups with numbered outer borders only for multiple groups',
    async (itemCount) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const boxes = jest.spyOn(PDFDocument.prototype, 'roundedRect')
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
      const application = applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.MESSAGE,
          isPartOfMultiset: true,
          informationText: { is: 'Original message content' },
          values: Array.from({ length: 3 }, () => ({ json: {} })),
        }),
        field('Before', ['Before answer']),
        Object.assign(field('First field', firstAnswers, true), {
          informationText: { is: 'Group information' },
        }),
        field('Standalone field', ['Only once']),
        field('Second field', secondAnswers, true),
        field('After', ['After answer']),
      ])
      const screen = application.sections?.[0]?.screens?.[0]
      if (!screen) throw new Error('Missing screen fixture')
      screen.isMulti = true

      await buildApplicationPdf(application)

      const expected = [
        'Before',
        'Before answer',
        ...firstAnswers.flatMap((answer, index) => [
          ...(itemCount > 1 ? [`${index + 1}.`] : []),
          'First field',
          answer,
          'Second field',
          secondAnswers[index],
        ]),
        'Standalone field',
        'Only once',
        'After',
        'After answer',
      ]
      const relevant = new Set(expected)
      expect(
        text.mock.calls
          .map(([value]) => value)
          .filter(
            (value) =>
              typeof value === 'string' &&
              (relevant.has(value) || /^\d+\.?\s*$/.test(value)),
          ),
      ).toEqual(expected)
      const borders = boxes.mock.calls.map((box) => box.map(Number))
      const enclosedCounts = borders.map(
        ([left, top, width, height]) =>
          borders.filter(
            ([x, y, w, h]) =>
              x > left &&
              y > top &&
              x + w < left + width &&
              y + h < top + height,
          ).length,
      )
      expect(enclosedCounts.filter(Boolean)).toEqual(
        itemCount > 1 ? Array(itemCount).fill(2) : [],
      )
      if (itemCount > 1) {
        const groups = borders.filter((_, index) => enclosedCounts[index] > 0)
        const info = text.mock.calls.filter(
          ([value]) => value === 'Group information',
        )
        const regular = borders[borders.indexOf(groups[0]) - 1]
        groups.forEach(([left, top, width], index) => {
          expect([left, width]).toEqual([regular[0], regular[2]])
          const inner = borders[borders.indexOf(groups[index]) + 1]
          expect(inner[0]).toBe(left + 8)
          expect(inner[2]).toBe(width - 16)
          expect(info[index][1]).toBe(inner[0] + 6)
          const number = text.mock.calls.find(
            ([value]) => value === `${index + 1}.`,
          )
          expect(number?.[1]).toBe(left + 8)
          expect(number?.[2]).toBe(top + 7)
        })
      }
      expect(
        text.mock.calls.filter(
          ([value]) => value === 'Original message content',
        ),
      ).toHaveLength(1)
    },
  )

  it('indents data collection, checkbox and text answers equally', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const application = applicationWithFields([
      Object.assign(new FieldDto(), {
        name: { is: 'Val' },
        fieldType: FieldTypesEnum.CHECKBOX,
        values: [],
      }),
      Object.assign(new FieldDto(), {
        name: { is: 'Nafn' },
        fieldType: FieldTypesEnum.TEXTBOX,
        values: [{ json: { text: 'Anna' } }],
      }),
    ])
    application.sectionInfo = new SectionInfo()
    application.sections?.unshift(
      Object.assign(new SectionDto(), {
        sectionType: SectionTypes.PREMISES,
        isCompleted: false,
      }),
    )
    await buildApplicationPdf(application)
    const answers = text.mock.calls.filter(
      ([value]) => value === 'Ekki hakað við' || value === 'Anna',
    )
    expect(answers).toHaveLength(3)
    for (const answer of answers) {
      const label = text.mock.calls[text.mock.calls.indexOf(answer) - 1]
      expect(answer[1]).toBe(Number(label[1]) + 12)
    }
  })

  it('indents data collection text from the agreement field border', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const boxes = jest.spyOn(PDFDocument.prototype, 'roundedRect')
    const sectionInfo = new SectionInfo()
    sectionInfo.additionalPremises = [
      {
        title: { is: 'Title', en: 'Title' },
        description: { is: 'Description', en: 'Description' },
      },
    ]
    await buildApplicationPdf({ sectionInfo }, 'en')
    const left = Number(boxes.mock.calls[boxes.mock.calls.length - 1][0])
    for (const line of ['Title', 'Description']) {
      expect(text.mock.calls.find(([value]) => value === line)?.[1]).toBe(
        left + 6,
      )
    }
  })

  it('renders clickable links in data collection descriptions', async () => {
    const sectionInfo = new SectionInfo()
    sectionInfo.additionalPremises = [
      {
        title: { is: 'Persónuvernd', en: 'Privacy' },
        description: {
          is: '',
          en: 'Read [the policy](https://example.is/privacy) before continuing.',
        },
      },
    ]
    const pdf = await buildApplicationPdf({ sectionInfo }, 'en')
    const content = pdf.toString('latin1')
    expect(content.match(/\/Subtype \/Link/g)).toHaveLength(1)
    expect(content).toContain('/URI (https://example.is/privacy)')
  })

  it('aligns the data collection heading with other screen names', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const boxes = jest.spyOn(PDFDocument.prototype, 'roundedRect')
    const application = applicationWithFields([])
    const screen = application.sections?.[0]?.screens?.[0]
    if (!screen) throw new Error('Missing screen fixture')
    screen.name = { is: 'Screen', en: 'Screen' }
    await buildApplicationPdf({
      ...application,
      sectionInfo: new SectionInfo(),
    })
    const leftOf = (line: string) =>
      text.mock.calls.find(([value]) => value === line)?.[1]
    expect(leftOf('Screen')).toEqual(expect.any(Number))
    expect(leftOf('Eftirfarandi upplýsingar verða sóttar rafrænt.')).toBe(
      leftOf('Screen'),
    )
    const headings = boxes.mock.calls.filter(
      ([, , , height]) => height === 32 || height === 30,
    )
    expect(headings).toHaveLength(4)
    for (const index of [0, 2]) {
      const [, top, , height] = headings[index]
      expect(headings[index + 1][1]).toBeCloseTo(
        Number(top) + Number(height) + 8,
      )
    }
  })

  it('omits hidden dependent multiset answers from the PDF', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const application = applicationWithFields([
      Object.assign(new FieldDto(), {
        id: 'parent',
        fieldType: FieldTypesEnum.CHECKBOX,
        isPartOfMultiset: true,
        values: [
          { json: { checkboxValue: false } },
          { json: { checkboxValue: true } },
        ],
      }),
      Object.assign(new FieldDto(), {
        id: 'child',
        name: { is: 'Answers' },
        fieldType: FieldTypesEnum.TEXTBOX,
        isPartOfMultiset: true,
        values: [
          { json: { text: 'Hidden answer' } },
          { json: { text: 'Visible answer' } },
        ],
      }),
    ])
    const screen = application.sections?.[0]?.screens?.[0]
    if (!screen) throw new Error('Missing screen fixture')
    screen.isMulti = true
    application.dependencies = [
      { parentProp: 'parent', childProps: ['child'], isSelected: true },
    ]

    await buildApplicationPdf(application)
    const content = text.mock.calls.map(([value]) => value)
    expect(content).toContain('Visible answer')
    expect(content).not.toContain('Hidden answer')
  })

  it.each([FieldTypesEnum.FAMILY, FieldTypesEnum.CHILD])(
    'separates children with a blank line and no numbering for %s fields',
    async (fieldType) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const height = jest.spyOn(PDFDocument.prototype, 'heightOfString')
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Children' },
            fieldType,
            fieldSettings: { familyType: FamilyTypes.CHILD },
            values: [
              { json: {} },
              { json: { name: 'First child', nationalId: '0101232989' } },
              { json: {} },
              { json: { name: 'Second child', nationalId: '0101212989' } },
              { json: {} },
            ],
          }),
        ]),
      )

      const content = text.mock.calls.map(([value]) => value)
      const first = content.indexOf('Nafn: ')
      expect(content.slice(first, first + 9)).toEqual([
        'Nafn: ',
        'First child',
        'Kennitala: ',
        '010123-2989',
        ' ',
        'Nafn: ',
        'Second child',
        'Kennitala: ',
        '010121-2989',
      ])
      expect(height.mock.calls.map(([value]) => value)).toContain(' ')
      const y = (offset: number) => Number(text.mock.calls[first + offset][2])
      expect(y(5) - y(2)).toBeCloseTo(2 * (y(2) - y(0)))
      expect(
        text.mock.calls.some(
          ([value]) => typeof value === 'string' && /^\d+\. /.test(value),
        ),
      ).toBe(false)
    },
  )

  it('separates calling codes from phone numbers without changing local digits', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    await buildApplicationPdf(
      applicationWithFields(
        ['+3545812345', '+442079460123', '+354 5551234', '5812345'].map(
          (phoneNumber) =>
            Object.assign(new FieldDto(), {
              fieldType: FieldTypesEnum.PHONE_NUMBER,
              values: [{ json: { phoneNumber } }],
            }),
        ),
      ),
    )
    expect(text.mock.calls.map(([value]) => value)).toEqual(
      expect.arrayContaining([
        '+354 5812345',
        '+44 2079460123',
        '+354 5551234',
        '5812345',
      ]),
    )
  })

  it('formats national IDs without changing unrelated ten-digit values', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.APPLICANT,
          values: [{ json: { nationalId: '0101232989' } }],
        }),
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.NATIONAL_ID,
          values: [{ json: { nationalId: '010121-2989' } }],
        }),
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.TEXTBOX,
          values: [{ json: { text: '1234567890' } }],
        }),
      ]),
      'en',
    )
    expect(text.mock.calls.map(([value]) => value)).toEqual(
      expect.arrayContaining(['010123-2989', '010121-2989', '1234567890']),
    )
  })

  it('shows registration statuses as text and hides participant ids', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.REGISTRATION,
          values: [
            {
              json: {
                participantId: 'participant-1',
                name: 'Anna',
                status: 'REGISTERED',
              },
            },
            {
              json: {
                participantId: 'participant-2',
                name: 'Bjarni',
                status: 'WAITING_LIST',
              },
            },
          ],
        }),
      ]),
    )

    const texts = text.mock.calls.map(([value]) => value)
    expect(texts).toEqual(expect.arrayContaining(['Skráð', 'Á biðlista']))
    expect(texts).not.toContain('participant-1')
  })

  it('keeps numbering for repeated values in other fields', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          name: { is: 'Answers' },
          fieldType: FieldTypesEnum.TEXTBOX,
          values: [
            { json: { text: 'First answer' } },
            { json: { text: 'Second answer' } },
          ],
        }),
      ]),
    )

    expect(text.mock.calls.map(([value]) => value)).toEqual(
      expect.arrayContaining(['1. ', 'First answer', '2. ', 'Second answer']),
    )
  })

  it.each(['', ' \n ', undefined])(
    'does not fall back to another language for empty field content: %j',
    async (translation) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Fallback field name' },
            fieldType: FieldTypesEnum.CHECKBOX,
            informationText: { is: 'Hidden instructions', en: translation },
            fieldSettings: {
              subLabel: { is: 'Hidden sublabel', en: translation },
            },
          }),
          Object.assign(new FieldDto(), {
            name: { is: 'Fallback message name' },
            fieldType: FieldTypesEnum.MESSAGE,
            informationText: { is: 'Hidden message', en: translation },
          }),
        ]),
        'en',
      )

      const content = text.mock.calls.map(([value]) => value)
      expect(content).toContain('Fallback form name')
      expect(content).toContain('Fallback field name')
      expect(content).toContain('Fallback message name')
      expect(content).not.toContain('Hidden instructions')
      expect(content).not.toContain('Hidden sublabel')
      expect(content).not.toContain('Hidden message')
    },
  )

  it.each([FieldTypesEnum.MESSAGE, FieldTypesEnum.TEXTBOX])(
    'decodes nested formatting and entities before measuring and rendering %s information',
    async (fieldType) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const height = jest.spyOn(PDFDocument.prototype, 'heightOfString')
      const markup =
        '<strong>First <em>nested &amp; emphasized</em></strong>\n\n<em>&lt;Second&gt; &#169;</em>'
      const expected = 'First nested & emphasized\n\n<Second> ©'
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Field' },
            fieldType,
            informationText: { is: markup },
          }),
        ]),
      )

      expect(text.mock.calls.map(([value]) => value)).toContain(expected)
      expect(height.mock.calls.map(([value]) => value)).toContain(expected)
      expect(text.mock.calls.map(([value]) => value)).not.toContain(markup)
      expect(height.mock.calls.map(([value]) => value)).not.toContain(markup)
    },
  )

  it.each([
    { fieldType: FieldTypesEnum.TEXTBOX, expectedGap: 8 },
    { fieldType: FieldTypesEnum.MESSAGE, expectedGap: 14 },
  ])(
    'uses a $expectedGap-point gap below $fieldType information text',
    async ({ fieldType, expectedGap }) => {
      const information = 'First information line\nSecond information line'
      const originalText = PDFDocument.prototype.text
      let informationBottom: number | undefined
      const text = jest
        .spyOn(PDFDocument.prototype, 'text')
        .mockImplementation(function (this: PDFKit.PDFDocument, ...args) {
          const result = originalText.apply(this, args)
          if (args[0] === information) informationBottom = this.y
          return result
        })
      const roundedRect = jest.spyOn(PDFDocument.prototype, 'roundedRect')
      const answer = Object.assign(new FieldDto(), {
        name: { is: 'Answer' },
        fieldType: FieldTypesEnum.TEXTBOX,
        values: [{ json: { text: 'Saved answer' } }],
      })
      await buildApplicationPdf(
        applicationWithFields(
          fieldType === FieldTypesEnum.MESSAGE
            ? [
                Object.assign(new FieldDto(), {
                  name: { is: 'Message' },
                  fieldType,
                  informationText: { is: information },
                }),
                answer,
              ]
            : [
                Object.assign(answer, {
                  informationText: { is: information },
                }),
              ],
        ),
      )
      if (informationBottom === undefined) {
        throw new Error('Missing information text in generated PDF')
      }
      const bottom = informationBottom
      const answerBox = roundedRect.mock.calls.find(
        ([, top]) => typeof top === 'number' && top >= bottom,
      )
      expect(answerBox?.[1]).toBeCloseTo(bottom + expectedGap)
      const info = text.mock.calls.find(([value]) => value === information)
      expect(info?.[1]).toBe(Number(answerBox?.[0]) + 6)
    },
  )

  it.each([
    { locale: 'is', url: 'https://example.org/info', label: 'Lesa meira' },
    { locale: 'en', url: 'example.org/info', label: 'Read more' },
    { locale: 'en', url: 'http://example.org/info', label: 'Read more' },
  ] as const)(
    'renders a clickable message link with the custom $locale label for $url',
    async ({ locale, url, label }) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const height = jest.spyOn(PDFDocument.prototype, 'heightOfString')
      const pdf = await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Message', en: 'Message' },
            fieldType: FieldTypesEnum.MESSAGE,
            informationText: { is: 'Message body', en: 'Message body' },
            fieldSettings: {
              hasLink: true,
              url,
              buttonText: { is: 'Lesa meira', en: 'Read more' },
            },
          }),
        ]),
        locale,
      )
      expect(text).toHaveBeenCalledWith(
        label,
        expect.any(Number),
        expect.any(Number),
        expect.objectContaining({
          link: 'https://example.org/info',
          underline: true,
        }),
      )
      expect(height).toHaveBeenCalledWith(
        label,
        expect.objectContaining({ width: expect.any(Number) }),
      )
      const content = text.mock.calls.map(([value]) => value)
      expect(content.filter((value) => value === 'Message body')).toHaveLength(
        1,
      )
      expect(content.indexOf(label)).toBeGreaterThan(
        content.indexOf('Message body'),
      )
      expect(pdf.toString('latin1')).toContain('/Subtype /Link')
      expect(pdf.toString('latin1')).toContain(
        '/URI (https://example.org/info)',
      )
    },
  )

  it.each([
    { fieldType: FieldTypesEnum.MESSAGE, hasLink: false },
    { fieldType: FieldTypesEnum.MESSAGE, hasLink: undefined },
    { fieldType: FieldTypesEnum.TEXTBOX, hasLink: true },
  ])(
    'does not render links for $fieldType with hasLink=$hasLink',
    async (settings) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const pdf = await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Field' },
            fieldType: settings.fieldType,
            fieldSettings: {
              hasLink: settings.hasLink,
              url: 'https://example.org/info',
              buttonText: { is: 'Custom label' },
            },
          }),
        ]),
      )
      expect(text.mock.calls.map(([value]) => value)).not.toContain(
        'Custom label',
      )
      expect(pdf.toString('latin1')).not.toContain('/Subtype /Link')
    },
  )

  it('renders a link-only message without a heading or body', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const pdf = await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          name: { is: '' },
          fieldType: FieldTypesEnum.MESSAGE,
          fieldSettings: {
            hasLink: true,
            url: 'https://example.org/info',
            buttonText: { is: 'Custom label' },
          },
        }),
      ]),
    )
    expect(text.mock.calls.map(([value]) => value)).toContain('Custom label')
    expect(pdf.toString('latin1')).toContain('/Subtype /Link')
  })

  it.each([
    { url: '', buttonText: { is: 'Custom label' } },
    { url: 'https://example.org/info', buttonText: { is: ' ', en: '' } },
  ])(
    'logs incomplete message-link configuration without dropping the body: %j',
    async (settings) => {
      const warn = jest.spyOn(logger, 'warn').mockReturnValue(logger)
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const pdf = await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name: { is: 'Message' },
            fieldType: FieldTypesEnum.MESSAGE,
            informationText: { is: 'Message body' },
            fieldSettings: { hasLink: true, ...settings },
          }),
        ]),
      )
      expect(warn).toHaveBeenCalledWith(
        'Omitting message link because its URL or button label is missing',
      )
      expect(text.mock.calls.map(([value]) => value)).toContain('Message body')
      expect(pdf.toString('latin1')).not.toContain('/Subtype /Link')
    },
  )

  it('links only the inline Markdown labels in information text', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const link = jest.spyOn(PDFDocument.prototype, 'link')
    const pdf = await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.TEXTBOX,
          informationText: {
            is: 'Sjá [Lesa meira á Ísland.is](https://island.is) og [meira](https://example.is?a=1&b=2).',
          },
        }),
      ]),
    )
    const content = pdf.toString('latin1')
    expect(content.match(/\/Subtype \/Link/g)).toHaveLength(2)
    expect(content).toContain('/URI (https://island.is)')
    expect(content).toContain('/URI (https://example.is?a=1&b=2)')
    expect(link.mock.calls).toEqual([
      [
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        'https://island.is',
      ],
      [
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        expect.any(Number),
        'https://example.is?a=1&b=2',
      ],
    ])
    expect(text.mock.calls.map(([value]) => value)).toEqual(
      expect.arrayContaining([
        'Sjá ',
        'Lesa meira á Ísland.is',
        ' og ',
        'meira',
        '.',
      ]),
    )
  })

  it('renders clickable checkbox group titles, option labels and sublabels', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const link = jest.spyOn(PDFDocument.prototype, 'link')
    const pdf = await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.CHECKBOX,
          name: { is: '[Preferences](https://example.is/preferences)' },
          fieldSettings: { isCheckboxGroup: true },
          list: [
            {
              id: 'terms',
              label: {
                is: '<strong class="caption">I accept</strong> [the terms &amp; notices](https://example.is/terms)',
              },
              subLabel: {
                is: '[Details](https://example.is/details)\r\n\r\n[More](https://example.is/more)',
              },
            },
          ],
          values: [{ json: { checkboxValue: true } }],
        }),
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.CHECKBOX,
          name: { is: 'Provider options' },
          values: [
            {
              json: { checkboxValue: true },
              displayMetadata: {
                label: {
                  is: '<em>[Provider](https://example.is/provider)</em>',
                },
                subLabel: {
                  is: '[Provider details](https://example.is/provider-details)',
                },
              },
            },
          ],
        }),
      ]),
    )
    const content = pdf.toString('latin1')
    expect(content.match(/\/Subtype \/Link/g)).toHaveLength(4)
    for (const [label, path] of [
      ['Preferences', 'preferences'],
      ['the terms & notices', 'terms'],
      ['Details', 'details'],
      ['More', 'more'],
    ]) {
      expect(content).toContain(`/URI (https://example.is/${path})`)
      expect(text.mock.calls.map(([value]) => value)).toContain(label)
    }
    const [, [termsX, termsY], [detailsX, detailsY], [moreX, moreY]] =
      link.mock.calls.map(([x, y]) => [Number(x), Number(y)])
    expect(termsX).toBeGreaterThan(detailsX)
    expect(moreX).toBeCloseTo(detailsX)
    expect(detailsY).toBeGreaterThan(termsY)
    expect(moreY - detailsY).toBeCloseTo(2 * (detailsY - termsY))
    expect(text.mock.calls.map(([value]) => value)).toContain(
      '<em>[Provider](https://example.is/provider)</em>\n[Provider details](https://example.is/provider-details)',
    )
  })

  it('omits the configured sublabel when a populated checkbox has only a provider label', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const pdf = await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.CHECKBOX,
          name: { is: 'Provider options' },
          fieldSettings: {
            subLabel: {
              is: '[Configured details](https://example.is/details)',
            },
          },
          values: [
            {
              json: { checkboxValue: true },
              displayMetadata: { label: { is: 'Provider choice' } },
            },
          ],
        }),
      ]),
    )

    const captions = text.mock.calls.map(([value]) => String(value)).join('\n')
    expect(captions).toContain('Provider choice')
    expect(captions).not.toContain('Configured details')
    expect(pdf.toString('latin1')).not.toContain('/Subtype /Link')
  })

  it('links the configured sublabel when populated checkbox metadata has no display text', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const pdf = await buildApplicationPdf(
      applicationWithFields([
        Object.assign(new FieldDto(), {
          fieldType: FieldTypesEnum.CHECKBOX,
          name: { is: 'Configured choice' },
          fieldSettings: {
            subLabel: {
              is: 'Read the [configured details](https://example.is/details)',
            },
          },
          values: [
            {
              json: { checkboxValue: true },
              displayMetadata: {
                label: { is: ' ' },
                subLabel: { is: ' ' },
                isRequired: true,
              },
            },
          ],
        }),
      ]),
    )

    expect(text.mock.calls.map(([value]) => value)).toEqual(
      expect.arrayContaining(['Read the ', 'configured details']),
    )
    expect(pdf.toString('latin1')).toContain(
      '/URI (https://example.is/details)',
    )
  })

  it('prints vehicle registration, model and color in display order', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const font = jest.spyOn(PDFDocument.prototype, 'font')
    await buildApplicationPdf(
      applicationWithFields([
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
      ]),
    )
    const first = text.mock.calls.findIndex(
      ([value]) => value === 'Skráningarnúmer: ',
    )
    const rows = text.mock.calls
      .slice(first, first + 6)
      .map(([value], index) => {
        const order = text.mock.invocationCallOrder[first + index]
        const face = font.mock.calls
          .filter((_, i) => font.mock.invocationCallOrder[i] < order)
          .pop()?.[0]
        return [value, face]
      })
    expect(rows).toEqual([
      ['Skráningarnúmer: ', 'Helvetica-Bold'],
      ['AB123', 'Helvetica'],
      ['Tegund: ', 'Helvetica-Bold'],
      ['Toyota', 'Helvetica'],
      ['Litur: ', 'Helvetica-Bold'],
      ['Blár', 'Helvetica'],
    ])
  })

  it('labels the signed-in person and represented company in the parties section', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const application = applicationWithFields([
      Object.assign(new FieldDto(), {
        fieldType: FieldTypesEnum.APPLICANT,
        name: { is: 'Tengiliður', en: 'Contact person' },
        values: [{ json: { name: 'Alex', isLoggedInUser: true } }],
      }),
      Object.assign(new FieldDto(), {
        fieldType: FieldTypesEnum.APPLICANT,
        fieldSettings: { applicantType: ApplicantTypesEnum.LEGAL_ENTITY },
        values: [
          {
            json: {
              name: 'Company',
              applicantType:
                ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER,
            },
          },
        ],
      }),
    ])
    const section = application.sections?.[0]
    if (!section) throw new Error('Missing test section')
    section.sectionType = SectionTypes.PARTIES
    await buildApplicationPdf(application, 'en')
    const content = text.mock.calls.map(([value]) => value)
    expect(content).toContain('Contact person')
    expect(content).toContain('Signed-in person')
    expect(content).toContain('Holds procuration for')
    expect(content).not.toContain('Acting on behalf of')
  })

  it('includes information and checkbox sublabels, renders message bodies once, and omits tooltips', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    await buildApplicationPdf({
      sections: [
        Object.assign(new SectionDto(), {
          name: { is: 'Section' },
          sectionType: SectionTypes.INPUT,
          screens: [
            Object.assign(new ScreenDto(), {
              name: { is: 'Screen' },
              fields: [
                Object.assign(new FieldDto(), {
                  name: { is: 'Input' },
                  fieldType: FieldTypesEnum.CHECKBOX,
                  informationText: { is: 'Instructions' },
                  tooltip: { is: 'Tooltip help' },
                  fieldSettings: {
                    isLarge: true,
                    subLabel: { is: 'Sublabel' },
                  },
                  values: [{ json: { checkboxValue: true } }],
                }),
                Object.assign(new FieldDto(), {
                  name: { is: 'Message' },
                  fieldType: FieldTypesEnum.MESSAGE,
                  informationText: { is: 'Message body' },
                }),
                Object.assign(new FieldDto(), {
                  name: { is: 'Applicant' },
                  fieldType: FieldTypesEnum.APPLICANT,
                  informationText: { is: 'Excluded applicant instructions' },
                }),
              ],
            }),
          ],
        }),
      ],
    })

    const content = text.mock.calls.map(([value]) => value)
    expect(content).toContain('Instructions')
    expect(content).toContain('Input\nSublabel')
    expect(content.filter((value) => value === 'Message body')).toHaveLength(1)
    expect(content).not.toContain('Tooltip help')
    expect(content).not.toContain('Excluded applicant instructions')
  })

  it.each(['is', 'en'] as const)(
    'places the checkbox sublabel beneath its name with matching font and measured spacing in %s',
    async (locale) => {
      const text = jest.spyOn(PDFDocument.prototype, 'text')
      const height = jest.spyOn(PDFDocument.prototype, 'heightOfString')
      const font = jest.spyOn(PDFDocument.prototype, 'font')
      const fontSize = jest.spyOn(PDFDocument.prototype, 'fontSize')
      const name = { is: 'Checkbox', en: 'English checkbox' }
      const subLabel = {
        is: 'First line\nSecond line',
        en: 'English first line\nEnglish second line',
      }
      await buildApplicationPdf(
        applicationWithFields([
          Object.assign(new FieldDto(), {
            name,
            fieldType: FieldTypesEnum.CHECKBOX,
            isRequired: true,
            fieldSettings: { isLarge: true, subLabel },
            values: [{ json: { checkboxValue: true } }],
          }),
        ]),
        locale,
      )

      const label = `${name[locale]} *\n${subLabel[locale]}`
      const labelIndex = text.mock.calls.findIndex(([value]) => value === label)
      const heightIndex = height.mock.calls.findIndex(
        ([value]) => value === label,
      )
      expect(labelIndex).toBeGreaterThanOrEqual(0)
      expect(heightIndex).toBeGreaterThanOrEqual(0)
      for (const order of [
        text.mock.invocationCallOrder[labelIndex],
        height.mock.invocationCallOrder[heightIndex],
      ]) {
        expect(
          font.mock.calls
            .filter((_, index) => font.mock.invocationCallOrder[index] < order)
            .pop(),
        ).toEqual(['Helvetica-Bold'])
        expect(
          fontSize.mock.calls
            .filter(
              (_, index) => fontSize.mock.invocationCallOrder[index] < order,
            )
            .pop(),
        ).toEqual([10])
      }
      const labelCall = text.mock.calls[labelIndex]
      const valueCall = text.mock.calls[labelIndex + 1]
      expect(valueCall[1]).toBe(Number(labelCall[1]) + 12)
      expect(Number(valueCall[2])).toBeCloseTo(
        Number(labelCall[2]) +
          Number(height.mock.results[heightIndex].value) +
          6,
      )
      expect(text.mock.calls.map(([value]) => value)).not.toContain(
        subLabel[locale],
      )
    },
  )

  it.each([
    {
      locale: 'is' as const,
      label: 'Númer',
      pageLabel: 'Bls.',
      receivedLabel: 'Móttekin',
    },
    {
      locale: 'en' as const,
      label: 'number',
      pageLabel: 'Page',
      receivedLabel: 'Received',
    },
  ])(
    'keeps page numbers on every page and the application number only on the last page in $locale',
    async ({ locale, label, pageLabel, receivedLabel }) => {
      const originalText = PDFDocument.prototype.text
      const titlePositions: number[] = []
      const applicationNumberPages: PDFKit.PDFDocument['page'][] = []
      const pageNumberPages: PDFKit.PDFDocument['page'][] = []
      const text = jest
        .spyOn(PDFDocument.prototype, 'text')
        .mockImplementation(function (this: PDFKit.PDFDocument, ...args) {
          if (args[0] === (locale === 'en' ? 'Application' : 'Umsókn')) {
            titlePositions.push(this.y)
          }
          if (typeof args[0] === 'string' && args[0].startsWith(`${label}:`)) {
            applicationNumberPages.push(this.page)
          }
          if (
            typeof args[0] === 'string' &&
            new RegExp(`^${pageLabel.replace('.', '\\.')} \\d+$`).test(args[0])
          ) {
            pageNumberPages.push(this.page)
          }
          return originalText.apply(this, args)
        })
      const image = jest.spyOn(PDFDocument.prototype, 'image')
      const rect = jest.spyOn(PDFDocument.prototype, 'rect')
      const roundedRect = jest.spyOn(PDFDocument.prototype, 'roundedRect')
      const logo = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64',
      )
      const application: ApplicationDto = {
        id: '12345678-1234-1234-1234-123456789012',
        formName: { is: 'Umsókn', en: 'Application' },
        organizationName: { is: 'Stofnun', en: 'Organization' },
        submittedAt: new Date('2026-11-13T10:00:00Z'),
        sections: Array.from({ length: 20 }, (_, index) => ({
          id: `section-${index}`,
          name: { is: `Kafli ${index}`, en: `Section ${index}` },
          sectionType: SectionTypes.PARTIES,
          displayOrder: index,
          isHidden: false,
          isCompleted: true,
        })),
      }

      const pdf = await buildApplicationPdf(application, locale, logo)
      const pageNumbers = text.mock.calls.filter(
        ([value]) =>
          typeof value === 'string' &&
          new RegExp(`^${pageLabel.replace('.', '\\.')} \\d+$`).test(value),
      )
      const applicationNumbers = text.mock.calls.filter(
        ([value]) => typeof value === 'string' && value.startsWith(`${label}:`),
      )
      const receivedDates = text.mock.calls.filter(
        ([value]) =>
          typeof value === 'string' && value.startsWith(`${receivedLabel}:`),
      )
      const organizationNames = text.mock.calls.filter(
        ([value]) => value === (locale === 'en' ? 'Organization' : 'Stofnun'),
      )
      const footerReceivedDates = receivedDates.filter(
        (call) => typeof call[2] === 'number' && call[2] > 700,
      )
      const receivedText = `${receivedLabel}: ${new Date(
        '2026-11-13T10:00:00Z',
      ).toLocaleString(locale === 'en' ? 'en-GB' : 'is-IS')}`

      expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
      expect(pageNumbers.length).toBeGreaterThan(1)
      expect(pageNumbers).toHaveLength(
        (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length,
      )
      expect(rect).not.toHaveBeenCalledWith(
        0,
        0,
        expect.any(Number),
        expect.any(Number),
      )
      expect(image).toHaveBeenCalledTimes(1)
      expect(image.mock.invocationCallOrder[0]).toBeLessThan(
        text.mock.invocationCallOrder[text.mock.calls.indexOf(pageNumbers[0])],
      )
      expect(titlePositions).toEqual([128])
      for (const call of image.mock.calls) {
        expect(call[0]).toBe(logo)
        expect(call[1]).toBeCloseTo(595.28 - 56 - 120)
        expect(call[2]).toBe(56)
        expect(call[3]).toEqual({
          fit: [120, 60],
          align: 'right',
        })
      }
      for (const call of roundedRect.mock.calls) {
        expect(call[1]).toBeGreaterThanOrEqual(128)
      }
      expect(applicationNumbers).toHaveLength(1)
      expect(applicationNumberPages).toEqual([
        pageNumberPages[pageNumberPages.length - 1],
      ])
      expect(organizationNames).toHaveLength(1)
      const title = text.mock.calls.find(
        ([value]) => value === application.formName?.[locale],
      )
      expect(title?.[1]).toBe(60)
      expect(organizationNames[0][1]).toBe(title?.[1])
      expect(organizationNames[0][2]).toBeGreaterThan(titlePositions[0] + 20)
      expect(organizationNames[0][3]).toEqual({
        width: 479,
        align: 'left',
      })
      expect(receivedDates).toHaveLength(1)
      expect(receivedDates[0][0]).toBe(receivedText)
      expect(receivedDates[0][1]).toBe(organizationNames[0][1])
      expect(receivedDates[0][2]).toBeGreaterThan(
        Number(organizationNames[0][2]),
      )
      expect(receivedDates[0][3]).toEqual(organizationNames[0][3])
      expect(footerReceivedDates).toHaveLength(0)
      expect(
        text.mock.calls.filter(
          (call) => typeof call[2] === 'number' && call[2] > 700,
        ),
      ).toHaveLength(pageNumbers.length + 1)
      expect(applicationNumbers[0][0]).toBe(`${label}: ${application.id}`)
      expect(applicationNumbers[0][2]).toBeGreaterThan(700)
      expect(applicationNumbers[0][2]).toBe(
        Number(pageNumbers[pageNumbers.length - 1][2]),
      )
    },
  )

  it('omits the received date when the application has not been submitted', async () => {
    const text = jest.spyOn(PDFDocument.prototype, 'text')
    const image = jest.spyOn(PDFDocument.prototype, 'image')

    const pdf = await buildApplicationPdf({ id: 'application-id' })

    expect(
      text.mock.calls.some(
        ([value]) => typeof value === 'string' && value.startsWith('Móttekin:'),
      ),
    ).toBe(false)
    expect(image).not.toHaveBeenCalled()
    expect(pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).toHaveLength(
      1,
    )
    expect(
      text.mock.calls.filter(([value]) => value === 'Númer: application-id'),
    ).toHaveLength(1)
  })
})
