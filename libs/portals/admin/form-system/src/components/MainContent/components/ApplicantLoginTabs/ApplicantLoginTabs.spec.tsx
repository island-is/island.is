import { FormSystemField } from '@island.is/api/schema'
import {
  ApplicantTypesEnum,
  FieldTypesEnum,
  SectionTypes,
} from '@island.is/form-system/enums'
import { FocusableBox, ToggleSwitchCheckbox } from '@island.is/island-ui/core'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { ComponentProps, useContext, useState } from 'react'
import { IntlProvider } from 'react-intl'
import { ControlContext } from '../../../../context/ControlContext'
import { ApplicantLoginTabs } from './ApplicantLoginTabs'

jest.mock('@island.is/form-system/ui', () => ({
  m: {
    individual: { id: 'individual', defaultMessage: 'Individual' },
    individualOnBehalfPerson: {
      id: 'individualOnBehalfPerson',
      defaultMessage: 'Individual delegation',
    },
    connect: { id: 'connect', defaultMessage: 'Tengja' },
  },
}))
jest.mock('@island.is/island-ui/theme', () => ({
  theme: { spacing: { 1: 8 } },
}))
jest.mock('@island.is/island-ui/core', () => ({
  Box: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  FocusableBox: ({
    component: Component = 'button',
    background,
    borderRadius,
    paddingX,
    paddingY,
    ...props
  }: ComponentProps<typeof FocusableBox>) => <Component {...props} />,
  Text: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
  ToggleSwitchCheckbox: ({
    label,
    checked,
    disabled,
    onChange,
  }: ComponentProps<typeof ToggleSwitchCheckbox>) => (
    <label>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {label}
    </label>
  ),
}))

const applicantField = (applicantType: string): FormSystemField => ({
  id: applicantType,
  name: { is: '', en: '' },
  screenId: 'parties',
  isPartOfMultiset: false,
  isRequired: false,
  fieldType: FieldTypesEnum.APPLICANT,
  fieldSettings: { applicantType },
})

const renderTabs = (fields: FormSystemField[]) => {
  const Editor = () => {
    const context = useContext(ControlContext)
    const [
      applicantDependencyParent,
      setApplicantDependencyParent,
    ] = useState<string>()
    const [
      selectedParent,
      setSelectedApplicantDependencyParent,
    ] = useState<string>()
    return (
      <ControlContext.Provider
        value={{
          ...context,
          applicantDependencyParent,
          setApplicantDependencyParent,
          setSelectedApplicantDependencyParent,
        }}
      >
        <ApplicantLoginTabs
          form={{
            fields,
            screens: [
              { id: 'parties', sectionId: 'applicants' },
              { id: 'input', sectionId: 'questions' },
            ],
            sections: [
              { id: 'applicants', sectionType: SectionTypes.PARTIES },
              { id: 'questions', sectionType: SectionTypes.INPUT },
            ],
          }}
        />
        <output aria-label="Connection mode">
          {applicantDependencyParent}
        </output>
        <output aria-label="Selected login">{selectedParent}</output>
      </ControlContext.Provider>
    )
  }
  return render(
    <IntlProvider locale="en">
      <Editor />
    </IntlProvider>,
  )
}

it('shows only enabled login options in a vertical list and groups paired roles', () => {
  renderTabs([
    applicantField(ApplicantTypesEnum.INDIVIDUAL),
    applicantField(ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION),
    applicantField(
      ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
    ),
  ])
  const tabList = screen.getByRole('tablist', { name: 'Aðilar' })
  expect(tabList.style.flexDirection).toBe('column')
  expect(tabList.style.alignItems).toBe('flex-start')
  expect(tabList.getAttribute('aria-orientation')).toBe('vertical')
  const tabs = within(tabList)
  expect(tabs.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'Individual',
    'Individual delegation',
  ])
  fireEvent.keyDown(tabs.getByRole('tab', { name: 'Individual' }), {
    key: 'ArrowDown',
  })
  expect(
    tabs.getByRole('tab', { name: 'Individual delegation', selected: true }),
  ).toBeTruthy()
  expect(
    screen.getByRole('status', { name: 'Selected login' }).textContent,
  ).toBe(ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL)
})

it('connects the group member in PARTIES when the preferred member is outside PARTIES', () => {
  renderTabs([
    {
      ...applicantField(
        ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
      ),
      screenId: 'input',
    },
    applicantField(ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION),
  ])
  fireEvent.click(screen.getByRole('checkbox', { name: 'Tengja' }))
  expect(
    screen.getByRole('status', { name: 'Connection mode' }).textContent,
  ).toBe(ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION)
})

it('shows a tab even when only one login option is enabled', () => {
  renderTabs([applicantField(ApplicantTypesEnum.INDIVIDUAL)])
  expect(screen.getAllByRole('tab')).toHaveLength(1)
  expect(
    screen.getByRole('tab', { name: 'Individual', selected: true }),
  ).toBeTruthy()
})

it('does not show a tab for a matching type outside PARTIES or on a non-applicant field', () => {
  renderTabs([
    { ...applicantField(ApplicantTypesEnum.INDIVIDUAL), screenId: 'input' },
    {
      ...applicantField(ApplicantTypesEnum.INDIVIDUAL_GIVING_DELEGATION),
      fieldType: FieldTypesEnum.TEXTBOX,
    },
  ])
  expect(screen.queryByRole('tablist')).toBeNull()
})

it('allows switching Tengja on and off beneath the login options', () => {
  renderTabs([applicantField(ApplicantTypesEnum.INDIVIDUAL)])
  const tabList = screen.getByRole('tablist')
  const toggle = screen.getByRole('checkbox', { name: 'Tengja' })
  expect(tabList.compareDocumentPosition(toggle)).toBe(
    Node.DOCUMENT_POSITION_FOLLOWING,
  )
  expect(toggle).toHaveProperty('checked', false)
  fireEvent.click(toggle)
  expect(toggle).toHaveProperty('checked', true)
  fireEvent.click(toggle)
  expect(toggle).toHaveProperty('checked', false)
})

it('resets Tengja without replacing the switch when a different login option is selected', () => {
  renderTabs([
    applicantField(ApplicantTypesEnum.INDIVIDUAL),
    applicantField(
      ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL,
    ),
  ])
  const individual = screen.getByRole('tab', { name: 'Individual' })
  const delegation = screen.getByRole('tab', { name: 'Individual delegation' })
  const toggle = screen.getByRole('checkbox', { name: 'Tengja' })

  fireEvent.click(toggle)
  fireEvent.click(individual)
  expect(toggle).toHaveProperty('checked', true)
  expect(
    screen.getByRole('status', { name: 'Connection mode' }).textContent,
  ).toBe(ApplicantTypesEnum.INDIVIDUAL)

  fireEvent.click(delegation)
  expect(screen.getByRole('checkbox', { name: 'Tengja' })).toBe(toggle)
  expect(toggle).toHaveProperty('checked', false)
  expect(
    screen.getByRole('status', { name: 'Connection mode' }).textContent,
  ).toBe('')
  expect(
    screen.getByRole('status', { name: 'Selected login' }).textContent,
  ).toBe(ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL)
  fireEvent.click(toggle)
  expect(
    screen.getByRole('status', { name: 'Connection mode' }).textContent,
  ).toBe(ApplicantTypesEnum.INDIVIDUAL_WITH_DELEGATION_FROM_INDIVIDUAL)
  fireEvent.click(individual)
  expect(toggle).toHaveProperty('checked', false)
})
