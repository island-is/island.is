import '@testing-library/jest-dom'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FC, PropsWithChildren } from 'react'
import { FormProvider, useForm, UseFormReturn } from 'react-hook-form'
import {
  Application,
  ApplicationStatus,
  ApplicationTypes,
  InteractiveTableField,
} from '@island.is/application/types'
import { buildInteractiveTableField } from '@island.is/application/core'
import { InteractiveTableFormField } from './InteractiveTableFormField'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    formatMessage: (message: unknown) =>
      typeof message === 'string'
        ? message
        : (message as { defaultMessage: string }).defaultMessage,
    lang: 'is',
  }),
}))

jest.mock('@island.is/react-spa/bff', () => ({
  useUserInfo: () => undefined,
}))

const application: Application = {
  id: 'test-application',
  assignees: [],
  typeId: ApplicationTypes.PAY_DEBTS,
  externalData: {},
  answers: {},
  applicant: '1111112219',
  state: 'draft',
  modified: new Date(),
  created: new Date(),
  status: ApplicationStatus.IN_PROGRESS,
  applicantActors: [],
}

const Wrapper: FC<PropsWithChildren> = ({ children }) => {
  const methods = useForm()

  return <FormProvider {...methods}>{children}</FormProvider>
}

const makeRows = (count: number) =>
  Array.from({ length: count }, (_, index) => [
    `Gjaldflokkur ${index}`,
    '453-78857-53',
    '31.08.2025',
    '565.990 kr.',
  ])

const buildField = (rowCount: number) =>
  buildInteractiveTableField({
    id: 'selectedDebts',
    selectable: true,
    header: ['Gjaldflokkur', 'Gjaldgrunnur', 'Eindagi', 'Skuldir'],
    rows: makeRows(rowCount),
  }) as InteractiveTableField

const renderField = (rowCount: number) =>
  render(
    <InteractiveTableFormField
      field={buildField(rowCount)}
      application={application}
    />,
    { wrapper: Wrapper },
  )

const renderHeader = (header: InteractiveTableField['header']) =>
  render(
    <InteractiveTableFormField
      field={
        buildInteractiveTableField({
          id: 'selectedDebts',
          header,
          rows: makeRows(1),
        }) as InteractiveTableField
      }
      application={application}
    />,
    { wrapper: Wrapper },
  )

const rowCheckboxIds = () =>
  Array.from(
    document.querySelectorAll<HTMLInputElement>(
      'input[id^="selectedDebts-select-"]',
    ),
  )
    .map((input) => input.id)
    .filter((id) => id !== 'selectedDebts-select-all')

describe('InteractiveTableFormField rows', () => {
  it('renders every row for a customer with 20 debts', () => {
    renderField(20)

    const ids = rowCheckboxIds()
    expect(ids).toHaveLength(20)
    expect(ids[0]).toBe('selectedDebts-select-0')
    expect(ids[19]).toBe('selectedDebts-select-19')
  })
})

describe('InteractiveTableFormField row ids', () => {
  it('saves the id of every row next to the selection', async () => {
    let form: UseFormReturn | undefined
    const CapturingWrapper: FC<PropsWithChildren> = ({ children }) => {
      form = useForm()

      return <FormProvider {...form}>{children}</FormProvider>
    }

    render(
      <InteractiveTableFormField
        field={
          buildInteractiveTableField({
            id: 'selectedDebts',
            selectable: true,
            header: ['Gjaldflokkur', 'Gjaldgrunnur', 'Eindagi', 'Skuldir'],
            rows: makeRows(2),
            rowIds: {
              id: 'selectedDebtIds',
              getIds: () => ['PAY-A', 'PAY-B'],
            },
          }) as InteractiveTableField
        }
        application={application}
      />,
      { wrapper: CapturingWrapper },
    )

    await waitFor(() =>
      expect(form?.getValues('selectedDebtIds')).toEqual(['PAY-A', 'PAY-B']),
    )
  })
})

