import type { FormSystemForm, FormSystemScreen } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/shared'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { getValidationExamples, ValidationExamples } from './ValidationExamples'

jest.mock('@island.is/form-system/ui', () => ({
  getPreviewPopulationOptions: jest.requireActual(
    '../../../../../../form-system/ui-components/src/lib/previewMockData',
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

const target: FormSystemScreen = {
  id: 'current',
  identifier: 'current-screen',
  sectionId: 'input',
  displayOrder: 1,
  name: { is: 'Núverandi skjár', en: 'Current screen' },
  shouldValidate: true,
  inputFieldIds: [
    'previous-number',
    'earlier-date',
    'current-email',
    'later-field',
    'deleted',
    'earlier-message',
  ],
}
const form: FormSystemForm = {
  slug: 'example-form',
  organizationNationalId: '0000000000',
  sections: [
    { id: 'input', displayOrder: 1 },
    { id: 'earlier-section', displayOrder: 0 },
  ],
  screens: [
    { id: 'later', sectionId: 'input', displayOrder: 2 },
    target,
    {
      id: 'previous',
      identifier: 'previous-screen',
      sectionId: 'input',
      displayOrder: 0,
    },
    {
      id: 'earlier',
      identifier: 'earlier-screen',
      sectionId: 'earlier-section',
      displayOrder: 99,
    },
  ],
  fields: [
    {
      id: 'earlier-date',
      screenId: 'earlier',
      identifier: 'date',
      fieldType: FieldTypesEnum.DATE_PICKER,
      values: [{ json: { date: '2000-01-01' } }],
    },
    {
      id: 'current-email',
      screenId: 'current',
      identifier: 'email',
      name: { is: 'Netfang', en: 'Email' },
      fieldType: FieldTypesEnum.EMAIL,
      values: [{ json: { email: 'saved@example.com' } }],
    },
    {
      id: 'current-message',
      screenId: 'current',
      identifier: 'message',
      fieldType: FieldTypesEnum.MESSAGE,
    },
    {
      id: 'previous-number',
      screenId: 'previous',
      identifier: 'amount',
      fieldType: FieldTypesEnum.NUMBERBOX,
      fieldSettings: { isDecimal: true },
      values: [{ json: { number: 999999 } }],
    },
    {
      id: 'unconnected',
      screenId: 'previous',
      identifier: 'unconnected',
      fieldType: FieldTypesEnum.TEXTBOX,
    },
    {
      id: 'later-field',
      screenId: 'later',
      identifier: 'later',
      fieldType: FieldTypesEnum.TEXTBOX,
    },
    {
      id: 'earlier-message',
      screenId: 'earlier',
      identifier: 'earlier-message',
      fieldType: FieldTypesEnum.MESSAGE,
    },
  ],
}

it('uses the external VALIDATE wrapper with current answers then eligible earlier connections and no saved values', () => {
  const original = JSON.stringify({ target, form })
  const { request } = getValidationExamples(target, form)
  expect(request.notification).toMatchObject({
    command: 'VALIDATE',
    slug: 'example-form',
    organizationNationalId: '0000000000',
    isTest: true,
  })
  expect(request.notification).not.toHaveProperty('screenDto')
  expect(request.notification).not.toHaveProperty('fieldIdentifier')
  expect(request.notification.fields.map((field) => field.identifier)).toEqual([
    'email',
    'date',
    'amount',
  ])
  expect(request.notification.fields[0]).toMatchObject({
    screenIdentifier: 'current-screen',
    screenTitle: target.name,
    fieldTitle: { is: 'Netfang', en: 'Email' },
    fieldType: FieldTypesEnum.EMAIL,
    values: [{ order: 0, json: { email: 'demo@example.com' } }],
  })
  expect(request.notification.fields[1].values).toEqual([
    { order: 0, json: { date: '2026-01-15' } },
  ])
  expect(request.notification.fields[2]).toMatchObject({
    screenIdentifier: 'previous-screen',
    fieldSettings: { isDecimal: true },
    values: [{ order: 0, json: { number: 125 } }],
  })
  expect(JSON.stringify(request)).not.toContain('saved@example.com')
  expect(JSON.stringify(request)).not.toContain('2000-01-01')
  expect(JSON.stringify(request)).not.toContain('999999')
  expect(JSON.stringify({ target, form })).toBe(original)
})

it('includes current answers without connections and an empty fields list when there are no answer fields', () => {
  const screenWithoutConnections = { ...target, inputFieldIds: [] }
  expect(
    getValidationExamples(
      screenWithoutConnections,
      form,
    ).request.notification.fields.map((field) => field.identifier),
  ).toEqual(['email'])
  expect(
    getValidationExamples(screenWithoutConnections, { ...form, fields: [] })
      .request.notification.fields,
  ).toEqual([])
})

it('shows read-only request and success/error responses in order, updates identifiers, and unmounts when collapsed', () => {
  const { container, rerender } = render(
    <ValidationExamples screen={target} form={form} />,
  )
  expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false')
  expect(container.querySelector('code')).toBeNull()
  fireEvent.click(screen.getByRole('button'))
  const examples = [...container.querySelectorAll('code')].map((code) =>
    JSON.parse(code.textContent ?? ''),
  )
  expect(examples).toHaveLength(3)
  expect(examples[0].notification.command).toBe('VALIDATE')
  expect(examples[1]).toEqual({ screenError: { hasError: false } })
  expect(examples[2]).toEqual({
    screenError: {
      hasError: true,
      title: { is: expect.any(String), en: expect.any(String) },
      message: { is: expect.any(String), en: expect.any(String) },
    },
  })
  expect(screen.getAllByRole('button')).toHaveLength(1)
  expect(screen.queryByRole('textbox')).toBeNull()
  rerender(
    <ValidationExamples
      screen={{ ...target, identifier: 'changed-screen', inputFieldIds: [] }}
      form={{ ...form, slug: 'changed-form' }}
    />,
  )
  expect(screen.getByText(/"slug": "changed-form"/)).toBeTruthy()
  expect(screen.getByText(/"screenIdentifier": "changed-screen"/)).toBeTruthy()
  expect(screen.queryByText(/"previous-screen"/)).toBeNull()
  fireEvent.click(screen.getByRole('button'))
  expect(container.querySelector('code')).toBeNull()
})
