import { useMutation } from '@apollo/client'
import { UPDATE_APPLICATION_SETTINGS } from '@island.is/form-system/graphql'
import { getHiddenMultisetFieldIds } from '@island.is/form-system/shared'
import {
  ApplicationState,
  FieldTypesEnum,
  m,
  SectionTypes,
} from '@island.is/form-system/ui'
import {
  Box,
  Button,
  Divider,
  GridColumn,
  GridContainer,
  GridRow,
  Text,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { useIntl } from 'react-intl'
import { useApplicationContext } from '../../../../context/ApplicationProvider'
import { Display } from '../Display/Display'
import { Payment } from '../Payment/Payment'
import { useEffect, useMemo } from 'react'
import { hasError } from '../../../../utils/validation'
import { getVisiblePaymentFields } from '../../../../utils/payment'

interface Props {
  state?: ApplicationState
}

export const Summary = ({ state }: Props) => {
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
        const multisetValueCount = screen.isMulti
          ? Math.max(
              1,
              ...(screen.fields ?? [])
                .filter(
                  (field) =>
                    field?.isPartOfMultiset !== false && !field?.isHidden,
                )
                .map((field) => field?.values?.length ?? 0),
            )
          : 1

        for (const field of screen.fields ?? []) {
          if (!field || field.isHidden) continue
          if (field.fieldType === FieldTypesEnum.MESSAGE) continue
          if (!field.isRequired) continue

          const valueCount =
            field.fieldType === FieldTypesEnum.FILE &&
            field.values?.some(
              (value) => value?.displayMetadata?.kind === 'item',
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
            if (field.isRequired && hasError(field, valueIndex)) return true
          }
        }
      }
    }

    return false
  }, [state?.sections, state?.application.dependencies])

  useEffect(() => {
    // make state.isValid mean “no required missing”
    dispatch({
      type: 'SET_VALIDITY',
      payload: { isValid: !hasAnyMissingRequired },
    })
  }, [dispatch, hasAnyMissingRequired])

  const displayPayment =
    state?.application.hasPayment !== false &&
    getVisiblePaymentFields(state?.sections).length > 0

  const updateCompleted = useMutation(UPDATE_APPLICATION_SETTINGS)

  const handleButtonClick = (sectionIndex?: number, screenIndex?: number) => {
    dispatch({
      type: 'INDEX_SCREEN',
      payload: {
        screenIndex: screenIndex,
        sectionIndex: sectionIndex,
        updateCompleted,
      },
    })
  }

  const sections = state?.sections?.filter(
    (s) =>
      !s?.isHidden &&
      s.sectionType !== SectionTypes.PAYMENT &&
      s.sectionType !== SectionTypes.COMPLETED &&
      s.sectionType !== SectionTypes.SUMMARY,
  )

  return (
    <Box marginTop={2}>
      <Text fontWeight="light" as="p">
        {formatMessage(m.reviewApplication2)}
      </Text>

      {sections?.map((section, sectionIndex) =>
        section?.screens
          ?.filter((scr) => !scr?.isHidden)
          .map((screen, screenIndex) => {
            const visibleFields =
              screen?.fields?.filter(
                (field): field is NonNullable<typeof field> =>
                  field != null && !field.isHidden,
              ) ?? []
            const answerFields = visibleFields.filter(
              (field) => field.fieldType !== FieldTypesEnum.MESSAGE,
            )

            const firstMultisetFieldIndex = screen?.isMulti
              ? answerFields.findIndex(
                  (field) => field.isPartOfMultiset !== false,
                )
              : -1
            const leadingFields =
              firstMultisetFieldIndex === -1
                ? answerFields
                : answerFields.slice(0, firstMultisetFieldIndex)
            const multisetFields =
              firstMultisetFieldIndex === -1
                ? []
                : answerFields.filter(
                    (field) => field.isPartOfMultiset !== false,
                  )
            const trailingFields =
              firstMultisetFieldIndex === -1
                ? []
                : answerFields
                    .slice(firstMultisetFieldIndex)
                    .filter((field) => field.isPartOfMultiset === false)

            const numberOfItems = screen?.isMulti
              ? Math.max(
                  1,
                  ...visibleFields
                    .filter((field) => field.isPartOfMultiset !== false)
                    .map((field) => field.values?.length ?? 0),
                )
              : 1

            return (
              <Box
                key={screen?.id ?? `screen-${sectionIndex}-${screenIndex}`}
                marginTop={2}
              >
                <Divider />
                <GridContainer>
                  <GridRow>
                    <GridColumn span={['12/12', '10/12']}>
                      <Box marginTop={2}>
                        {section.sectionType === SectionTypes.PARTIES ? (
                          <Text as="h3" variant="h3" fontWeight="semiBold">
                            {screen?.fields?.[0]?.name?.[lang] ??
                              screen?.name?.[lang]}
                          </Text>
                        ) : (
                          <Text as="h3" variant="h3" fontWeight="semiBold">
                            {screen?.name?.[lang] ?? ''}
                          </Text>
                        )}
                      </Box>

                      <Box
                        display={['flex', 'none']}
                        marginTop={2}
                        marginBottom={2}
                        justifyContent={'flexStart'}
                      >
                        <Button
                          icon="pencil"
                          iconType="filled"
                          variant="utility"
                          inline={true}
                          onClick={() => {
                            handleButtonClick(
                              sectionIndex ?? -1,
                              section.sectionType === SectionTypes.PARTIES
                                ? screen?.displayOrder ?? -1
                                : screenIndex ?? -1,
                            )
                          }}
                        >
                          {formatMessage(m.edit)}
                        </Button>
                      </Box>

                      <Box>
                        {leadingFields.map((field, index) => (
                          <Box
                            key={field.id ?? `non-multi-${index}`}
                            marginBottom={1}
                          >
                            <Display
                              field={field}
                              requiredMissing={
                                Boolean(field.isRequired) && hasError(field, 0)
                              }
                            />
                          </Box>
                        ))}

                        {Array.from({ length: numberOfItems }).map(
                          (_, itemIndex) => (
                            <Box
                              key={`multiset-group-${
                                screen?.id ?? `screen-${sectionIndex}`
                              }-${itemIndex}`}
                            >
                              {numberOfItems > 1 && (
                                <Text
                                  as="p"
                                  fontWeight="semiBold"
                                  lineHeight="xs"
                                >{`${itemIndex + 1}.`}</Text>
                              )}

                              {multisetFields
                                .filter(
                                  (field) =>
                                    (field.values?.[itemIndex] ||
                                      field.isRequired) &&
                                    !getHiddenMultisetFieldIds(
                                      screen ?? {},
                                      state?.application.dependencies,
                                      itemIndex,
                                    ).has(field.id),
                                )
                                .map((field) => {
                                  const key = `${
                                    field.id ?? 'field'
                                  }-${itemIndex}`

                                  const content = (
                                    <Display
                                      field={field}
                                      valueIndex={itemIndex}
                                      requiredMissing={
                                        Boolean(field.isRequired) &&
                                        hasError(field, itemIndex)
                                      }
                                    />
                                  )

                                  return <Box key={key}>{content}</Box>
                                })}
                            </Box>
                          ),
                        )}
                        {trailingFields.map((field) => (
                          <Box key={field.id} marginBottom={1}>
                            <Display
                              field={field}
                              requiredMissing={
                                Boolean(field.isRequired) && hasError(field, 0)
                              }
                            />
                          </Box>
                        ))}
                      </Box>
                    </GridColumn>

                    <GridColumn span={['12/12', '2/12']}>
                      <Box
                        display={['none', 'flex']}
                        marginTop={4}
                        justifyContent={'flexEnd'}
                      >
                        <Button
                          icon="pencil"
                          iconType="filled"
                          variant="utility"
                          inline={true}
                          onClick={() => {
                            handleButtonClick(
                              sectionIndex ?? -1,
                              section.sectionType === SectionTypes.PARTIES
                                ? screen?.displayOrder ?? -1
                                : screenIndex ?? -1,
                            )
                          }}
                        >
                          {formatMessage(m.edit)}
                        </Button>
                      </Box>
                    </GridColumn>
                  </GridRow>
                </GridContainer>
              </Box>
            )
          }),
      )}
      {displayPayment && <Payment />}
    </Box>
  )
}
