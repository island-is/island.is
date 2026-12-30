import { FormSystemField } from '@island.is/api/schema'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import { ApplicationState } from '@island.is/form-system/ui'
import { beforeEach, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import { ComponentProps, ReactNode } from 'react'
import { Summary } from './Summary'
import { hasError } from '../../../../utils/validation'

jest.mock('@apollo/client', () => ({ useMutation: () => [] }))
jest.mock(
  '../../../../../../../../libs/portals/form-system/ui-components/src/lib/renderInformationText.css',
  () => ({}),
)
jest.mock('@island.is/form-system/graphql', () => ({
  UPDATE_APPLICATION_SETTINGS: {},
}))
jest.mock('@island.is/form-system/ui', () => ({
  ...jest.requireActual<
    typeof import('../../../../../../../../libs/portals/form-system/ui-components/src/lib/hasFieldValueError')
  >(
    '../../../../../../../../libs/portals/form-system/ui-components/src/lib/hasFieldValueError',
  ),
  ...jest.requireActual<typeof import('@island.is/form-system/enums')>(
    '@island.is/form-system/enums',
  ),
  ...jest.requireActual<
    typeof import('../../../../../../../../libs/portals/form-system/ui-components/src/components/Summary/SummaryLayout')
  >(
    '../../../../../../../../libs/portals/form-system/ui-components/src/components/Summary/SummaryLayout',
  ),
  m: {
    reviewApplication2: 'Review',
    edit: 'Edit',
    registrationReservationExpiredSummary: 'Reservation expired',
  },
}))
jest.mock(
  '../../../../../../../../libs/portals/form-system/ui-components/src/components/DisplayComponents/ApplicantDisplay/ApplicantDisplay',
  () => ({
    ApplicantDisplay: ({ item }: { item: FormSystemField }) => (
      <span>{item.id}</span>
    ),
  }),
)
jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: string | { defaultMessage: string }) =>
      typeof message === 'string' ? message : message.defaultMessage,
  }),
}))
jest.mock(
  '../../../../../../../../libs/portals/form-system/ui-components/src/components/PremiseDescription/PremiseDescription.css',
  () => ({ description: 'premise-description' }),
)
jest.mock(
  '../../../../../../../../libs/shared/components/src/Markdown/Markdown.css',
  () => ({ container: 'markdown' }),
)
jest.mock('@island.is/shared/components', () =>
  jest.requireActual(
    '../../../../../../../../libs/shared/components/src/Markdown/Markdown',
  ),
)
jest.mock('react-intl', () => ({
  defineMessages: <T,>(messages: T) => messages,
  useIntl: () => ({ formatMessage: (message: string) => message }),
}))
jest.mock('@island.is/island-ui/core', () => ({
  Stack: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  AlertMessage: ({ message }: { message: string }) => <p>{message}</p>,
  LinkV2: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  Box: ({ children, border }: { children: ReactNode; border?: string }) => (
    <div data-border={border}>{children}</div>
  ),
  Text: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  Button: ({
    children,
    onClick,
  }: {
    children: ReactNode
    onClick: () => void
  }) => <button onClick={onClick}>{children}</button>,
}))
const mockDispatch = jest.fn()
jest.mock('../../../../context/ApplicationProvider', () => ({
  useApplicationContext: () => ({ dispatch: mockDispatch }),
}))
jest.mock('../../../../utils/validation', () => ({
  hasError: jest.fn(() => false),
}))
const mockPayment = jest.fn((): string[] => [])
jest.mock('../../../../utils/payment', () => ({
  getVisiblePaymentFields: () => mockPayment(),
}))
jest.mock('../Payment/Payment', () => ({
  Payment: () => <div>Payment step</div>,
}))
jest.mock(
  '../../../../../../../../libs/portals/form-system/ui-components/src/components/Summary/SummaryDisplay',
  () => {
    const actual = jest.requireActual<
      typeof import('../../../../../../../../libs/portals/form-system/ui-components/src/components/Summary/SummaryDisplay')
    >(
      '../../../../../../../../libs/portals/form-system/ui-components/src/components/Summary/SummaryDisplay',
    )
    return {
      ...actual,
      AnswerBox: ({ children }: { children: ReactNode }) => (
        <div>{children}</div>
      ),
      SummaryDisplay: (
        props: ComponentProps<
          typeof import('../../../../../../../../libs/portals/form-system/ui-components/src/components/Summary/SummaryDisplay').SummaryDisplay
        >,
      ) => {
        const { field, valueIndex = 0, requiredMissing } = props
        if (props.isParties) return <actual.SummaryDisplay {...props} />
        return (
          <output
            data-missing={requiredMissing}
          >{`${field.id}:${valueIndex}`}</output>
        )
      },
    }
  },
)

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(hasError).mockReturnValue(false)
})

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

