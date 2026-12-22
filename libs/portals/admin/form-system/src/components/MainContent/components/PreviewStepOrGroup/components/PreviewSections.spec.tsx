import { FormSystemField, FormSystemSection } from '@island.is/api/schema'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import { expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import { ReactNode } from 'react'
import { PreviewSummary } from './PreviewSections'

jest.mock(
  '../../../../../../../../form-system/ui-components/src/components/PremiseDescription/PremiseDescription.css',
  () => ({}),
)
jest.mock(
  '../../../../../../../../form-system/ui-components/src/lib/renderInformationText.css',
  () => ({}),
)
jest.mock('@island.is/form-system/ui', () => ({
  ...jest.requireActual<typeof import('@island.is/form-system/enums')>(
    '@island.is/form-system/enums',
  ),
  ...jest.requireActual<
    typeof import('../../../../../../../../form-system/ui-components/src/lib/hasFieldValueError')
  >(
    '../../../../../../../../form-system/ui-components/src/lib/hasFieldValueError',
  ),
  ...jest.requireActual<
    typeof import('../../../../../../../../form-system/ui-components/src/components/Summary/SummaryLayout')
  >(
    '../../../../../../../../form-system/ui-components/src/components/Summary/SummaryLayout',
  ),
  m: {},
}))
jest.mock(
  '../../../../../../../../form-system/ui-components/src/components/DisplayComponents/DefaultDisplay/DefaultDisplay',
  () => ({
    DefaultDisplay: ({
      item,
      valueIndex,
      requiredMissing,
    }: {
      item: FormSystemField
      valueIndex: number
      requiredMissing?: boolean
    }) => (
      <output data-label={item.name?.is}>
        {`${item.id}:${valueIndex}`}
        {requiredMissing && <span>Vantar gildi</span>}
      </output>
    ),
  }),
)
jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message?.defaultMessage,
  }),
}))
jest.mock('@island.is/shared/components', () => ({ Markdown: () => null }))
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode
    onClick?: () => void
  }) => <button onClick={onClick}>{children}</button>,
}))

const field = (
  id: string,
  isPartOfMultiset: boolean,
  count = 1,
): FormSystemField => ({
  id,
  screenId: 'screen',
  name: { is: id },
  isRequired: false,
  fieldType: FieldTypesEnum.TEXTBOX,
  isPartOfMultiset,
  values: Array.from({ length: count }, () => ({ json: { text: 'value' } })),
})

it.each([false, true])(
  'renders each populated summary value once, retaining item labels (multiset: %s)',
  (isMulti) => {
    const populated: FormSystemField = {
      ...field('populated', isMulti, 2),
      values: [
        { json: { text: 'First' }, displayMetadata: {} },
        {
          json: { text: 'Second' },
          displayMetadata: { label: { is: 'Second item label' } },
        },
      ],
    }
    render(
      <PreviewSummary
        sections={[
          {
            id: 'section',
            sectionType: SectionTypes.INPUT,
            screens: [{ id: 'screen', isMulti, fields: [populated] }],
          },
        ]}
        onNavigate={jest.fn()}
      />,
    )
    expect(screen.getAllByText('populated:0')).toHaveLength(1)
    expect(screen.getAllByText('populated:1')).toHaveLength(1)
    expect(screen.getByText('populated:0').getAttribute('data-label')).toBe(
      'populated',
    )
    expect(screen.getByText('populated:1').getAttribute('data-label')).toBe(
      'Second item label',
    )
  },
)

