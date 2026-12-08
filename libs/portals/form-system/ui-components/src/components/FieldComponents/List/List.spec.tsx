import {
  MockedProvider,
  MockedResponse,
  MockLink,
} from '@apollo/client/testing'
import { FormSystemField } from '@island.is/api/schema'
import { ListTypesEnum } from '@island.is/form-system/enums'
import { DATA_FROM_URL } from '@island.is/form-system/graphql'
import { Select, SkeletonLoader } from '@island.is/island-ui/core'
import { act, render, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { m } from '../../../lib/messages'
import { List } from './List'

jest.mock('@island.is/localization', () => ({
  useLocale: () => ({
    lang: 'is',
    formatMessage: (message: { defaultMessage: string }) =>
      message.defaultMessage,
  }),
}))

jest.mock('@island.is/island-ui/core', () => ({
  Select: jest.fn(() => null),
  SkeletonLoader: jest.fn(() => null),
  LoadingDots: () => null,
  Box: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

const renderList = (
  listType: string,
  isPreview: boolean,
  cached = false,
  mocks: MockedResponse[] = [],
  state?: ComponentProps<typeof List>['state'],
  values?: FormSystemField['values'],
) => {
  const item: FormSystemField = {
    id: 'list',
    name: { is: 'List' },
    fieldSettings: { listType },
    list: cached ? [{ label: { is: 'Saved option' }, value: 'saved' }] : [],
    values,
  }
  const dispatch = jest.fn()
  const Form = () => {
    const methods = useForm()
    return (
      <FormProvider {...methods}>
        <List
          item={item}
          isPreview={isPreview}
          slug="form"
          state={state}
          dispatch={dispatch}
        />
      </FormProvider>
    )
  }
  render(
    <MockedProvider mocks={mocks} addTypename={false}>
      <Form />
    </MockedProvider>,
  )
  return dispatch
}

beforeEach(() => jest.clearAllMocks())

it('uses the fetched population options instead of the configured URL list', () => {
  const request = jest.spyOn(MockLink.prototype, 'request')
  try {
    const dispatch = renderList(ListTypesEnum.LIST_FROM_URL, false, true, [], {
      populatedOptions: {
        list: [
          { json: { value: 'incoming', label: { is: 'Incoming option' } } },
        ],
      },
    })
    const props = jest.mocked(Select).mock.calls.at(-1)?.[0]
    expect(props?.options).toEqual([
      {
        label: 'Incoming option',
        value: { label: { is: 'Incoming option' }, value: 'incoming' },
      },
    ])
    expect(props?.value).toBeUndefined()
    expect(request).not.toHaveBeenCalled()
    expect(dispatch).not.toHaveBeenCalled()
  } finally {
    request.mockRestore()
  }
})

it.each([false, true])(
  'applies a population default only without a saved answer (saved: %s)',
  (hasSavedAnswer) => {
    const saved = { value: 'saved', label: { is: 'Saved choice' } }
    const initial = { value: 'initial', label: { is: 'Default choice' } }
    const dispatch = renderList(
      ListTypesEnum.CUSTOM,
      false,
      false,
      [],
      {
        populatedOptions: {
          list: [{ json: saved }, { json: initial, isSelected: true }],
        },
      },
      hasSavedAnswer ? [{ json: saved }] : [],
    )
    const props = jest.mocked(Select).mock.calls.at(-1)?.[0]
    if (hasSavedAnswer) {
      expect(props?.value).toEqual({ label: 'Saved choice', value: saved })
      expect(props?.defaultValue).toBeUndefined()
      expect(dispatch).not.toHaveBeenCalled()
    } else {
      expect(props?.defaultValue).toEqual({
        label: 'Default choice',
        value: initial,
      })
      expect(dispatch).toHaveBeenCalledTimes(1)
      expect(dispatch).toHaveBeenCalledWith({
        type: 'SET_LIST_VALUE',
        payload: { id: 'list', value: initial, valueIndex: 0 },
      })
    }
  },
)

it.each([
  ['new', 'Same', true],
  ['new', 'Different', true],
  ['old', 'Different', false],
])(
  'validates the saved option after refresh to %s (%s)',
  async (value, label, hasError) => {
    const saved = { value: 'old', label: { is: 'Same' } }
    const item: FormSystemField = {
      id: 'list',
      values: [{ json: saved }],
    }
    const Form = ({ state }: Pick<ComponentProps<typeof List>, 'state'>) => {
      const methods = useForm()
      return (
        <FormProvider {...methods}>
          <List item={item} state={state} />
          <button type="button" onClick={() => methods.trigger('list.0')}>
            Validate
          </button>
        </FormProvider>
      )
    }
    const form = (option: typeof saved) => (
      <MockedProvider>
        <Form state={{ populatedOptions: { list: [{ json: option }] } }} />
      </MockedProvider>
    )
    const { getByRole, rerender } = render(form(saved))
    const validate = () =>
      act(async () => {
        getByRole('button', { name: 'Validate' }).click()
      })

    await validate()
    expect(jest.mocked(Select).mock.calls.at(-1)?.[0].hasError).toBe(false)

    rerender(form({ value, label: { is: label } }))
    await validate()
    expect(jest.mocked(Select).mock.calls.at(-1)?.[0]).toMatchObject({
      hasError,
      errorMessage: hasError ? m.basicErrorMessage.defaultMessage : undefined,
    })
  },
)

describe.each([
  ListTypesEnum.LIST_FROM_URL,
  ListTypesEnum.ZENDESK_FIELD_OPTIONS,
  ListTypesEnum.ZENDESK_CUSTOM_OBJECT,
])('%s', (listType) => {
  it.each([false, true])(
    'skips preview requests with cached options: %s',
    async (cached) => {
      const requestSpy = jest.spyOn(MockLink.prototype, 'request')
      try {
        const dispatch = renderList(listType, true, cached)
        await act(async () => {
          await Promise.resolve()
        })

        expect(requestSpy).not.toHaveBeenCalled()
        expect(SkeletonLoader).not.toHaveBeenCalled()
        expect(dispatch).not.toHaveBeenCalled()
        expect(jest.mocked(Select).mock.calls.at(-1)?.[0].options).toEqual(
          cached
            ? [
                {
                  label: 'Saved option',
                  value: { label: { is: 'Saved option' }, value: 'saved' },
                },
              ]
            : [],
        )
      } finally {
        requestSpy.mockRestore()
      }
    },
  )

  it('still fetches outside preview', async () => {
    const result = jest.fn(() => ({
      data: {
        formSystemDataFromUrl: { list: [], placeholder: null, isError: false },
      },
    }))
    renderList(listType, false, false, [
      {
        request: {
          query: DATA_FROM_URL,
          variables: {
            input: { slug: 'form', isTest: false, fieldId: 'list' },
          },
        },
        result,
      },
    ])

    await waitFor(() => expect(result).toHaveBeenCalledTimes(1))
  })
})