it('renders premise links and formatting alongside the current agreement', () => {
  const state: ApplicationState = {
    application: {
      id: 'application',
      hasPayment: false,
      sectionInfo: {
        additionalInfo: [],
        additionalPremises: [
          {
            title: { is: 'Privacy' },
            description: {
              is: 'Read the **terms** and [policy](https://example.is/privacy).',
            },
          },
          {
            title: { is: 'Registry' },
            description: { is: 'Plain description' },
          },
        ],
        confirmationHeader: { is: '' },
        confirmationText: { is: '' },
        title: { is: 'Gagnaöflun' },
      },
    },
    sections: [{ id: 'premises', sectionType: SectionTypes.PREMISES }],
    screens: [],
    currentSection: { index: 0, data: { id: 'premises' } },
  }
  const { rerender } = render(<Summary state={state} externalDataAgreement />)
  const policy = screen.getByRole('link', { name: 'policy' })
  expect(policy.getAttribute('href')).toBe('https://example.is/privacy')
  expect(policy.closest('.premise-description')).not.toBeNull()
  expect(screen.getByText('terms').tagName).toBe('STRONG')
  expect(screen.getByText('Plain description')).toBeTruthy()
  expect(screen.getByText('Hakað við')).toBeTruthy()
  rerender(<Summary state={state} externalDataAgreement={false} />)
  expect(screen.getByText('Ekki hakað við')).toBeTruthy()
})

it('labels parties by signed-in status and configured applicant type', () => {
  const state: ApplicationState = {
    application: { id: 'application', hasPayment: false },
    sections: [
      {
        id: 'section',
        sectionType: SectionTypes.PARTIES,
        screens: [
          {
            id: 'screen',
            sectionId: 'section',
            name: { is: 'Parties' },
            fields: [
              {
                ...field('person', false),
                name: { is: 'Tengiliður' },
                fieldType: FieldTypesEnum.APPLICANT,
                values: [{ json: { isLoggedInUser: true } }],
              },
              {
                ...field('company', false),
                fieldType: FieldTypesEnum.APPLICANT,
                fieldSettings: {
                  applicantType:
                    ApplicantTypesEnum.LEGAL_ENTITY_OF_PROCURATION_HOLDER,
                },
              },
            ],
          },
        ],
      },
    ],
    screens: [],
    currentSection: { index: 0, data: { id: 'section' } },
  }
  render(<Summary state={state} />)
  expect(screen.getByText('Tengiliður')).toBeTruthy()
  expect(screen.queryByText('Parties')).toBeNull()
  expect(
    screen
      .getByText('person')
      .closest('[data-border]')
      ?.contains(screen.getByText('Rafræn skilríki einstaklings')),
  ).toBe(true)
  expect(
    screen
      .getByText('company')
      .closest('[data-border]')
      ?.contains(screen.getByText('Með prókúru fyrir')),
  ).toBe(true)
})

