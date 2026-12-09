import { useLazyQuery, useMutation } from '@apollo/client'
import {
  FormSystemField,
  FormSystemScreen,
  FormSystemSection,
  PaymentCatalogItem,
} from '@island.is/api/schema'
import { NotificationCommands } from '@island.is/form-system/enums'
import {
  CREATE_PAYMENT,
  GET_PAYMENT_CATALOG,
  NOTIFY_EXTERNAL_SERVICE,
  SAVE_SCREEN,
  SUBMIT_APPLICATION,
  UPDATE_APPLICATION_SETTINGS,
  removeTypename,
} from '@island.is/form-system/graphql'
import {
  FieldTypesEnum,
  SectionTypes,
  getValue,
  m,
} from '@island.is/form-system/ui'
import { Box, Button, GridColumn } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useFormContext } from 'react-hook-form'
import { useApplicationContext } from '../../context/ApplicationProvider'
import { getPaymentFlow, getVisiblePaymentFields } from '../../utils/payment'
import * as styles from './Footer.css'

const emptyScreenError = {
  hasError: false,
  title: { is: '', en: '' },
  message: { is: '', en: '' },
}

const saveScreenError = {
  hasError: true,
  title: { is: 'Ekki tókst að vista', en: 'Could not save' },
  message: {
    is: 'Villa kom upp við að vista umsóknina. Vinsamlegast reyndu aftur.',
    en: 'An error occurred while saving the application. Please try again.',
  },
}

const submitApplicationError = {
  hasError: true,
  title: { is: 'Ekki tókst að senda umsókn', en: 'Could not submit' },
  message: {
    is: 'Villa kom upp við að senda umsóknina. Vinsamlegast reyndu aftur.',
    en: 'An error occurred while submitting the application. Please try again.',
  },
}

const paymentCatalogError = {
  hasError: true,
  title: {
    is: 'Ekki tókst að sækja greiðsluupplýsingar',
    en: 'Could not fetch payment information',
  },
  message: {
    is: 'Villa kom upp við að sækja greiðsluupplýsingar. Vinsamlegast reyndu aftur.',
    en: 'An error occurred while fetching payment information. Please try again.',
  },
}

const toScreenInput = (
  screen: FormSystemScreen,
  stripLists = false,
): FormSystemScreen => ({
  ...screen,
  fields: screen.fields?.map(
    (field) =>
      field && {
        ...field,
        ...(stripLists && { list: undefined }),
        values: field.values?.map((value) => {
          if (!value) return null
          const { displayMetadata, ...input } = value
          return input
        }),
      },
  ),
})

const toSectionInputs = (sections: FormSystemSection[]): FormSystemSection[] =>
  sections.map((section) => ({
    ...section,
    screens: section.screens?.map((screen) =>
      screen ? toScreenInput(screen, true) : screen,
    ),
  }))

interface Props {
  externalDataAgreement: boolean
  isValidateEligibilityError: boolean
  isPopulating?: boolean
  hasPopulationError?: boolean
  onConfirmPremises?: () => Promise<boolean>
}

