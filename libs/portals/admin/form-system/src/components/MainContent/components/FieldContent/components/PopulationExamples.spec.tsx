import type { FormSystemField, FormSystemForm } from '@island.is/api/schema'
import { AssetTypes, FieldTypesEnum } from '@island.is/form-system/shared'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { getPopulationExamples, PopulationExamples } from './PopulationExamples'

jest.mock('@island.is/form-system/ui', () => ({
  getPreviewPopulationOptions: jest.requireActual(
    '../../../../../../../../form-system/ui-components/src/lib/previewMockData',
  ).getPreviewPopulationOptions,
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
  identifier: 'contact-email',
  screenId: 'target',
  fieldType: FieldTypesEnum.EMAIL,
  fieldSettings: {
    shouldPopulate: false,
    inputFieldIds: ['earlier', 'same', 'later', 'deleted'],
  },
}
const form: FormSystemForm = {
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
      identifier: 'previous-answer',
      fieldType: FieldTypesEnum.NUMBERBOX,
      fieldSettings: { isDecimal: true },
      values: [{ json: { number: 999999 } }],
    },
    { id: 'same', screenId: 'target', fieldType: FieldTypesEnum.TEXTBOX },
    { id: 'later', screenId: 'later', fieldType: FieldTypesEnum.TEXTBOX },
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
      for (const item of response.population.items) {
        expect(item.value.label).toEqual({
          is: expect.any(String),
          en: expect.any(String),
        })
        expect(JSON.stringify(item.displayMetadata)).not.toContain('"label"')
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
      expect(response.population.items[0].value).not.toHaveProperty('s3Key')
    }
    if (fieldType === FieldTypesEnum.DROPDOWN_LIST) {
      for (const item of response.population.items) {
        expect(item).not.toHaveProperty('displayMetadata')
        expect(item.value.label).toEqual({
          is: expect.any(String),
          en: expect.any(String),
        })
      }
      if (fieldType === FieldTypesEnum.RADIO_BUTTONS) {
        for (const item of response.population.items) {
          expect(item.displayMetadata?.label).toBeUndefined()
          expect(item.value.label).toEqual({
            is: expect.any(String),
            en: expect.any(String),
          })
        }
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
])(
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

it('omits connected fields when no inputs are selected', () => {
  expect(
    getPopulationExamples({ ...field, fieldSettings: {} }, form).request
      .notification,
  ).not.toHaveProperty('fields')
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
  FieldTypesEnum.CHECKBOX,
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
