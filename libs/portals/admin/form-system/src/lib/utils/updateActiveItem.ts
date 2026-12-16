/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  ApolloCache,
  DefaultContext,
  MutationTuple,
  OperationVariables,
} from '@apollo/client'
import {
  FormSystemField,
  FormSystemForm,
  FormSystemScreen,
  FormSystemSection,
} from '@island.is/api/schema'
import { ActiveItem } from './interfaces'
import { UpdateFormResponse } from '@island.is/form-system/shared'
import omit from 'lodash/omit'

export interface ItemSaveQueue {
  pending: Map<string, Promise<void>>
  formSave?: Promise<UpdateFormResponse>
  submissionServiceUrl: FormSystemForm['submissionServiceUrl']
}

export const queueItemSaveFn = async (
  id: string,
  save: () => Promise<void>,
  saveQueue: ItemSaveQueue,
) => {
  const previousSave = saveQueue.pending.get(id)
  const queuedSave =
    previousSave || saveQueue.formSave
      ? Promise.allSettled([previousSave, saveQueue.formSave]).then(save)
      : save()
  saveQueue.pending.set(id, queuedSave)
  try {
    await queuedSave
  } finally {
    if (saveQueue.pending.get(id) === queuedSave) {
      saveQueue.pending.delete(id)
    }
  }
}

export const updateActiveItemFn = async (
  activeItem: ActiveItem,
  sectionMutation: MutationTuple<
    any,
    OperationVariables,
    DefaultContext,
    ApolloCache<any>
  >,
  screenMutation: MutationTuple<
    any,
    OperationVariables,
    DefaultContext,
    ApolloCache<any>
  >,
  fieldMutation: MutationTuple<
    any,
    OperationVariables,
    DefaultContext,
    ApolloCache<any>
  >,
  saveQueue: ItemSaveQueue,
  currentActiveItem?: ActiveItem,
) => {
  const { type } = currentActiveItem ? currentActiveItem : activeItem
  const [updateSection] = sectionMutation
  const [updateScreen] = screenMutation
  const [updateField] = fieldMutation
  try {
    if (type === 'Section') {
      const { id, name, waitingText } = currentActiveItem
        ? (currentActiveItem.data as FormSystemSection)
        : (activeItem.data as FormSystemSection)
      updateSection({
        variables: {
          input: {
            id,
            updateSectionDto: {
              name,
              waitingText,
            },
          },
        },
      })
    } else if (type === 'Screen') {
      const {
        id,
        identifier,
        name,
        multiMax,
        isMulti,
        shouldValidate,
        inputFieldIds,
      } = currentActiveItem
        ? (currentActiveItem.data as FormSystemScreen)
        : (activeItem.data as FormSystemScreen)
      await queueItemSaveFn(
        id,
        async () => {
          await updateScreen({
            variables: {
              input: {
                id,
                updateScreenDto: {
                  identifier,
                  name,
                  multiMax: multiMax ? multiMax : 0,
                  isMulti: isMulti ? isMulti : false,
                  shouldValidate:
                    saveQueue.submissionServiceUrl !== 'zendesk' &&
                    !!shouldValidate,
                  inputFieldIds:
                    saveQueue.submissionServiceUrl === 'zendesk'
                      ? []
                      : inputFieldIds,
                },
              },
            },
          })
        },
        saveQueue,
      )
    } else if (type === 'Field') {
      const {
        id,
        identifier,
        name,
        informationText,
        tooltip,
        isPartOfMultiset,
        fieldSettings,
        fieldType,
        isRequired,
        isHidden,
      } = currentActiveItem
        ? (currentActiveItem.data as FormSystemField)
        : (activeItem.data as FormSystemField)
      const save = async () => {
        await updateField({
          variables: {
            input: {
              id: id,
              updateFieldDto: {
                identifier,
                name,
                informationText,
                tooltip,
                isPartOfMultiset,
                fieldSettings:
                  saveQueue.submissionServiceUrl === 'zendesk' && fieldSettings
                    ? omit(fieldSettings, [
                        'shouldPopulate',
                        'inputFieldIds',
                        'isReadonly',
                      ])
                    : saveQueue.submissionServiceUrl?.trim() && fieldSettings
                    ? omit(fieldSettings, [
                        'zendeskIsCustomField',
                        'zendeskCustomFieldId',
                      ])
                    : fieldSettings,
                fieldType,
                isRequired: isRequired ? isRequired : false,
                isHidden: isHidden ? isHidden : false,
              },
            },
          },
        })
      }
      await queueItemSaveFn(id, save, saveQueue)
    }
  } catch (e) {
    if (e.GraphQLError) {
      console.error('GraphQL errors:', e.graphQLErrors)
    }
    console.error('Error updating active item: ', e)
  }
}
