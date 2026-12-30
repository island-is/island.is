import '@vanilla-extract/css/disableRuntimeStyles'
import { FormSystemField } from '@island.is/api/schema'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider, useForm } from 'react-hook-form'
import { IntlProvider } from 'react-intl'
import { m } from '../../../lib/messages'
import { Email } from './Email'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))

const item: FormSystemField = {
  id: 'email',
  screenId: 'screen',
  name: { is: 'Netfang' },
  isPartOfMultiset: false,
  isRequired: true,
}

const Form = () => {
  const methods = useForm()
  return (
    <IntlProvider locale="is" defaultLocale="is">
      <FormProvider {...methods}>
        <Email item={item} />
        <button type="button" onClick={() => methods.trigger()}>
          Continue
        </button>
      </FormProvider>
    </IntlProvider>
  )
}

it('shows the required error on Continue without touching the email field', async () => {
  const user = userEvent.setup()
  render(<Form />)
  expect(screen.queryByText(m.required.defaultMessage)).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Continue' }))

  await screen.findByText(m.required.defaultMessage)
  await user.type(screen.getByRole('textbox'), 'name@example.is')
  expect(screen.queryByText(m.required.defaultMessage)).toBeNull()
})

it('still waits until blur to show the email format error', async () => {
  const user = userEvent.setup()
  render(<Form />)

  await user.type(screen.getByRole('textbox'), 'invalid')
  expect(screen.queryByText(m.invalidEmail.defaultMessage)).toBeNull()

  await user.tab()
  await screen.findByText(m.invalidEmail.defaultMessage)
})