export const Footer = ({
  externalDataAgreement,
  isValidateEligibilityError,
  isPopulating = false,
  hasPopulationError = false,
  onConfirmPremises,
}: Props) => {
  const { state, dispatch } = useApplicationContext()
  const { formatMessage, lang } = useLocale()
  const { trigger } = useFormContext()
  const { currentSection } = state
  const currentSectionType = currentSection?.data?.sectionType
  const isUploading = (state.pendingUploads ?? 0) > 0
  const isFieldLoading = (state.loadingFieldIds?.length ?? 0) > 0

  const submitScreen = useMutation(SAVE_SCREEN)
  const updateDependencies = useMutation(UPDATE_APPLICATION_SETTINGS)
  const saveLoading = submitScreen[1].loading || updateDependencies[1].loading
  const [notifyExternal, { loading: notifyLoading }] = useMutation(
    NOTIFY_EXTERNAL_SERVICE,
  )
  const [createPayment, { loading: paymentLoading }] =
    useMutation(CREATE_PAYMENT)
  const [getPaymentCatalog, { loading: paymentCatalogLoading }] = useLazyQuery(
    GET_PAYMENT_CATALOG,
    {
      fetchPolicy: 'network-only',
    },
  )
  const isPaymentLoading = paymentLoading || paymentCatalogLoading

  const [submitApplication, { loading: submitLoading }] = useMutation(
    SUBMIT_APPLICATION,
    {
      errorPolicy: 'none',
    },
  )

  const validate = async () => trigger()

  const { shouldShowPay, onSubmit } = getPaymentFlow(state)

  const isCompletedSection = currentSectionType === SectionTypes.COMPLETED

  const continueButtonText =
    state.currentSection.index === 0
      ? formatMessage(m.externalDataConfirmation)
      : onSubmit
      ? formatMessage(m.submitApplication2)
      : isCompletedSection
      ? formatMessage(m.openMyPages)
      : formatMessage(m.continue)

  const enableContinueButton =
    state.currentSection.index === 0 ? externalDataAgreement : true

  const hasVisibleApplicantBeforeCurrentScreen = (): boolean => {
    const screens = currentSection?.data?.screens
    const currentIndex = state.currentScreen?.index
    if (!Array.isArray(screens) || currentIndex == null) return false
    for (let i = Number(currentIndex) - 1; i >= 0; i--) {
      const screen = screens[i]
      if (screen && screen.isHidden === false) {
        return true
      }
    }
    return false
  }

  const showBackButton =
    (currentSectionType !== SectionTypes.COMPLETED &&
      currentSectionType !== SectionTypes.PREMISES &&
      currentSectionType !== SectionTypes.PARTIES) ||
    (currentSectionType === SectionTypes.PARTIES &&
      hasVisibleApplicantBeforeCurrentScreen())

  const increment = () => {
    dispatch({
      type: 'INCREMENT',
    })
  }

  const updateCurrentDependencies = async () => {
    if (currentSectionType !== SectionTypes.INPUT) return true

    try {
      await updateDependencies[0]({
        variables: {
          input: {
            id: state.application.id,
            updateApplicationDto: {
              dependencies: state.application.dependencies,
            },
          },
        },
      })
      return true
    } catch (error) {
      console.error('Error updating application dependencies:', error)
      dispatch({
        type: 'SAVE_FAILED',
        payload: { screenError: saveScreenError },
      })
      return false
    }
  }

  const saveCurrentScreen = async (increment?: boolean) => {
    try {
      await submitScreen[0]({
        variables: {
          input: {
            submitScreenDto: {
              applicationId: state.application.id,
              screenId: state.currentScreen?.data?.id,
              sectionId: state.currentSection.data.id,
              increment,
              sections: toSectionInputs(removeTypename(state.sections)),
            },
          },
        },
      })

      dispatch({
        type: 'CLEAR_SCREEN_ERROR',
        payload: { screenError: emptyScreenError },
      })
      return true
    } catch (error) {
      console.error('Error saving application:', error)
      dispatch({
        type: 'SAVE_FAILED',
        payload: { screenError: saveScreenError },
      })
      return false
    }
  }

  const continueApplication = async () => {
    const isValid = await validate()
    dispatch({ type: 'SET_VALIDITY', payload: { isValid } })

    const allowProceed = Boolean(state.application.allowProceedOnValidationFail)
    const isParties = currentSectionType === SectionTypes.PARTIES
    if (!isValid && (isParties || !allowProceed)) return
    if ((state.errors?.length ?? 0) > 0) return

    if (
      currentSectionType === SectionTypes.PREMISES &&
      onConfirmPremises &&
      !(await onConfirmPremises())
    ) {
      return
    }

    if (shouldShowPay) {
      const performingOrganizationID =
        state.application.organizationNationalId ?? ''
      let paymentCatalogItems: PaymentCatalogItem[] = []
      try {
        const { data } = await getPaymentCatalog({
          variables: {
            input: {
              performingOrganizationID,
            },
          },
        })
        paymentCatalogItems = data?.paymentCatalog?.items ?? []
      } catch (error) {
        console.error('Error fetching payment catalog:', error)
        dispatch({
          type: 'SAVE_FAILED',
          payload: { screenError: paymentCatalogError },
        })
        return
      }
      const chargeItems: {
        performingOrgID: string
        chargeType: string
        chargeItemCode: string
        chargeItemName: string
        priceAmount: number
        quantity?: number
      }[] = []
      const paymentQuantityFields: FormSystemField[] = []
      state.sections?.forEach((section) => {
        section?.screens?.forEach((screen) => {
          screen?.fields?.forEach((field) => {
            if (
              field?.fieldType === FieldTypesEnum.PAYMENT_QUANTITY &&
              field?.isHidden === false
            ) {
              paymentQuantityFields.push(field)
            }
          })
        })
      })

      const visiblePaymentFields = getVisiblePaymentFields(state.sections)

      const hasUnresolvedPaymentField = visiblePaymentFields.some((field) => {
        const code = field?.fieldSettings?.chargeItemCode

        return (
          !code ||
          !paymentCatalogItems.some(
            (item: PaymentCatalogItem) => item.chargeItemCode === code,
          )
        )
      })

      if (hasUnresolvedPaymentField) {
        dispatch({
          type: 'SAVE_FAILED',
          payload: { screenError: paymentCatalogError },
        })
        return
      }

      visiblePaymentFields.forEach((field) => {
        const code = field?.fieldSettings?.chargeItemCode
        const paymentCatalogItem = paymentCatalogItems.find(
          (item: PaymentCatalogItem) => item.chargeItemCode === code,
        )
        if (!code || !paymentCatalogItem) return

        let quantity: number | undefined = 1
        if (field?.fieldSettings?.paymentQuantityId) {
          const quantityField = paymentQuantityFields.find(
            (paymentQuantityField) =>
              paymentQuantityField.id ===
              field.fieldSettings?.paymentQuantityId,
          )
          if (quantityField) {
            quantity = getValue(quantityField, 'number')
          }
        }
        chargeItems.push({
          performingOrgID: paymentCatalogItem.performingOrgID,
          chargeType: paymentCatalogItem.chargeType,
          chargeItemCode: code,
          chargeItemName: paymentCatalogItem.chargeItemName,
          priceAmount: Number(paymentCatalogItem.priceAmount),
          quantity,
        })
      })
      const { data } = await createPayment({
        variables: {
          input: {
            applicationId: state.application.id,
            createChargeRequestDto: {
              performingOrganizationID,
              chargeItems,
              locale: lang,
            },
          },
        },
      })
      if (data?.createFormSystemPayment?.paymentUrl) {
        window.location.href = data.createFormSystemPayment.paymentUrl
      }
      return
    }

    if (
      !onSubmit &&
      state.currentScreen?.data?.shouldValidate &&
      state.application.submissionServiceUrl !== 'zendesk'
    ) {
      try {
        const { data } = await notifyExternal({
          variables: {
            input: {
              applicationId: state.application.id,
              nationalId: '',
              actorNationalId: '',
              organizationNationalId:
                state.application.organizationNationalId ?? '',
              slug: state.application.slug,
              isTest: state.application.isTest,
              command: NotificationCommands.VALIDATE,
              screenDto: toScreenInput(
                removeTypename(state.currentScreen.data),
              ),
            },
          },
        })

        const updatedScreen = removeTypename(
          data?.notifyFormSystemExternalSystem?.screen,
        )

        dispatch({
          type: 'EXTERNAL_SERVICE_NOTIFICATION',
          payload: {
            screen: updatedScreen,
          },
        })
        if (updatedScreen?.screenError?.hasError) {
          return
        }
      } catch (error) {
        console.error('Error notifying external service:', error)
        return
      }
    }

    if (!onSubmit) {
      const saved = await saveCurrentScreen(true)
      if (saved) {
        increment()
        await updateCurrentDependencies()
      }
      return
    }
    try {
      const saved = await saveCurrentScreen()
      if (!saved) return

      const updatedDependencies = await updateCurrentDependencies()
      if (!updatedDependencies) return

      const { data } = await submitApplication({
        variables: { input: { id: state.application.id, locale: lang } },
      })
      if (data?.submitFormSystemApplication?.submissionFailed) {
        dispatch({
          type: 'SUBMITTED',
          payload: {
            submitted: false,
            screenError: data?.submitFormSystemApplication?.validationError,
          },
        })
        return
      }

      increment()
      dispatch({
        type: 'SUBMITTED',
        payload: {
          submitted: true,
          screenError: emptyScreenError,
        },
      })

      await saveCurrentScreen(true)
    } catch (error) {
      console.error('Error submitting application', error)
      dispatch({
        type: 'SAVE_FAILED',
        payload: { screenError: submitApplicationError },
      })
    }
  }

  const handleIncrement = async () => {
    if (
      isPaymentLoading ||
      isUploading ||
      isFieldLoading ||
      isPopulating ||
      hasPopulationError
    )
      return
    if (isCompletedSection) {
      window.open('/minarsidur', '_blank', 'noopener,noreferrer')
      return
    }
    if (dispatch({ type: 'START_NAVIGATION' }) === false) return

    try {
      await continueApplication()
    } finally {
      dispatch({ type: 'FINISH_NAVIGATION' })
    }
  }

  const handleDecrement = async () => {
    if (isUploading || isPopulating) return
    if (dispatch({ type: 'START_NAVIGATION' }) === false) return

    try {
      const saved = await saveCurrentScreen(false)
      if (!saved) return

      dispatch({
        type: 'DECREMENT',
      })

      await updateCurrentDependencies()
    } finally {
      dispatch({ type: 'FINISH_NAVIGATION' })
    }
  }

  return (
    <Box marginTop={7} className={styles.buttonContainer}>
      <GridColumn
        span={['12/12', '12/12', '10/12', '7/9']}
        offset={['0', '0', '1/12', '1/9']}
      >
        <Box
          display="flex"
          flexDirection="rowReverse"
          alignItems="center"
          justifyContent="spaceBetween"
          paddingTop={[1, 4]}
        >
          <Box display="inlineFlex" padding={2} paddingRight="none">
            <Button
              icon="arrowForward"
              onClick={handleIncrement}
              disabled={
                isUploading ||
                isFieldLoading ||
                isPopulating ||
                hasPopulationError ||
                state.isNavigating ||
                !enableContinueButton ||
                isValidateEligibilityError ||
                isPaymentLoading ||
                submitLoading ||
                saveLoading ||
                notifyLoading ||
                (onSubmit && state.isValid === false)
              }
              loading={submitLoading || notifyLoading || isPaymentLoading}
            >
              {shouldShowPay ? formatMessage(m.pay) : continueButtonText}
            </Button>
          </Box>
          {showBackButton && (
            <Box display="inlineFlex" padding={2} paddingLeft="none">
              <Button
                preTextIcon="arrowBack"
                variant="ghost"
                onClick={handleDecrement}
                disabled={
                  isUploading ||
                  isPopulating ||
                  state.isNavigating ||
                  submitLoading ||
                  notifyLoading ||
                  isPaymentLoading ||
                  saveLoading
                }
              >
                {formatMessage(m.back)}
              </Button>
            </Box>
          )}
        </Box>
      </GridColumn>
    </Box>
  )
}