it('omits hidden dependent rows from summaries and required-field validation', () => {
  jest
    .mocked(hasError)
    .mockImplementation((item, index = 0) => item.id === 'child' && index === 1)
  const parent: FormSystemField = {
    ...field('parent', true, 2),
    fieldType: FieldTypesEnum.CHECKBOX,
    values: [
      { json: { checkboxValue: true } },
      { json: { checkboxValue: false } },
    ],
  }
  const state: ApplicationState = {
    application: {
      id: 'application',
      hasPayment: false,
      dependencies: [
        { parentProp: 'parent', childProps: ['child'], isSelected: true },
      ],
    },
    sections: [
      {
        id: 'section',
        sectionType: SectionTypes.INPUT,
        screens: [
          {
            id: 'screen',
            sectionId: 'section',
            isMulti: true,
            fields: [parent, { ...field('child', true), isRequired: true }],
          },
        ],
      },
    ],
    screens: [],
    currentSection: { index: 0, data: { id: 'section' } },
  }
  const { rerender } = render(<Summary state={state} />)
  expect(screen.getByText('child:0')).toBeTruthy()
  expect(screen.queryByText('child:1')).toBeNull()
  expect(mockDispatch).toHaveBeenLastCalledWith({
    type: 'SET_VALIDITY',
    payload: { isValid: true },
  })

  const sections = state.sections.map((section) => ({
    ...section,
    screens: section.screens?.map((screen) =>
      screen
        ? {
            ...screen,
            fields: screen?.fields?.map((item) =>
              item?.id === parent.id
                ? {
                    ...parent,
                    values: [
                      { json: { checkboxValue: true } },
                      { json: { checkboxValue: true } },
                    ],
                  }
                : item,
            ),
          }
        : screen,
    ),
  }))
  rerender(<Summary state={{ ...state, sections }} />)
  expect(screen.getByText('child:1')).toBeTruthy()
  expect(mockDispatch).toHaveBeenLastCalledWith({
    type: 'SET_VALIDITY',
    payload: { isValid: false },
  })
})

it('blocks submitting while a registration reservation has expired', () => {
  const registration = (status: string): FormSystemField => ({
    ...field('registration', false),
    fieldType: FieldTypesEnum.REGISTRATION,
    values: [{ json: { participantId: 'participant', status } }],
  })
  const state = (status: string): ApplicationState => ({
    application: { id: 'application', hasPayment: false },
    sections: [
      {
        id: 'section',
        sectionType: SectionTypes.INPUT,
        screens: [
          {
            id: 'screen',
            sectionId: 'section',
            fields: [registration(status)],
          },
        ],
      },
    ],
    screens: [],
    currentSection: { index: 0, data: { id: 'section' } },
  })

  const { rerender } = render(<Summary state={state('CANCELLED')} />)
  expect(screen.getByText('Reservation expired')).toBeTruthy()
  expect(mockDispatch).toHaveBeenLastCalledWith({
    type: 'SET_VALIDITY',
    payload: { isValid: false },
  })

  rerender(<Summary state={state('RESERVED')} />)
  expect(screen.queryByText('Reservation expired')).toBeNull()
  expect(mockDispatch).toHaveBeenLastCalledWith({
    type: 'SET_VALIDITY',
    payload: { isValid: true },
  })
})