it('omits hidden dependent multiset rows and their required errors from the preview summary', () => {
  const sections: FormSystemSection[] = [
    {
      id: 'section',
      sectionType: SectionTypes.INPUT,
      screens: [
        {
          id: 'screen',
          sectionId: 'section',
          isMulti: true,
          fields: [
            {
              ...field('parent', true, 2),
              fieldType: FieldTypesEnum.DROPDOWN_LIST,
              list: [{ id: 'yes', label: { is: 'Yes' } }],
              values: [{ json: { label: { is: 'Yes' } } }, { json: {} }],
            },
            {
              ...field('child', true, 2),
              isRequired: true,
              values: [{ json: { text: 'Present' } }, { json: {} }],
            },
          ],
        },
      ],
    },
  ]
  render(
    <PreviewSummary
      sections={sections}
      dependencies={[
        { parentProp: 'yes', childProps: ['child'], isSelected: true },
      ]}
      onNavigate={jest.fn()}
    />,
  )
  expect(screen.getByText('child:0')).toBeTruthy()
  expect(screen.queryByText('child:1')).toBeNull()
  expect(screen.queryByText('Vantar gildi')).toBeNull()
})

it('validates populated summary values by their own index', () => {
  const populated: FormSystemField = {
    ...field('populated', false, 2),
    isRequired: true,
    values: [
      { json: { text: '' }, displayMetadata: {} },
      { json: { text: 'Valid later answer' }, displayMetadata: {} },
    ],
  }
  const hasValidationError = jest.fn(
    (_field: FormSystemField, valueIndex: number) => valueIndex === 0,
  )
  render(
    <PreviewSummary
      sections={[
        {
          id: 'section',
          sectionType: SectionTypes.INPUT,
          screens: [
            { id: 'screen', sectionId: 'section', fields: [populated] },
          ],
        },
      ]}
      hasValidationError={hasValidationError}
      onNavigate={jest.fn()}
    />,
  )
  expect(screen.getByText(/populated:0/).textContent).toContain('Vantar gildi')
  expect(screen.getByText('populated:1').textContent).not.toContain(
    'Vantar gildi',
  )
  expect(hasValidationError).toHaveBeenCalledWith(populated, 1)
})

it.each([
  { applicantType: ApplicantTypesEnum.INDIVIDUAL, isPhoneRequired: true },
  { applicantType: ApplicantTypesEnum.INDIVIDUAL, isPhoneRequired: false },
  { applicantType: ApplicantTypesEnum.LEGAL_ENTITY, isPhoneRequired: true },
])(
  'renders only applicant property labels for $applicantType with phone required=$isPhoneRequired',
  ({ applicantType, isPhoneRequired }) => {
    const applicant: FormSystemField = {
      ...field('applicant', false),
      fieldType: FieldTypesEnum.APPLICANT,
      fieldSettings: {
        applicantType,
        isPhoneRequired,
        isAddressRequired: true,
      },
      values: [
        {
          json: {
            name: 'Existing Name',
            email: 'existing@example.com',
            phoneNumber: '+3546111111',
          },
        },
      ],
    }
    const sections = [
      {
        id: 'section',
        sectionType: SectionTypes.PARTIES,
        screens: [{ id: 'screen', fields: [applicant] }],
      },
    ] as unknown as FormSystemSection[]
    render(<PreviewSummary sections={sections} onNavigate={jest.fn()} />)

    expect(screen.getByText('Kennitala')).toBeTruthy()
    expect(screen.getByText('Nafn')).toBeTruthy()
    expect(screen.getByText('Heimilisfang')).toBeTruthy()
    expect(screen.getByText('Póstnúmer')).toBeTruthy()
    expect(screen.queryByText('Existing Name')).toBeNull()
    expect(screen.queryByText('existing@example.com')).toBeNull()
    expect(screen.queryByText('+354 611 1111')).toBeNull()
    expect(screen.queryByText('Netfang') !== null).toBe(
      applicantType === ApplicantTypesEnum.INDIVIDUAL,
    )
    expect(screen.queryByText('Símanúmer') !== null).toBe(
      applicantType === ApplicantTypesEnum.INDIVIDUAL && isPhoneRequired,
    )
    expect(screen.queryByText('Rafræn skilríki einstaklings') !== null).toBe(
      applicantType === ApplicantTypesEnum.INDIVIDUAL,
    )
    expect(screen.queryByText('Í umboði fyrir') !== null).toBe(
      applicantType === ApplicantTypesEnum.LEGAL_ENTITY,
    )
  },
)

