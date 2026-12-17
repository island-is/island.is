import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { FormSystemField, FormSystemScreen } from '@island.is/api/schema'
import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { waitFor } from '@testing-library/react'
import { ControlState } from '../../hooks/controlReducer'
import { ItemSaveQueue, updateActiveItemFn } from './updateActiveItem'
import { updateFormFn } from './updateFormFn'

type FieldMutation = Parameters<typeof updateActiveItemFn>[3]

const deferredSave = () => {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<{ data: object }>(
    (resolvePromise, rejectPromise) => {
      resolve = () => resolvePromise({ data: {} })
      reject = rejectPromise
    },
  )
  return { promise, resolve, reject }
}

const field = (id: string, english: string): FormSystemField => ({
  id,
  name: { is: 'Field' },
  screenId: 'screen',
  isRequired: false,
  isPartOfMultiset: false,
  informationText: { is: 'Source text', en: english },
})

const setup = () => {
  const updateField = jest.fn(
    async (_options?: Parameters<FieldMutation[0]>[0]) => ({ data: {} }),
  )
  const mutation: FieldMutation = [
    updateField,
    {
      called: false,
      loading: false,
      reset: jest.fn(),
      client: new ApolloClient({
        cache: new InMemoryCache(),
        link: ApolloLink.empty(),
      }),
    },
  ]
  const queue: ItemSaveQueue = {
    pending: new Map(),
    submissionServiceUrl: 'external',
  }
  const control: ControlState = {
    activeItem: { type: 'Section' },
    activeListItem: null,
    organizationNationalId: null,
    isReadOnly: false,
    form: {
      id: 'form',
      name: { is: '' },
      status: 'IN_DEVELOPMENT',
      created: '',
      modified: '',
      allowProceedOnValidationFail: false,
      draftDaysToLive: 0,
      enableApplicationPdfDownload: false,
      hasSummaryScreen: false,
      isInaccessible: false,
      isTranslated: false,
      submissionDaysToLive: 0,
      validateEligibility: false,
      submissionServiceUrl: 'external',
    },
  }
  const updateForm = jest.fn(async () => ({
    data: { updateFormSystemForm: {} },
  }))
  const saveForm = (submissionServiceUrl: string) =>
    updateFormFn(
      control,
      updateForm,
      { ...control.form, submissionServiceUrl },
      undefined,
      queue,
    )
  const save = (data: FormSystemField) =>
    updateActiveItemFn(
      { type: 'Field', data },
      mutation,
      mutation,
      mutation,
      queue,
    )
  const saveScreen = (data: FormSystemScreen) =>
    updateActiveItemFn(
      { type: 'Screen', data },
      mutation,
      mutation,
      mutation,
      queue,
    )
  return { updateField, save, saveScreen, saveForm, updateForm, queue }
}

