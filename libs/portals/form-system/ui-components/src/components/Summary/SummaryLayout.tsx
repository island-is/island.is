import type {
  FormSystemDependency,
  FormSystemField,
  FormSystemScreen,
} from '@island.is/api/schema'
import { getHiddenMultisetFieldIds } from '@island.is/form-system/shared'
import { Box, Button, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { FieldTypesEnum } from '../../lib/enums'
import { m } from '../../lib/messages'
import { PremiseDescription } from '../PremiseDescription/PremiseDescription'
import { AnswerBox, CheckboxAnswer, SummaryDisplay } from './SummaryDisplay'

export const summaryRowCount = (screen: FormSystemScreen) =>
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

export const SummarySectionHeading = ({ name }: { name: string }) => (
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

export const SummaryScreenHeading = ({
  name,
  edit,
  marginTop = 2,
}: {
  name: string
  edit?: () => void
  marginTop?: 1 | 2
}) => {
  const { formatMessage } = useLocale()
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
      marginTop={marginTop}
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

export const SummaryScreenAnswers = ({
  screen,
  isParties,
  dependencies,
  isMissing,
  applicantLabelsOnly,
}: {
  screen: FormSystemScreen
  isParties: boolean
  dependencies?: readonly (FormSystemDependency | null)[] | null
  isMissing: (field: FormSystemField, valueIndex: number) => boolean
  applicantLabelsOnly?: boolean
}) => {
  const fields = (screen.fields ?? []).filter(
    (field): field is FormSystemField => !!field && !field.isHidden,
  )
  const repeated = (field: FormSystemField) =>
    field.fieldType !== FieldTypesEnum.MESSAGE &&
    field.isPartOfMultiset !== false
  const first = screen.isMulti ? fields.findIndex(repeated) : -1
  const renderField = (field: FormSystemField, index?: number) => (
    <SummaryDisplay
      key={field.id}
      field={field}
      isParties={isParties}
      valueIndex={index}
      applicantLabelsOnly={applicantLabelsOnly}
      isRowMissing={(valueIndex) => isMissing(field, valueIndex)}
      requiredMissing={
        field.fieldType !== FieldTypesEnum.MESSAGE &&
        isMissing(field, index ?? 0)
      }
    />
  )
  if (first < 0) return <>{fields.map((field) => renderField(field))}</>

  const repeatedFields = fields.filter(repeated)
  const groups = Array.from({ length: summaryRowCount(screen) }, (_, index) => {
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

export const SummaryExternalData = ({
  name,
  sources,
  agreed,
}: {
  name?: string | null
  sources: { title?: string | null; description?: string | null }[]
  agreed: boolean
}) => {
  const { formatMessage } = useLocale()
  return (
    <Box marginTop={3}>
      <SummarySectionHeading
        name={name || formatMessage(m.externalDataHeader)}
      />
      <SummaryScreenHeading
        name={formatMessage(m.externalDataTitle)}
        marginTop={1}
      />
      <Box marginLeft={[0, 2]}>
        {sources.map(({ title, description }, index) => (
          <Box key={index} marginTop={2} paddingLeft={1}>
            <Text fontWeight="semiBold">{title}</Text>
            <PremiseDescription>{description ?? ''}</PremiseDescription>
          </Box>
        ))}
        <AnswerBox>
          <Text fontWeight="semiBold">
            {formatMessage(m.externalDataAgreement)}
          </Text>
          <CheckboxAnswer checked={agreed} />
        </AnswerBox>
      </Box>
    </Box>
  )
}
