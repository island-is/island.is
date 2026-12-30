import { expect, it, jest } from '@jest/globals'
import type { FormSystemField, FormSystemForm } from '@island.is/api/schema'
import {
  AssetTypes,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/shared'
import { getPreviewPopulationOptions } from '@island.is/form-system/ui'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { getPopulationExamples, PopulationExamples } from './PopulationExamples'
import {
  getExampleConnectedFields,
  getExampleScreenFields,
} from '../../requestExamples'

jest.mock('@island.is/form-system/ui', () => ({
  getPreviewPopulationOptions: jest.requireActual<
    typeof import('../../../../../../../../form-system/ui-components/src/lib/previewMockData')
  >('../../../../../../../../form-system/ui-components/src/lib/previewMockData')
    .getPreviewPopulationOptions,
}))
jest.mock('@island.is/island-ui/core', () => {
  const Container = ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Accordion: Container,
    Box: Container,
    Stack: Container,
    Text: Container,
    GridRow: Container,
    GridColumn: Container,
    Blockquote: Container,
    AccordionItem: ({
      label,
      expanded,
      onToggle,
      children,
    }: {
      label: string
      expanded: boolean
      onToggle: (expanded: boolean) => void
      children: ReactNode
    }) => (
      <div>
        <button aria-expanded={expanded} onClick={() => onToggle(!expanded)}>
          {label}
        </button>
        {children}
      </div>
    ),
  }
})

const field: FormSystemField = {
  id: 'target-field',
  isPartOfMultiset: false,
  isRequired: false,
  name: { is: '', en: '' },
  identifier: 'contact-email',
  screenId: 'target',
  fieldType: FieldTypesEnum.EMAIL,
  fieldSettings: {
    shouldPopulate: false,
    inputFieldIds: ['earlier', 'same', 'later', 'deleted'],
  },
}
const form: FormSystemForm = {
  id: 'form',
  name: { is: '', en: '' },
  created: '2026-01-01T00:00:00Z',
  modified: '2026-01-01T00:00:00Z',
  status: 'DRAFT',
  allowProceedOnValidationFail: false,
  draftDaysToLive: 30,
  submissionDaysToLive: 30,
  enableApplicationPdfDownload: false,
  hasSummaryScreen: true,
  isInaccessible: false,
  isTranslated: false,
  validateEligibility: false,
  slug: 'example-form',
  organizationNationalId: '0000000000',
  sections: [{ id: 'section', displayOrder: 0 }],
  screens: [
    { id: 'later', sectionId: 'section', displayOrder: 2 },
    { id: 'target', sectionId: 'section', displayOrder: 1 },
    {
      id: 'earlier',
      sectionId: 'section',
      identifier: 'previous-screen',
      name: { is: 'Fyrri skjár' },
      displayOrder: 0,
    },
  ],
  fields: [
    {
      id: 'earlier',
      screenId: 'earlier',
      isPartOfMultiset: false,
      isRequired: false,
      name: { is: '', en: '' },
      identifier: 'previous-answer',
      fieldType: FieldTypesEnum.NUMBERBOX,
      fieldSettings: { isDecimal: true },
      values: [{ json: { number: 999999 } }],
    },
    {
      id: 'same',
      screenId: 'target',
      fieldType: FieldTypesEnum.TEXTBOX,
      isPartOfMultiset: false,
      isRequired: false,
      name: { is: '', en: '' },
    },
    {
      id: 'later',
      screenId: 'later',
      fieldType: FieldTypesEnum.TEXTBOX,
      isPartOfMultiset: false,
      isRequired: false,
      name: { is: '', en: '' },
    },
  ],
}

