import { useMutation } from '@apollo/client'
import type { FormSystemField, FormSystemScreen } from '@island.is/api/schema'
import { UPDATE_APPLICATION_SETTINGS } from '@island.is/form-system/graphql'
import {
  getHiddenMultisetFieldIds,
  partyScreenName,
} from '@island.is/form-system/shared'
import {
  ApplicationState,
  FieldTypesEnum,
  isFieldRequired,
  m,
  SectionTypes,
} from '@island.is/form-system/ui'
import { Box, Button, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Markdown } from '@island.is/shared/components'
import { useIntl } from 'react-intl'
import { useApplicationContext } from '../../../../context/ApplicationProvider'
import { AnswerBox, CheckboxAnswer, Display } from '../Display/Display'
import { Payment } from '../Payment/Payment'
import { useEffect, useMemo } from 'react'
import { hasError } from '../../../../utils/validation'
import { getVisiblePaymentFields } from '../../../../utils/payment'

interface Props {
  state?: ApplicationState
  externalDataAgreement?: boolean
}

const rowCount = (screen: FormSystemScreen) =>
  screen.isMulti
    ? Math.max(
        1,
        ...(screen.fields ?? [])
          .filter(
            (field) => field?.isPartOfMultiset !== false && !field?.isHidden,
          )
          .map((field) => field?.values?.length ?? 0),
      )
    : 1

const SectionHeading = ({ name }: { name: string }) => (
  <Box
    paddingX={2}
    paddingY={1}
    borderRadius="standard"
    style={{ backgroundColor: '#DCE7F4' }}
  >
    <Text as="h3" variant="h3">
      {name}
    </Text>
  </Box>
)

const ScreenHeading = ({ name, edit }: { name: string; edit?: () => void }) => {
  const { formatMessage } = useIntl()
  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="spaceBetween"
      columnGap={2}
      background="blue100"
      border="standard"
      borderColor="blue200"
      borderRadius="standard"
      paddingY={1}
      paddingX={2}
      marginTop={2}
      marginLeft={[0, 1]}
    >
      <Text as="h4" variant="h4">
        {name}
      </Text>
      {edit && (
        <Box flexShrink={0}>
          <Button
            icon="pencil"
            iconType="filled"
            variant="utility"
            inline
            onClick={edit}
          >
            {formatMessage(m.edit)}
          </Button>
        </Box>
      )}
    </Box>
  )
}

const ScreenAnswers = ({
  screen,
  isParties,
  dependencies,
}: {
  screen: FormSystemScreen
  isParties: boolean
  dependencies: ApplicationState['application']['dependencies']
}) => {
  const fields = (screen.fields ?? []).filter(
    (field): field is FormSystemField => !!field && !field.isHidden,
  )
  const repeated = (field: FormSystemField) =>
    field.fieldType !== FieldTypesEnum.MESSAGE &&
    field.isPartOfMultiset !== false
  const first = screen.isMulti ? fields.findIndex(repeated) : -1
  const renderField = (field: FormSystemField, index?: number) => (
    <Display
      key={field.id}
      field={field}
      isParties={isParties}
      valueIndex={index}
      requiredMissing={
        field.fieldType !== FieldTypesEnum.MESSAGE &&
        isFieldRequired(field) &&
        hasError(field, index ?? 0)
      }
    />
  )
  if (first < 0) return <>{fields.map((field) => renderField(field))}</>

  const repeatedFields = fields.filter(repeated)
  const groups = Array.from({ length: rowCount(screen) }, (_, index) => {
    const hidden = getHiddenMultisetFieldIds(screen, dependencies, index)
    return {
      index,
      items: repeatedFields.filter((field) => !hidden.has(field.id)),
    }
  }).filter(({ items }) => items.length)

  return (
    <>
      {fields.slice(0, first).map((field) => renderField(field))}
      {groups.map(({ index, items }) => {
        const answers = items.map((field) => renderField(field, index))
        return groups.length === 1 ? (
          answers
        ) : (
          <Box
            key={index}
            marginTop={1}
            padding={1}
            border="standard"
            borderColor="blue200"
            borderRadius="large"
          >
            <Text fontWeight="semiBold" variant="small">
              {index + 1}.
            </Text>
            {answers}
          </Box>
        )
      })}
      {fields
        .slice(first)
        .filter((field) => !repeated(field))
        .map((field) => renderField(field))}
    </>
  )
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
        const multisetValueCount = rowCount(screen)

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
      {application.sectionInfo && !premises?.isHidden && (
        <Box marginTop={3}>
          <SectionHeading
            name={premises?.name?.[lang] || formatMessage(m.externalDataHeader)}
          />
          <ScreenHeading name={formatMessage(m.externalDataTitle)} />
          <Box marginLeft={[0, 2]}>
            {sources.map(({ title, description }, index) => (
              <Box key={index} marginTop={2} paddingLeft={1}>
                <Text fontWeight="semiBold">{title}</Text>
                <Markdown>{description ?? ''}</Markdown>
              </Box>
            ))}
            <AnswerBox>
              <Text fontWeight="semiBold">
                {formatMessage(m.externalDataAgreement)}
              </Text>
              <CheckboxAnswer checked={!!agreed} />
            </AnswerBox>
          </Box>
        </Box>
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
        return (
          <Box key={section.id} marginTop={3}>
            {title && <SectionHeading name={title} />}
            {section.screens.map((screen, screenIndex) => {
              if (!screen || screen.isHidden) return null
              const isParties = section.sectionType === SectionTypes.PARTIES
              const name =
                (isParties && partyScreenName(screen.fields, lang)) ||
                screen.name?.[lang] ||
                screen.name?.is
              return (
                <Box key={screen.id}>
                  <ScreenHeading
                    name={name ?? ''}
                    edit={() => handleButtonClick(sectionIndex, screenIndex)}
                  />
                  <Box marginLeft={[0, 2]}>
                    <ScreenAnswers
                      screen={screen}
                      isParties={isParties}
                      dependencies={application.dependencies}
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