it.each([true, false])(
  'matches preview screen ordering with multiset=%s',
  (isMulti) => {
    const fields = [
      field('leading', false, 4),
      field('first', true, 2),
      field('interleaved', false),
      field('second', true, 2),
      field('trailing', false),
    ]
    const sections = [
      {
        id: 'section',
        sectionType: SectionTypes.INPUT,
        screens: [{ id: 'screen', isMulti, fields }],
      },
    ] as unknown as FormSystemSection[]
    render(<PreviewSummary sections={sections} onNavigate={jest.fn()} />)

    expect(
      screen.getAllByRole('status').map((output) => output.textContent),
    ).toEqual(
      isMulti
        ? [
            'leading:0',
            'first:0',
            'second:0',
            'first:1',
            'second:1',
            'interleaved:0',
            'trailing:0',
          ]
        : ['leading:0', 'first:0', 'interleaved:0', 'second:0', 'trailing:0'],
    )
  },
)

it('marks invalid standalone and repeated values without marking valid or hidden fields', () => {
  const sections = [
    {
      id: 'section',
      sectionType: SectionTypes.INPUT,
      screens: [
        {
          id: 'screen',
          isMulti: true,
          fields: [
            field('leading', false),
            field('repeated', true, 2),
            field('trailing', false),
            { ...field('hidden', false), isHidden: true },
          ],
        },
      ],
    },
  ] as unknown as FormSystemSection[]
  render(
    <PreviewSummary
      sections={sections}
      onNavigate={jest.fn()}
      hasValidationError={(item, index) =>
        item.id !== 'repeated' || index === 1
      }
    />,
  )
  const outputs = screen.getAllByRole('status')
  expect(outputs.map((output) => output.textContent)).toEqual([
    'leading:0Vantar gildi',
    'repeated:0',
    'repeated:1Vantar gildi',
    'trailing:0Vantar gildi',
  ])
})

it('uses application missing-value validation for required fields even without captured errors', () => {
  const sections = [
    {
      id: 'section',
      sectionType: SectionTypes.INPUT,
      screens: [
        {
          id: 'screen',
          fields: [
            { ...field('required', false), isRequired: true, values: [] },
            {
              ...field('email', false),
              isRequired: true,
              fieldType: FieldTypesEnum.EMAIL,
              values: [{ json: { email: 'invalid' } }],
            },
            { ...field('optional', false), values: [] },
            { ...field('valid', false), isRequired: true },
          ],
        },
      ],
    },
  ] as unknown as FormSystemSection[]
  render(<PreviewSummary sections={sections} onNavigate={jest.fn()} />)
  expect(
    screen.getAllByRole('status').map((output) => output.textContent),
  ).toEqual(['required:0Vantar gildi', 'email:0Vantar gildi', 'valid:0'])
  expect(screen.getByText('Ekkert svar skráð')).toBeTruthy()
})

it('groups screens under section headings with edit buttons and the external data agreement like the application summary', () => {
  const onNavigate = jest.fn()
  render(
    <PreviewSummary
      form={{
        id: 'form',
        sectionInfo: {
          additionalPremises: [
            { title: { is: 'Extra source' }, description: { is: '' } },
          ],
        },
      }}
      externalDataAgreement
      sections={[
        { id: 'premises', sectionType: SectionTypes.PREMISES },
        {
          id: 'section',
          sectionType: SectionTypes.INPUT,
          name: { is: 'Section name' },
          screens: [
            {
              id: 'screen',
              name: { is: 'Screen name' },
              fields: [field('answer', false)],
            },
          ],
        },
      ]}
      onNavigate={onNavigate}
    />,
  )
  expect(screen.getByText('Extra source')).toBeTruthy()
  expect(screen.getByText('Hakað við')).toBeTruthy()
  expect(screen.getByText('Section name')).toBeTruthy()
  expect(screen.getByText('Screen name')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Breyta' }))
  expect(onNavigate).toHaveBeenCalledWith('section', 'screen')
})