it('uses the external wrappers and only connected earlier fields with fictional answers', () => {
  const original = JSON.stringify({ field, form })
  const { request, response } = getPopulationExamples(field, form)
  expect(request.notification).toMatchObject({
    command: 'POPULATE',
    slug: form.slug,
    fieldIdentifier: field.identifier,
    isTest: true,
    fields: [
      {
        identifier: 'previous-answer',
        screenIdentifier: 'previous-screen',
        fieldType: FieldTypesEnum.NUMBERBOX,
        fieldSettings: { isDecimal: true },
        values: [{ order: 0, json: { number: 125 } }],
      },
    ],
  })
  expect(request.notification.fields).toHaveLength(1)
  expect(JSON.stringify(request)).not.toContain('999999')
  expect(response.population.items[0].value).toEqual({
    email: 'demo@example.com',
  })
  expect(response.population.items[0].displayMetadata).toMatchObject({
    label: { is: 'Sýniheiti', en: 'Example label' },
    tooltip: expect.objectContaining({
      is: expect.any(String),
      en: expect.any(String),
    }),
  })
  expect(JSON.stringify({ field, form })).toBe(original)
})

it.each([
  [FieldTypesEnum.EMAIL, 'email'],
  [FieldTypesEnum.PHONE_NUMBER, 'phoneNumber'],
  [FieldTypesEnum.NUMBERBOX, 'number'],
  [FieldTypesEnum.ISK_NUMBERBOX, 'iskNumber'],
  [FieldTypesEnum.TEXTBOX, 'text'],
  [FieldTypesEnum.MESSAGE, 'text'],
  [FieldTypesEnum.NATIONAL_ID, 'nationalId'],
  [FieldTypesEnum.CHECKBOX, 'checkboxValue'],
  [FieldTypesEnum.FILE, 'value'],
  [FieldTypesEnum.DROPDOWN_LIST, 'value'],
  [FieldTypesEnum.RADIO_BUTTONS, 'value'],
])(
  'adapts %s response examples even with POPULATE disabled',
  (fieldType, key) => {
    const { response } = getPopulationExamples({ ...field, fieldType }, form)
    expect(response.population.items.length).toBeGreaterThan(0)
    expect(response.population.items[0].value).toHaveProperty(key)
    expect(JSON.stringify(response).includes('"subLabel"')).toBe(
      fieldType === FieldTypesEnum.CHECKBOX,
    )
    if (fieldType === FieldTypesEnum.CHECKBOX) {
      expect(response.population.items[0].displayMetadata?.isRequired).toBe(
        true,
      )
      expect(response.population.items[1].displayMetadata?.isRequired).toBe(
        false,
      )
      for (const item of response.population.items) {
        expect(item.value).not.toHaveProperty('label')
        expect(item.displayMetadata?.label).toEqual({
          is: expect.any(String),
          en: expect.any(String),
        })
      }
      expect(response.population.items[0].displayMetadata?.tooltip).toEqual({
        is: 'Nánari upplýsingar um valkostinn.',
        en: 'More information about this item.',
      })
      expect(response.population.items[0].displayMetadata?.subLabel).toEqual({
        is: 'Sýniundirtexti',
        en: 'Example sublabel',
      })
    }
    if (fieldType === FieldTypesEnum.FILE) {
      for (const item of response.population.items) {
        expect(item.value).not.toHaveProperty('s3Key')
        expect(item.value).not.toHaveProperty('label')
        expect(item.displayMetadata?.label).toEqual({
          is: expect.any(String),
          en: expect.any(String),
        })
      }
    }
    if (fieldType === FieldTypesEnum.DROPDOWN_LIST) {
      for (const item of response.population.items) {
        expect(item).not.toHaveProperty('displayMetadata')
        expect(item.value.label).toEqual({
          is: expect.any(String),
          en: expect.any(String),
        })
      }
    }
    if (fieldType === FieldTypesEnum.RADIO_BUTTONS) {
      for (const item of response.population.items) {
        expect(item.displayMetadata?.label).toBeUndefined()
        expect(item.value.label).toEqual({
          is: expect.any(String),
          en: expect.any(String),
        })
        expect(response.population.items[0].displayMetadata?.tooltip).toEqual({
          is: 'Nánari upplýsingar um valkostinn.',
          en: 'More information about this item.',
        })
      }
    }
    if (
      fieldType === FieldTypesEnum.RADIO_BUTTONS ||
      fieldType === FieldTypesEnum.DROPDOWN_LIST
    ) {
      expect(response.population.items).toHaveLength(3)
      expect(
        response.population.items.filter((item) => item.isSelected),
      ).toHaveLength(1)
    }
  },
)