describe('submission-service save barrier', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('keeps mappings until an external URL is saved and strips them from queued edits', async () => {
    const { updateField, save, saveForm, queue } = setup()
    queue.submissionServiceUrl = ''
    const snapshot = {
      ...field('field', 'Edited text'),
      fieldSettings: {
        zendeskIsCustomField: true,
        zendeskCustomFieldId: '123',
        isLarge: true,
      },
    }
    await save(snapshot)
    const switching = saveForm('external')
    await Promise.all([switching, save(snapshot)])
    expect(
      updateField.mock.calls.map(
        ([request]) => request?.variables?.input.updateFieldDto.fieldSettings,
      ),
    ).toEqual([snapshot.fieldSettings, { isLarge: true }])
  })

  it('drains older field and screen saves and sanitizes snapshots queued during cleanup', async () => {
    const { updateField, save, saveScreen, saveForm, updateForm, queue } =
      setup()
    const firstField = deferredSave()
    const firstScreen = deferredSave()
    const formRequest = deferredSave()
    updateField
      .mockImplementationOnce(() => firstField.promise)
      .mockImplementationOnce(() => firstScreen.promise)
    updateForm.mockImplementationOnce(async () => {
      await formRequest.promise
      return { data: { updateFormSystemForm: {} } }
    })
    const snapshot = {
      ...field('field', 'Edited text'),
      fieldSettings: {
        shouldPopulate: true,
        inputFieldIds: ['old-input'],
        isLarge: true,
      },
    }
    const screen: FormSystemScreen = {
      id: 'screen',
      sectionId: 'section',
      shouldValidate: true,
      inputFieldIds: ['old-input'],
    }
    const pendingField = save(snapshot)
    const pendingScreen = saveScreen(screen)
    const olderQueuedField = save(snapshot)
    const olderQueuedScreen = saveScreen(screen)
    const switching = saveForm('zendesk')
    const staleField = save(snapshot)
    const staleScreen = saveScreen(screen)

    expect(updateForm).not.toHaveBeenCalled()
    expect(updateField).toHaveBeenCalledTimes(2)
    firstField.resolve()
    await pendingField
    expect(updateForm).not.toHaveBeenCalled()
    firstScreen.resolve()
    await Promise.all([pendingScreen, olderQueuedField, olderQueuedScreen])
    await waitFor(() => expect(updateForm).toHaveBeenCalledTimes(1))
    expect(updateField).toHaveBeenCalledTimes(4)

    formRequest.resolve()
    await Promise.all([switching, staleField, staleScreen])
    expect(
      updateField.mock.calls
        .slice(4)
        .map(([options]) => options?.variables?.input),
    ).toEqual([
      {
        id: 'field',
        updateFieldDto: expect.objectContaining({
          informationText: { is: 'Source text', en: 'Edited text' },
          fieldSettings: { isLarge: true },
        }),
      },
      {
        id: 'screen',
        updateScreenDto: expect.objectContaining({
          shouldValidate: false,
          inputFieldIds: [],
        }),
      },
    ])
    expect(queue.pending.size).toBe(0)
    expect(queue.formSave).toBeUndefined()
    expect(snapshot.fieldSettings.inputFieldIds).toEqual(['old-input'])
  })

  it('aborts cleanup if a pending save fails', async () => {
    const { updateField, save, saveForm, updateForm, queue } = setup()
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const pending = deferredSave()
    updateField.mockImplementationOnce(() => pending.promise)
    const saving = save(field('field', 'Edit'))
    const switching = expect(saveForm('zendesk')).rejects.toThrow('Save failed')
    pending.reject(new Error('Save failed'))
    await Promise.all([saving, switching])
    expect(updateForm).not.toHaveBeenCalled()
    expect(queue.submissionServiceUrl).toBe('external')
  })

  it('persists a later form edit after the earlier form request fails', async () => {
    const { saveForm, updateForm, queue } = setup()
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const first = deferredSave()
    updateForm.mockImplementationOnce(async () => {
      await first.promise
      return { data: { updateFormSystemForm: {} } }
    })
    try {
      const failed = expect(saveForm('zendesk')).rejects.toThrow(
        'Request failed',
      )
      const later = saveForm('other-service')
      await waitFor(() => expect(updateForm).toHaveBeenCalledTimes(1))
      first.reject(new Error('Request failed'))
      await Promise.all([failed, later])
      expect(updateForm).toHaveBeenCalledTimes(2)
      expect(queue.submissionServiceUrl).toBe('other-service')
      expect(queue.formSave).toBeUndefined()
    } finally {
      log.mockRestore()
    }
  })

  it('serializes a switch back and restores normal connection saves', async () => {
    const { saveForm, updateForm, saveScreen, updateField } = setup()
    const first = deferredSave()
    updateForm.mockImplementationOnce(async () => {
      await first.promise
      return { data: { updateFormSystemForm: {} } }
    })
    const toZendesk = saveForm('zendesk')
    const back = saveForm('external')
    const screenSave = saveScreen({
      id: 'screen',
      sectionId: 'section',
      shouldValidate: true,
      inputFieldIds: ['new-input'],
    })
    await waitFor(() => expect(updateForm).toHaveBeenCalledTimes(1))
    first.resolve()
    await Promise.all([toZendesk, back, screenSave])
    expect(updateForm).toHaveBeenCalledTimes(2)
    expect(updateField).toHaveBeenCalledWith({
      variables: {
        input: {
          id: 'screen',
          updateScreenDto: expect.objectContaining({
            shouldValidate: true,
            inputFieldIds: ['new-input'],
          }),
        },
      },
    })
  })

  it('keeps the previous population mode when the form update is rejected', async () => {
    const { saveForm, updateForm, saveScreen, updateField } = setup()
    updateForm.mockResolvedValueOnce({
      data: { updateFormSystemForm: { updateSuccess: false } },
    })
    await saveForm('zendesk')
    await saveScreen({
      id: 'screen',
      sectionId: 'section',
      shouldValidate: true,
      inputFieldIds: ['retained-input'],
    })
    expect(updateField).toHaveBeenCalledWith({
      variables: {
        input: {
          id: 'screen',
          updateScreenDto: expect.objectContaining({
            shouldValidate: true,
            inputFieldIds: ['retained-input'],
          }),
        },
      },
    })
  })
})

