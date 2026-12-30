import { useMutation } from '@apollo/client'
import { UPDATE_APPLICATION_SETTINGS } from '@island.is/form-system/graphql'
import {
  getHiddenMultisetFieldIds,
  partyScreenName,
  RegistrationParticipantStatus,
} from '@island.is/form-system/shared'
import {
  ApplicationState,
  FieldTypesEnum,
  isFieldRequired,
  m,
  SectionTypes,
  SummaryExternalData,
  SummaryScreenAnswers,
  SummaryScreenHeading,
  SummarySectionHeading,
  summaryRowCount,
} from '@island.is/form-system/ui'
import { AlertMessage, Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useIntl } from 'react-intl'
import { useApplicationContext } from '../../../../context/ApplicationProvider'
import { Payment } from '../Payment/Payment'
import { useEffect, useMemo } from 'react'
import { hasError } from '../../../../utils/validation'
import { getVisiblePaymentFields } from '../../../../utils/payment'

interface Props {
  state?: ApplicationState
  externalDataAgreement?: boolean
}

export const Summary = ({ state, externalDataAgreement }: Props) => {
  const { formatMessage } = useIntl()
  const { lang } = useLocale()
  const { dispatch } = useApplicationContext()

  const hasAnyMissingRequired = useMemo(() => {
    if (!state?.sections) return false

    for (const section of state.sections) {
      if (!section || section.isHidden) continue
      if (section.sectionType === SectionTypes.COMPLETED) continue

      for (const screen of section.screens ?? []) {
        if (!screen || screen.isHidden) continue
        const multisetValueCount = summaryRowCount(screen)

        for (const field of screen.fields ?? []) {
          if (!field || field.isHidden) continue
          if (field.fieldType === FieldTypesEnum.MESSAGE) continue
          if (!isFieldRequired(field)) continue

          const valueCount = field.values?.some(
            (value) => value?.displayMetadata != null,
          )
            ? field.values.length
            : field.isPartOfMultiset === false
            ? 1
            : Math.max(multisetValueCount, field.values?.length ?? 0)

          for (let valueIndex = 0; valueIndex < valueCount; valueIndex++) {
            if (
              getHiddenMultisetFieldIds(
                screen,
                state.application.dependencies,
                valueIndex,
              ).has(field.id)
            )
              continue
            if (hasError(field, valueIndex)) return true
          }
        }
      }
    }

    return false
  }, [state?.sections, state?.application.dependencies])

  // Expired registration reservations have to be renewed before submitting
  const hasExpiredRegistration = useMemo(
    () =>
      (state?.sections ?? []).some(
        (section) =>
          section &&
          !section.isHidden &&
          section.screens?.some(
            (screen) =>
              screen &&
              !screen.isHidden &&
              screen.fields?.some(
                (field) =>
                  field?.fieldType === FieldTypesEnum.REGISTRATION &&
                  !field.isHidden &&
                  field.values?.some(
                    (value) =>
                      value?.json?.status ===
                      RegistrationParticipantStatus.CANCELLED,
                  ),
              ),
          ),
      ),
    [state?.sections],
  )

  useEffect(() => {
    // make state.isValid mean “no required missing”
    dispatch({
      type: 'SET_VALIDITY',
      payload: { isValid: !hasAnyMissingRequired && !hasExpiredRegistration },
    })
  }, [dispatch, hasAnyMissingRequired, hasExpiredRegistration])

  const displayPayment =
    state?.application.hasPayment !== false &&
    getVisiblePaymentFields(state?.sections).length > 0

  const updateCompleted = useMutation(UPDATE_APPLICATION_SETTINGS)

  const handleButtonClick = (sectionIndex: number, screenIndex: number) => {
    dispatch({
      type: 'INDEX_SCREEN',
      payload: {
        screenIndex,
        sectionIndex,
        updateCompleted,
      },
    })
  }

  if (!state) return null
  const { application, sections } = state
  const premises = sections.find(
    (section) => section.sectionType === SectionTypes.PREMISES,
  )
  const agreed = externalDataAgreement ?? premises?.isCompleted
  const sources = [
    {
      title: formatMessage(m.icelandicRegistryTitle),
      description: formatMessage(m.icelandicRegistryDescription),
    },
    {
      title: formatMessage(m.myPagesTitle),
      description: formatMessage(m.myPagesDescription),
    },
    ...(application.sectionInfo?.additionalPremises ?? []).map((source) => ({
      title: source.title[lang],
      description: source.description[lang],
    })),
  ]

  return (
    <Box marginTop={2} style={{ overflowWrap: 'anywhere' }}>
      <Text fontWeight="light">{formatMessage(m.reviewApplication2)}</Text>
      {hasExpiredRegistration && (
        <Box marginTop={2}>
          <AlertMessage
            type="warning"
            message={formatMessage(m.registrationReservationExpiredSummary)}
          />
        </Box>
      )}
      {application.sectionInfo && !premises?.isHidden && (
        <SummaryExternalData
          name={premises?.name?.[lang]}
          sources={sources}
          agreed={!!agreed}
        />
      )}
      {sections.map((section, sectionIndex) => {
        if (
          section.isHidden ||
          section.sectionType === SectionTypes.PREMISES ||
          section.sectionType === SectionTypes.PAYMENT ||
          section.sectionType === SectionTypes.COMPLETED ||
          section.sectionType === SectionTypes.SUMMARY ||
          !section.screens?.some((screen) => screen && !screen.isHidden)
        )
          return null
        const title = section.name?.[lang] || section.name?.is
        const firstScreenIndex = section.screens.findIndex(
          (screen) => screen && !screen.isHidden,
        )
        return (
          <Box key={section.id} marginTop={3}>
            {title && <SummarySectionHeading name={title} />}
            {section.screens.map((screen, screenIndex) => {
              if (!screen || screen.isHidden) return null
              const isParties = section.sectionType === SectionTypes.PARTIES
              const name =
                (isParties && partyScreenName(screen.fields, lang)) ||
                screen.name?.[lang] ||
                screen.name?.is
              return (
                <Box key={screen.id}>
                  <SummaryScreenHeading
                    name={name ?? ''}
                    edit={() => handleButtonClick(sectionIndex, screenIndex)}
                    marginTop={
                      title && screenIndex === firstScreenIndex ? 1 : 2
                    }
                  />
                  <Box marginLeft={[0, 2]}>
                    <SummaryScreenAnswers
                      screen={screen}
                      isParties={isParties}
                      dependencies={application.dependencies}
                      isMissing={(field, index) =>
                        isFieldRequired(field) && hasError(field, index)
                      }
                    />
                  </Box>
                </Box>
              )
            })}
          </Box>
        )
      })}
      {displayPayment && <Payment />}
      {application.id && (
        <Text variant="small" color="dark400" marginTop={3}>
          {formatMessage(m.number)}: {application.id}
        </Text>
      )}
    </Box>
  )
}