it('omits labels but preserves tooltips in the NATIONAL_ID detailed response', () => {
  const nationalIdField = { ...field, fieldType: FieldTypesEnum.NATIONAL_ID }
  const { container } = render(
    <PopulationExamples field={nationalIdField} form={form} />,
  )
  fireEvent.click(screen.getByRole('button'))
  const examples = [...container.querySelectorAll('code')].map((code) =>
    JSON.parse(code.textContent ?? ''),
  )
  expect(examples).toHaveLength(3)
  const detailedResponse = examples[2]
  expect(detailedResponse.population.items.length).toBeGreaterThan(0)
  for (const item of detailedResponse.population.items) {
    expect(item.displayMetadata).not.toHaveProperty('label')
    expect(item.value).toHaveProperty('nationalId')
  }
  expect(detailedResponse.population.items[0].displayMetadata.tooltip).toEqual({
    is: 'Nánari upplýsingar um valkostinn.',
    en: 'More information about this item.',
  })
  expect(
    screen.getByText(
      /displayMetadata bætir við hjálpartexta \(tooltip\) á íslensku og ensku/,
    ),
  ).toBeTruthy()
})

it('shows FILE upload-slot labels only in the detailed response metadata', () => {
  const fileField = { ...field, fieldType: FieldTypesEnum.FILE }
  const options = getPreviewPopulationOptions({
    ...fileField,
    fieldSettings: { shouldPopulate: true },
  })
  expect(options).toHaveLength(2)
  for (const option of options ?? []) {
    expect(option.json).not.toHaveProperty('label')
    expect(option.displayMetadata?.label).toEqual({
      is: expect.any(String),
      en: expect.any(String),
    })
  }
  const { container } = render(
    <PopulationExamples field={fileField} form={form} />,
  )
  fireEvent.click(screen.getByRole('button'))
  expect(screen.queryByText('Response body: Einfalt svar')).toBeNull()
  expect(screen.queryByText('Response body: Ítarlegra svar')).toBeNull()
  expect(screen.getByText('Response body')).toBeTruthy()
  const examples = [...container.querySelectorAll('code')].map((code) =>
    JSON.parse(code.textContent ?? ''),
  )
  expect(examples).toHaveLength(2)
  expect(examples[0]).toEqual(getPopulationExamples(fileField, form).request)
  expect(examples[1]).toEqual(getPopulationExamples(fileField, form).response)
})

it.each([
  [AssetTypes.VEHICLE, 'registrationNumber'],
  [AssetTypes.REAL_ESTATE, 'propertyNumber'],
])('uses the %s asset contract', (assetType, key) => {
  const { response } = getPopulationExamples(
    {
      ...field,
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: { assetType, shouldPopulate: false },
    },
    form,
  )
  expect(response.population.items[0].value).toHaveProperty(key)
})