it.each([
  {
    isHidden: true,
    fieldType: FieldTypesEnum.TEXTBOX,
    isPartOfMultiset: true,
    expectedRows: 1,
  },
  {
    isHidden: false,
    fieldType: FieldTypesEnum.MESSAGE,
    isPartOfMultiset: true,
    expectedRows: 3,
  },
  {
    isHidden: true,
    fieldType: FieldTypesEnum.MESSAGE,
    isPartOfMultiset: true,
    expectedRows: 1,
  },
  {
    isHidden: false,
    fieldType: FieldTypesEnum.MESSAGE,
    isPartOfMultiset: false,
    expectedRows: 1,
  },
])(
  'aligns rendered and validated rows for $fieldType, hidden=$isHidden, repeated=$isPartOfMultiset',
  ({ expectedRows, ...rowCountField }) => {
    jest.mocked(hasError).mockImplementation((_, index = 0) => index > 0)
    const state: ApplicationState = {
      application: { id: 'application', hasPayment: false },
      sections: [
        {
          id: 'section',
          sectionType: SectionTypes.INPUT,
          screens: [
            {
              id: 'screen',
              sectionId: 'section',
              isMulti: true,
              multiMax: 3,
              fields: [
                { ...field('required', true), isRequired: true },
                { ...field('message', true, 3), ...rowCountField },
              ],
            },
          ],
        },
      ],
      screens: [],
      currentSection: { index: 0, data: { id: 'section' } },
    }

    render(<Summary state={state} />)

    expect(
      screen.getAllByRole('status').map((output) => output.textContent),
    ).toEqual([
      ...Array.from(
        { length: expectedRows },
        (_, index) => `required:${index}`,
      ),
      ...(rowCountField.isHidden ? [] : ['message:0']),
    ])

    expect(mockDispatch).toHaveBeenLastCalledWith({
      type: 'SET_VALIDITY',
      payload: { isValid: expectedRows === 1 },
    })
  },
)

it('keeps edits, missing answers and payment without repeating the application header', () => {
  mockPayment.mockReturnValueOnce(['payment'])
  jest.mocked(hasError).mockReturnValue(true)
  const state: ApplicationState = {
    application: {
      id: 'application',
      hasPayment: true,
      formName: { is: 'Form name' },
      organizationName: { is: 'Organization name' },
      submittedAt: '2026-01-01T12:00:00Z',
    },
    sections: [
      { id: 'hidden', isHidden: true },
      {
        id: 'section',
        sectionType: SectionTypes.INPUT,
        name: { is: 'Section' },
        screens: [
          { id: 'hidden-screen', sectionId: 'section', isHidden: true },
          {
            id: 'screen',
            sectionId: 'section',
            name: { is: 'Screen' },
            fields: [{ ...field('answer', false), isRequired: true }],
          },
        ],
      },
    ],
    screens: [],
    currentSection: { index: 0, data: { id: 'section' } },
  }
  render(<Summary state={state} />)
  expect(
    screen.queryByText(/Form name|Organization name|Móttekin|2026/),
  ).toBeNull()
  expect(screen.getByText('Section')).toBeTruthy()
  expect(screen.getByText('Screen')).toBeTruthy()
  expect(screen.getByText('answer:0').getAttribute('data-missing')).toBe('true')
  expect(screen.getByText('Payment step')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Breyta' }))
  expect(mockDispatch).toHaveBeenCalledWith({
    type: 'INDEX_SCREEN',
    payload: expect.objectContaining({ sectionIndex: 1, screenIndex: 1 }),
  })
})

it.each([true, false])(
  'matches screen ordering with multiset=%s',
  (isMulti) => {
    const fields = [
      field('leading', false, 4),
      field('first', true, 2),
      field('interleaved', false),
      field('second', true, 2),
      field('trailing', false),
    ]
    const state = {
      application: { hasPayment: false },
      sections: [
        {
          id: 'section',
          sectionType: SectionTypes.INPUT,
          screens: [{ id: 'screen', isMulti, fields }],
        },
      ],
    } as unknown as ApplicationState
    render(<Summary state={state} />)

    if (isMulti) {
      for (const index of [0, 1]) {
        const group = screen.getByText(`${index + 1}.`).closest('[data-border]')
        expect(group?.contains(screen.getByText(`first:${index}`))).toBe(true)
        expect(group?.contains(screen.getByText(`second:${index}`))).toBe(true)
        expect(group?.contains(screen.getByText('leading:0'))).toBe(false)
      }
    } else {
      expect(screen.queryByText('1.')).toBeNull()
    }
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