it('persists selected validation inputs in the screen update mutation', async () => {
  const { updateField, saveScreen } = setup()
  await saveScreen({
    id: 'screen',
    sectionId: 'section',
    shouldValidate: true,
    inputFieldIds: ['previous-field'],
  })
  expect(updateField).toHaveBeenCalledWith({
    variables: {
      input: {
        id: 'screen',
        updateScreenDto: expect.objectContaining({
          shouldValidate: true,
          inputFieldIds: ['previous-field'],
        }),
      },
    },
  })
})

it('preserves the latest screen selections when an earlier save is delayed', async () => {
  const { updateField, saveScreen } = setup()
  const first = deferredSave()
  let persistedIds: string[] = []
  updateField.mockImplementation(async (options) => {
    const ids = options?.variables?.input.updateScreenDto.inputFieldIds
    if (ids.length === 1) await first.promise
    persistedIds = ids
    return { data: {} }
  })
  const screen: FormSystemScreen = {
    id: 'screen',
    sectionId: 'section',
    shouldValidate: true,
  }
  const firstSave = saveScreen({ ...screen, inputFieldIds: ['first'] })
  const laterSave = saveScreen({
    ...screen,
    inputFieldIds: ['first', 'second'],
  })
  expect(updateField).toHaveBeenCalledTimes(1)
  first.resolve()
  await Promise.all([firstSave, laterSave])
  expect(persistedIds).toEqual(['first', 'second'])
})

describe('full-field save ordering', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('does not let a delayed translation overwrite a later English edit', async () => {
    const { updateField, save } = setup()
    const translation = deferredSave()
    let persistedEnglish = ''
    updateField.mockImplementation(async (options) => {
      const english =
        options?.variables?.input.updateFieldDto.informationText.en
      if (english === 'Automatic translation') await translation.promise
      persistedEnglish = english
      return { data: {} }
    })

    const translationSave = save(field('field', 'Automatic translation'))
    const editedSave = save(field('field', 'User edit'))

    expect(updateField).toHaveBeenCalledTimes(1)
    translation.resolve()
    await Promise.all([translationSave, editedSave])

    expect(updateField).toHaveBeenCalledTimes(2)
    expect(persistedEnglish).toBe('User edit')
  })

  it('allows different fields to save without waiting for one another', async () => {
    const { updateField, save } = setup()
    const first = deferredSave()
    updateField.mockImplementationOnce(() => first.promise)

    const firstSave = save(field('first', 'Translation'))
    const otherSave = save(field('other', 'Other edit'))
    const laterSave = save(field('first', 'Later edit'))

    expect(
      updateField.mock.calls.map(([options]) => options?.variables?.input.id),
    ).toEqual(['first', 'other'])
    await otherSave
    first.resolve()
    await Promise.all([firstSave, laterSave])
    expect(
      updateField.mock.calls.map(([options]) => options?.variables?.input.id),
    ).toEqual(['first', 'other', 'first'])
  })

  it('logs a failed save and still persists a later edit for the same field', async () => {
    const { updateField, save } = setup()
    const translation = deferredSave()
    const error = new Error('Save failed')
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    updateField.mockImplementationOnce(() => translation.promise)

    const translationSave = save(field('field', 'Translation'))
    const editedSave = save(field('field', 'User edit'))
    translation.reject(error)
    await Promise.all([translationSave, editedSave])

    expect(log).toHaveBeenCalledWith('Error updating active item: ', error)
    expect(updateField).toHaveBeenCalledTimes(2)
    expect(updateField).toHaveBeenLastCalledWith({
      variables: {
        input: {
          id: 'field',
          updateFieldDto: expect.objectContaining({
            informationText: { is: 'Source text', en: 'User edit' },
          }),
        },
      },
    })
  })
})