it.each([
  [
    AssetTypes.REAL_ESTATE,
    false,
    { propertyNumber: expect.any(String), address: expect.any(String) },
  ],
  [
    AssetTypes.REAL_ESTATE,
    true,
    { propertyNumber: expect.any(String), address: expect.any(String) },
  ],
  [
    AssetTypes.VEHICLE,
    false,
    { registrationNumber: expect.any(String), model: expect.any(String) },
  ],
  [
    AssetTypes.VEHICLE,
    true,
    { registrationNumber: expect.any(String), model: expect.any(String) },
  ],
] as const)(
  'omits %s metadata in examples and preview options with dropdown=%s',
  (assetType, isDropdown, expectedValue) => {
    const assetField = {
      ...field,
      fieldType: FieldTypesEnum.ASSETS,
      fieldSettings: {
        assetType,
        isDropdown,
        shouldPopulate: true,
      },
    }
    const { response } = getPopulationExamples(assetField, form)
    expect(response.population.items).toHaveLength(2)
    for (const item of response.population.items) {
      expect(item).not.toHaveProperty('displayMetadata')
      expect(item.value).toMatchObject(expectedValue)
    }
    const options = getPreviewPopulationOptions(assetField)
    expect(options).toHaveLength(2)
    for (const option of options ?? []) {
      expect(option).not.toHaveProperty('displayMetadata')
    }
    const { container } = render(
      <PopulationExamples field={assetField} form={form} />,
    )
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByText('Request body:')).toBeTruthy()
    expect(screen.queryByText('Response body: Einfalt svar')).toBeNull()
    expect(screen.queryByText('Response body: Ítarlegra svar')).toBeNull()
    expect(screen.getByText('Response body')).toBeTruthy()
    const examples = [...container.querySelectorAll('code')].map((code) =>
      JSON.parse(code.textContent ?? ''),
    )
    expect(examples).toHaveLength(2)
    expect(examples[0].notification.command).toBe('POPULATE')
    expect(examples[1]).toEqual(response)
  },
)

it.each([
  [FieldTypesEnum.TEXTBOX, true],
  [FieldTypesEnum.NUMBERBOX, true],
  [FieldTypesEnum.CHECKBOX, true],
  [FieldTypesEnum.NATIONAL_ID, true],
  [FieldTypesEnum.EMAIL, true],
  [FieldTypesEnum.RADIO_BUTTONS, true],
  [FieldTypesEnum.PHONE_NUMBER, false],
  [FieldTypesEnum.DROPDOWN_LIST, false],
  [FieldTypesEnum.FILE, false],
  [FieldTypesEnum.MESSAGE, false],
  [FieldTypesEnum.ISK_NUMBERBOX, false],
  [FieldTypesEnum.ASSETS, false],
] as const)(
  'only includes example tooltips when %s offers Hjálpartexti or Upplýsingabóla: %s',
  (fieldType, supported) => {
    const { response } = getPopulationExamples(
      {
        ...field,
        fieldType,
        fieldSettings: { assetType: AssetTypes.REAL_ESTATE },
      },
      form,
    )
    expect(JSON.stringify(response).includes('"tooltip"')).toBe(supported)
  },
)

it.each([FieldTypesEnum.CHECKBOX, FieldTypesEnum.FILE])(
  'includes only the %s label in request-value displayMetadata',
  (fieldType) => {
    const [example] = getExampleScreenFields(
      { id: 'target' },
      {
        ...form,
        fields: [
          {
            ...field,
            fieldType,
            fieldSettings: { shouldPopulate: true },
          },
        ],
      },
    )
    expect(example.values[0]).toMatchObject({
      displayMetadata: {
        label: { is: expect.any(String), en: expect.any(String) },
      },
    })
    expect(Object.keys(example.values[0].displayMetadata ?? {})).toEqual([
      'label',
    ])
    expect(example.values[0]).not.toHaveProperty('metadata')
    expect(example.values[0].json).not.toHaveProperty('label')
  },
)

it('omits connected fields when no inputs are selected', () => {
  expect(
    getPopulationExamples({ ...field, fieldSettings: {} }, form).request
      .notification,
  ).not.toHaveProperty('fields')
})

