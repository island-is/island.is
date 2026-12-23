import { MockedProvider } from '@apollo/client/testing'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import type {
  Organization,
  SupportCategory,
} from '@island.is/web/graphql/schema'
import I18n from '@island.is/web/i18n/I18n'
import { GET_SUPPORT_SEARCH_RESULTS_QUERY } from '@island.is/web/screens/queries'

import { StandardForm } from './StandardForm'
import { SyslumennCategories } from './types'

const searchMock = {
  request: {
    query: GET_SUPPORT_SEARCH_RESULTS_QUERY,
    variables: {
      query: {
        language: 'is',
        queryString: 'Subject',
        size: 10,
        types: ['webQNA'],
        tags: [{ type: 'organization', key: 'syslumenn' }],
      },
    },
  },
  result: {
    data: { searchResults: { total: 0, items: [], tagCounts: [] } },
  },
}

const office = {
  id: 'office-id',
  title: 'Sýslumaðurinn á Suðurnesjum',
} as Organization

const category = {
  id: SyslumennCategories.ONNUR_THJONUSTA_SYSLUMANNA,
  title: 'Önnur þjónusta sýslumanna',
} as SupportCategory

const selectOption = async (label: string, option: string) => {
  fireEvent.keyDown(screen.getByLabelText(label, { exact: false }), {
    key: 'ArrowDown',
  })
  fireEvent.click(await screen.findByText(option))
}

const renderForm = (
  namespace: Record<string, unknown>,
  onSubmit: jest.Mock,
) => (
  <MockedProvider mocks={[searchMock]}>
    <I18n locale="is" translations={{}}>
      <StandardForm
        institutionSlug="syslumenn"
        syslumenn={[office]}
        supportCategories={[category]}
        namespace={namespace as Record<string, string>}
        formNamespace={{}}
        stateEntities={[]}
        loading={false}
        onSubmit={onSubmit}
      />
    </I18n>
  </MockedProvider>
)

const fillInForm = async (namespace: Record<string, unknown>) => {
  const onSubmit = jest.fn().mockResolvedValue(undefined)

  const { rerender } = render(renderForm(namespace, onSubmit))

  const type = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } })

  await selectOption('Málaflokkur', category.title)
  type(/^Viðfangsefni/, 'Subject')

  // The rest of the form shows up once the debounced search has been called
  await screen.findByLabelText(/^Nafn/, undefined, { timeout: 4000 })
  type(/^Nafn/, 'Test User')
  type(/^Tölvupóstfang/, 'test@example.com')
  type(/^Erindi/, 'Message')

  return { onSubmit, rerender }
}

const submitForm = () =>
  fireEvent.click(screen.getByRole('button', { name: /Senda fyrirspurn/ }))

describe('StandardForm district commissioner field', () => {
  it('is required and decides the recipient by default', async () => {
    const { onSubmit } = await fillInForm({})

    submitForm()

    // Only the second attempt goes through, the first one lacks an office
    await selectOption('Þinn sýslumaður', office.title)
    submitForm()

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        syslumadur: office.id,
        category: category.id,
        message: expect.stringContaining(office.title),
      }),
    )
  })

  it('can be hidden from the namespace without blocking submission', async () => {
    const { onSubmit } = await fillInForm({
      hideDistrictCommissionerField: true,
    })

    expect(screen.queryByText('Þinn sýslumaður')).toBeNull()
    submitForm()

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        syslumadur: '',
        category: category.id,
        message: expect.not.stringContaining('Sýslumannsembætti'),
      }),
    )
  })

  it('ignores an office picked before the field was hidden', async () => {
    const { onSubmit, rerender } = await fillInForm({})
    await selectOption('Þinn sýslumaður', office.title)

    rerender(renderForm({ hideDistrictCommissionerField: true }, onSubmit))
    expect(screen.queryByText('Þinn sýslumaður')).toBeNull()
    submitForm()

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        syslumadur: '',
        message: expect.not.stringContaining(office.title),
      }),
    )
  })
})