describe('InteractiveTableFormField header tooltip', () => {
  const headerWithTooltip = [
    'Gjaldflokkur',
    { label: 'Gjaldgr.', tooltip: 'Gjaldgrunnur' },
    'Eindagi',
    'Skuldir',
  ]

  it('spells the abbreviated header out on hover', async () => {
    renderHeader(headerWithTooltip)

    await userEvent.hover(screen.getByText('Gjaldgr.'))

    await waitFor(() => expect(screen.getByRole('tooltip')).toBeVisible())
    expect(screen.getByRole('tooltip')).toHaveTextContent('Gjaldgrunnur')
  })

  it('spells it out for the keyboard as well', async () => {
    renderHeader(headerWithTooltip)

    await userEvent.tab()

    expect(screen.getByText('Gjaldgr.')).toHaveFocus()
    await waitFor(() => expect(screen.getByRole('tooltip')).toBeVisible())
    expect(screen.getByRole('tooltip')).toHaveTextContent('Gjaldgrunnur')
  })

  it('leaves headers without a tooltip untouched', async () => {
    renderHeader(headerWithTooltip)

    await userEvent.hover(screen.getByText('Gjaldflokkur'))

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})

describe('InteractiveTableFormField accessible names', () => {
  const renderWithInputColumn = () =>
    render(
      <InteractiveTableFormField
        field={
          buildInteractiveTableField({
            id: 'selectedDebts',
            selectable: true,
            header: [
              'Gjaldflokkur',
              'Gjaldgrunnur',
              'Eindagi',
              'Skuldir',
              'Til greiðslu',
            ],
            rows: makeRows(2),
            inputColumn: {
              id: 'debtsToPay',
              getMaxAmount: () => [565990, 565990],
            },
          }) as InteractiveTableField
        }
        application={application}
      />,
      { wrapper: Wrapper },
    )

  it('names the select-all checkbox', () => {
    renderField(2)

    expect(
      screen.getByRole('checkbox', { name: 'Velja allar línur' }),
    ).toBeInTheDocument()
  })

  it('names each row checkbox after the row it selects', () => {
    renderField(2)

    expect(
      screen.getByRole('checkbox', {
        name: 'Gjaldflokkur 0, 453-78857-53, 31.08.2025, 565.990 kr.',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', {
        name: 'Gjaldflokkur 1, 453-78857-53, 31.08.2025, 565.990 kr.',
      }),
    ).toBeInTheDocument()
  })

  it('names each amount input after its column and row', () => {
    renderWithInputColumn()

    expect(
      screen.getByRole('textbox', {
        name: 'Til greiðslu: Gjaldflokkur 0, 453-78857-53, 31.08.2025, 565.990 kr.',
      }),
    ).toBeInTheDocument()
  })

  it('leaves no control on the screen without an accessible name', () => {
    renderWithInputColumn()

    const unnamed = [
      ...screen.getAllByRole('checkbox'),
      ...screen.getAllByRole('textbox'),
    ].filter((control) => !control.getAttribute('aria-label'))

    expect(unnamed).toHaveLength(0)
  })
})

describe('InteractiveTableFormField expanded row info', () => {
  const infoMessage = 'Þessa skuld er verið að draga af launum þínum.'

  const renderWithExpandedInfo = () =>
    render(
      <InteractiveTableFormField
        field={
          buildInteractiveTableField({
            id: 'selectedDebts',
            selectable: true,
            header: [
              { label: 'Gjaldflokkur', expandable: true },
              'Gjaldgrunnur',
              'Eindagi',
              'Skuldir',
            ],
            rows: makeRows(2),
            expandedRows: {
              header: ['Gjalddagi', 'Höfuðstóll'],
              rows: [
                [['01.08.2025', '200.000 kr.']],
                [['01.09.2025', '100.000 kr.']],
              ],
              info: [infoMessage, undefined],
            },
          }) as InteractiveTableField
        }
        application={application}
      />,
      { wrapper: Wrapper },
    )

  it('shows the info message of the expanded row', async () => {
    renderWithExpandedInfo()

    await userEvent.click(
      screen.getByRole('button', { name: 'Gjaldflokkur 0' }),
    )

    expect(await screen.findByText(infoMessage)).toBeInTheDocument()
  })

  it('leaves rows without an info message untouched', async () => {
    renderWithExpandedInfo()

    await userEvent.click(
      screen.getByRole('button', { name: 'Gjaldflokkur 1' }),
    )

    expect(await screen.findByText('01.09.2025')).toBeInTheDocument()
    expect(screen.queryByText(infoMessage)).not.toBeInTheDocument()
  })
})

describe('InteractiveTableFormField expanded row link column', () => {
  const renderWithLinkColumn = () =>
    render(
      <InteractiveTableFormField
        field={
          buildInteractiveTableField({
            id: 'selectedDebts',
            selectable: true,
            header: [
              { label: 'Gjaldflokkur', expandable: true },
              'Gjaldgrunnur',
              'Eindagi',
              'Skuldir',
            ],
            rows: makeRows(2),
            expandedRows: {
              header: ['Gjalddagi', { label: 'Reikningur', link: true }],
              rows: [
                [['01.08.2025', 'https://example.com/invoice/1']],
                [['01.09.2025', '']],
              ],
            },
          }) as InteractiveTableField
        }
        application={application}
      />,
      { wrapper: Wrapper },
    )

  it('shows the link column only for a row that actually has a link', async () => {
    renderWithLinkColumn()

    await userEvent.click(
      screen.getByRole('button', { name: 'Gjaldflokkur 0' }),
    )
    expect(
      screen.getByRole('columnheader', { name: 'Reikningur' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Reikningur' }),
    ).toBeInTheDocument()

    await userEvent.click(
      screen.getByRole('button', { name: 'Gjaldflokkur 1' }),
    )

    expect(await screen.findByText('01.09.2025')).toBeInTheDocument()
    expect(
      screen.getAllByRole('columnheader', { name: 'Reikningur' }),
    ).toHaveLength(1)
  })
})

describe('InteractiveTableFormField on a phone', () => {
  const desktopWidth = window.innerWidth

  beforeEach(() => {
    window.innerWidth = 375
  })

  afterEach(() => {
    window.innerWidth = desktopWidth
  })

  it('lists each row as a card and leaves out empty cells', async () => {
    render(
      <InteractiveTableFormField
        field={
          buildInteractiveTableField({
            id: 'selectedDebts',
            selectable: true,
            header: ['Gjaldflokkur', 'Gjaldgrunnur', 'Eindagi', 'Skuldir'],
            rows: [
              ['Bifreiðagjald', '453-78857-53', '31.08.2025', '565.990 kr.'],
              ['Þing- og sveitarsjóðsgjöld', '', '', '120.000 kr.'],
            ],
          }) as InteractiveTableField
        }
        application={application}
      />,
      { wrapper: Wrapper },
    )

    const [first, second] = await screen.findAllByRole('listitem')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(
      within(first)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual(['Gjaldgrunnur', 'Eindagi', 'Skuldir'])
    expect(
      within(second)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual(['Skuldir'])
  })

  it('unchecks a row when its amount is cleared', async () => {
    let form: UseFormReturn | undefined
    const CapturingWrapper: FC<PropsWithChildren> = ({ children }) => {
      form = useForm()

      return <FormProvider {...form}>{children}</FormProvider>
    }

    render(
      <InteractiveTableFormField
        field={
          buildInteractiveTableField({
            id: 'selectedDebts',
            selectable: true,
            header: [
              'Gjaldflokkur',
              'Gjaldgrunnur',
              'Eindagi',
              'Skuldir',
              'Til greiðslu',
            ],
            rows: makeRows(1),
            inputColumn: {
              id: 'debtsToPay',
              getMaxAmount: () => [565990],
            },
          }) as InteractiveTableField
        }
        application={application}
      />,
      { wrapper: CapturingWrapper },
    )

    await screen.findByRole('listitem')
    await userEvent.click(
      screen.getByRole('checkbox', {
        name: 'Gjaldflokkur 0, 453-78857-53, 31.08.2025, 565.990 kr.',
      }),
    )
    const amount = screen.getByRole('textbox', {
      name: 'Til greiðslu: Gjaldflokkur 0, 453-78857-53, 31.08.2025, 565.990 kr.',
    })
    await userEvent.clear(amount)
    await userEvent.tab()

    await waitFor(() => expect(form?.getValues('selectedDebts[0]')).toBe(false))
  })
})