it('omits saved PARTIES connections from the shared request examples', () => {
  const partyField = {
    ...field,
    id: 'party-field',
    screenId: 'party-screen',
    fieldType: FieldTypesEnum.APPLICANT,
  }
  const connectedForm = {
    ...form,
    sections: [
      { id: 'parties', sectionType: SectionTypes.PARTIES, displayOrder: -1 },
      ...(form.sections ?? []),
    ],
    screens: [
      { id: 'party-screen', sectionId: 'parties', displayOrder: 0 },
      ...(form.screens ?? []),
    ],
    fields: [partyField, ...(form.fields ?? [])],
  }
  const ids = ['party-field', 'earlier']
  expect(
    getExampleConnectedFields('target', ids, connectedForm).map(
      (input) => input.identifier,
    ),
  ).toEqual(['previous-answer'])
  expect(
    getPopulationExamples(
      {
        ...field,
        fieldSettings: { ...field.fieldSettings, inputFieldIds: ids },
      },
      connectedForm,
    ).request.notification.fields,
  ).toHaveLength(1)
})

it('starts collapsed, shows read-only examples on demand, and updates with configuration', () => {
  const { rerender } = render(<PopulationExamples field={field} form={form} />)
  expect(
    screen
      .getByRole('button', { name: 'Dæmi um beiðni og svar' })
      .getAttribute('aria-expanded'),
  ).toBe('false')
  expect(screen.queryByText('Request body:')).toBeNull()
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByText('Request body:')).toBeTruthy()
  expect(screen.getByText('Response body: Einfalt svar')).toBeTruthy()
  expect(screen.getByText('Response body: Ítarlegra svar')).toBeTruthy()
  expect(screen.getAllByRole('button')).toHaveLength(1)
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.getByText(/"contact-email"/)).toBeTruthy()
  rerender(
    <PopulationExamples
      field={{
        ...field,
        identifier: 'choice',
        fieldType: FieldTypesEnum.RADIO_BUTTONS,
      }}
      form={form}
    />,
  )
  expect(screen.getByText(/"fieldIdentifier": "choice"/)).toBeTruthy()
  expect(screen.getByText(/Atriði í svarinu verða valkostir/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button'))
  expect(screen.queryByText('Request body:')).toBeNull()
})

it.each([
  FieldTypesEnum.EMAIL,
  FieldTypesEnum.DROPDOWN_LIST,
  FieldTypesEnum.RADIO_BUTTONS,
])(
  'shows request, simple response, and detailed response in order for %s',
  (fieldType) => {
    const { container } = render(
      <PopulationExamples field={{ ...field, fieldType }} form={form} />,
    )
    fireEvent.click(screen.getByRole('button'))
    const examples = [...container.querySelectorAll('code')].map(
      (code) => code.textContent ?? '',
    )
    expect(examples).toHaveLength(3)
    expect(examples[0]).toContain('"notification"')
    expect(examples[0]).toContain('"command": "POPULATE"')
    expect(examples[1]).toContain('"population"')
    expect(examples[1]).not.toContain('"displayMetadata"')
    expect(examples[1]).not.toContain('"isSelected"')
    expect(examples[2]).toContain('"population"')
    if (fieldType === FieldTypesEnum.DROPDOWN_LIST) {
      expect(examples[2]).not.toContain('"displayMetadata"')
      expect(examples[2]).toContain('"isSelected": true')
    } else {
      expect(examples[2]).toContain('"displayMetadata"')
      expect(examples[2]).toContain('"tooltip"')
    }
  },
)

it('shows only the request and detailed response for CHECKBOX', () => {
  const checkboxField = { ...field, fieldType: FieldTypesEnum.CHECKBOX }
  const { container } = render(
    <PopulationExamples field={checkboxField} form={form} />,
  )
  fireEvent.click(screen.getByRole('button'))

  expect(screen.queryByText('Response body: Einfalt svar')).toBeNull()
  expect(screen.queryByText('Response body: Ítarlegra svar')).toBeNull()
  expect(screen.getByText('Response body')).toBeTruthy()
  const examples = [...container.querySelectorAll('code')].map((code) =>
    JSON.parse(code.textContent ?? ''),
  )
  const { request, response } = getPopulationExamples(checkboxField, form)
  expect(examples).toEqual([request, response])
})
