import React, { FC } from 'react'
import { useFormContext } from 'react-hook-form'
import { getValueViaPath, NO, YES } from '@island.is/application/core'
import type { CustomField, FieldBaseProps } from '@island.is/application/types'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { RadioController } from '@island.is/shared/form-fields'
import { m } from '../../lib/messages'
import {
  declarationScreenAsksForHealthCertificate,
  shouldClearHealthCertificate,
} from '../../lib/health'

interface Props extends FieldBaseProps {
  field: CustomField
}

// One yes/no question, as in the driving-license template's HealthDeclaration.
export const HealthDeclaration: FC<React.PropsWithChildren<Props>> = ({
  field,
  application,
  error,
}) => {
  const { formatMessage } = useLocale()
  const { setValue, getValues } = useFormContext()
  const id = field.id as string
  const { label, first } = field.props as {
    label: Parameters<typeof formatMessage>[0]
    first?: boolean
  }

  // An empty upload that a "no" hides could not show its error. The answer
  // just selected is not in the form values yet.
  const clearEmptyHealthCertificate = (value: string) => {
    const formValues = getValues()
    const currentAnswers = {
      ...formValues,
      healthDeclaration: {
        ...formValues.healthDeclaration,
        [id.replace('healthDeclaration.', '')]: value,
      },
    }
    const showsUpload = declarationScreenAsksForHealthCertificate(
      currentAnswers,
      application.externalData,
    )
    if (shouldClearHealthCertificate(currentAnswers, showsUpload)) {
      setValue('healthCertificate', undefined)
    }
  }

  return (
    <>
      <Box marginTop={first ? 0 : 2} marginBottom={2}>
        <Text>{formatMessage(label)}</Text>
      </Box>
      <Box style={{ maxWidth: '200px' }}>
        <RadioController
          id={id}
          split="1/2"
          smallScreenSplit="1/2"
          largeButtons={false}
          error={error}
          defaultValue={
            getValueViaPath<string>(application.answers, id) ?? undefined
          }
          options={[
            { label: formatMessage(m.yes), value: YES },
            { label: formatMessage(m.no), value: NO },
          ]}
          onSelect={clearEmptyHealthCertificate}
        />
      </Box>
    </>
  )
}
