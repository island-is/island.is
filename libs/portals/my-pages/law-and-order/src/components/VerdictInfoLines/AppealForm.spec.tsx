import {
  LawAndOrderAppealDecision,
  LawAndOrderGroup,
  LawAndOrderItemType,
} from '@island.is/api/schema'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AppealForm } from './AppealForm'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    formatMessage: (descriptor: { defaultMessage?: string; id: string }) =>
      descriptor.defaultMessage ?? descriptor.id,
  }),
}))

jest.mock('./RenderItem', () => ({
  RenderItem: ({ item }: { item: { label?: string } }) => (
    <p data-testid="render-item">{item.label}</p>
  ),
}))

const group = {
  label: 'Afstaða til dóms',
  items: [
    {
      label: 'Þú hefur 28 daga til að taka afstöðu',
      type: LawAndOrderItemType.Text,
    },
    {
      label: 'Ég uni dómi',
      value: LawAndOrderAppealDecision.ACCEPT,
      type: LawAndOrderItemType.RadioButton,
    },
    {
      label: 'Ég tek áfrýjunarfrest',
      value: LawAndOrderAppealDecision.POSTPONE,
      type: LawAndOrderItemType.RadioButton,
    },
    {
      label: 'Valkostur án gildis',
      type: LawAndOrderItemType.RadioButton,
    },
  ],
} as unknown as LawAndOrderGroup

const radio = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement

describe('AppealForm', () => {
  it('preselects POSTPONE when the user has not answered', () => {
    render(
      <AppealForm
        group={group}
        appealDecision={LawAndOrderAppealDecision.NO_ANSWER}
      />,
    )

    expect(radio('Ég tek áfrýjunarfrest').checked).toBe(true)
    expect(radio('Ég uni dómi').checked).toBe(false)
  })

  it('preselects the decision the user already made', () => {
    render(
      <AppealForm
        group={group}
        appealDecision={LawAndOrderAppealDecision.ACCEPT}
      />,
    )

    expect(radio('Ég uni dómi').checked).toBe(true)
    expect(radio('Ég tek áfrýjunarfrest').checked).toBe(false)
  })

  it('renders non radio items as info and skips radio items without a value', () => {
    render(<AppealForm group={group} />)

    expect(screen.getByTestId('render-item').textContent).toBe(
      'Þú hefur 28 daga til að taka afstöðu',
    )
    expect(screen.queryByLabelText('Valkostur án gildis')).toBeNull()
  })

  it('submits the selected decision keyed by the group label', async () => {
    const onFormSubmit = jest.fn().mockResolvedValue(true)
    render(
      <AppealForm
        group={group}
        appealDecision={LawAndOrderAppealDecision.NO_ANSWER}
        onFormSubmit={onFormSubmit}
      />,
    )

    fireEvent.click(radio('Ég uni dómi'))
    fireEvent.click(screen.getByRole('button'))

    await waitFor(() =>
      expect(onFormSubmit).toHaveBeenCalledWith({
        'Afstaða til dóms': LawAndOrderAppealDecision.ACCEPT,
      }),
    )
  })

  it('disables the choices while loading', () => {
    render(<AppealForm group={group} loading />)

    expect(radio('Ég uni dómi').disabled).toBe(true)
    expect(radio('Ég tek áfrýjunarfrest').disabled).toBe(true)
  })
})
