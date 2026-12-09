/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  ApolloCache,
  DefaultContext,
  MutationFunctionOptions,
  OperationVariables,
} from '@apollo/client'
import { FormSystemForm } from '@island.is/api/schema'
import { UpdateFormResponse } from '@island.is/form-system/shared'
import { ControlState } from '../../hooks/controlReducer'
import { ItemSaveQueue } from './updateActiveItem'

export const updateFormFn = async (
  control: ControlState,
  updateForm: (
    options?:
      | MutationFunctionOptions<
          any,
          OperationVariables,
          DefaultContext,
          ApolloCache<any>
        >
      | undefined,
  ) => Promise<any>,
  updatedForm?: FormSystemForm,
  userName?: string,
  saveQueue?: ItemSaveQueue,
): Promise<UpdateFormResponse> => {
  const newForm = updatedForm ? updatedForm : control.form
  const persist = async (): Promise<UpdateFormResponse> => {
    try {
      const response = await updateForm({
        variables: {
          input: {
            id: control.form.id,
            updateFormDto: {
              organizationId: newForm.organizationId,
              name: newForm.name,
              organizationDisplayName: {
                is: newForm.organizationDisplayName?.is ?? '',
                en: newForm.organizationDisplayName?.en ?? '',
              },
              slug: newForm.slug,
              invalidationDate: newForm.invalidationDate,
              isTranslated: newForm.isTranslated,
              draftDaysToLive: newForm.draftDaysToLive,
              submissionDaysToLive: newForm.submissionDaysToLive,
              allowProceedOnValidationFail:
                newForm.allowProceedOnValidationFail,
              isInaccessible: newForm.isInaccessible,
              validateEligibility: newForm.validateEligibility,
              enableApplicationPdfDownload:
                newForm.enableApplicationPdfDownload,
              hasPayment: newForm.hasPayment,
              zendeskInternal: newForm.zendeskInternal,
              useValidate: newForm.useValidate,
              submissionServiceUrl: newForm.submissionServiceUrl,
              zendeskBrandId:
                newForm.organizationZendeskInstance?.zendeskBrandId ?? '',
              hasSummaryScreen: newForm.hasSummaryScreen,
              sectionInfo: {
                title: {
                  is: newForm.sectionInfo?.title?.is ?? '',
                  en: newForm.sectionInfo?.title?.en ?? '',
                },
                confirmationHeader: {
                  is: newForm.sectionInfo?.confirmationHeader?.is ?? '',
                  en: newForm.sectionInfo?.confirmationHeader?.en ?? '',
                },
                confirmationText: {
                  is: newForm.sectionInfo?.confirmationText?.is ?? '',
                  en: newForm.sectionInfo?.confirmationText?.en ?? '',
                },
                additionalInfo:
                  newForm.sectionInfo?.additionalInfo?.map((info) => ({
                    is: info?.is ?? '',
                    en: info?.en ?? '',
                  })) ?? [],
                additionalPremises:
                  newForm.sectionInfo?.additionalPremises?.map((premise) => ({
                    title: {
                      is: premise?.title?.is ?? '',
                      en: premise?.title?.en ?? '',
                    },
                    description: {
                      is: premise?.description?.is ?? '',
                      en: premise?.description?.en ?? '',
                    },
                  })) ?? [],
              },
              dependencies: newForm.dependencies ?? [],
              lastModifiedBy: userName,
            },
          },
        },
      })
      return response.data.updateFormSystemForm as UpdateFormResponse
    } catch (err) {
      console.error('Error updating form:', err.message)
      throw err
    }
  }
  if (!saveQueue) return persist()

  const pendingItemSaves = [...saveQueue.pending.values()]
  const previousFormSave = saveQueue.formSave
  const formSave = (async () => {
    // Earlier form failures must not block later edits; item-save failures do.
    const [results] = await Promise.all([
      Promise.allSettled(pendingItemSaves),
      Promise.allSettled([previousFormSave]),
    ])
    const failure = results.find((result) => result.status === 'rejected')
    if (failure?.status === 'rejected') throw failure.reason

    const response = await persist()
    if (response.updateSuccess !== false) {
      saveQueue.submissionServiceUrl = newForm.submissionServiceUrl
    }
    return response
  })()
  saveQueue.formSave = formSave
  try {
    return await formSave
  } finally {
    if (saveQueue.formSave === formSave) {
      delete saveQueue.formSave
    }
  }
}
