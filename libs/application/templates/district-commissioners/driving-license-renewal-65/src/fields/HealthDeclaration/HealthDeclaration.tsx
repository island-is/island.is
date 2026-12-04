import React, { FC } from 'react'
import { useFormContext } from 'react-hook-form'
import { getValueViaPath, NO, YES } from '@island.is/application/core'
import type { CustomField, FieldBaseProps } from '@island.is/application/types'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { RadioController } from '@island.is/shared/form-fields'
import { m } from '../../lib/messages'
import { needsHealthCertificate } from '../../lib/health'

interface Props extends FieldBaseProps {
  field: CustomField
}

// One yes/no health question, laid out as in the driving-license template's
// HealthDeclaration field. An answer that leaves no reason for a certificate
// clears the upload. The glasses warning below the questions works out a
// vision mismatch itself (glassesMismatchQuestion in lib/health.ts).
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
    // Every question but the first gets extra space above it.
    first?: boolean
  }

  // Clears the upload in the client form only. Once the upload is hidden it
  // is not sent, so a stored file stays on the server: that is harmless,
  // since it is only read through needsHealthCertificate (lib/health.ts).
  // It cannot be cleared there with `[]`, which the schema rejects so that a
  // shown upload cannot be saved empty.
  const clearHealthCertificateIfNotNeeded = (value: string) => {
    const formValues = getValues()
    const currentAnswers = {
      ...formValues,
      healthDeclaration: {
        ...formValues.healthDeclaration,
        [id.replace('healthDeclaration.', '')]: value,
      },
    }

    if (
      // Renewing with a certificate, the upload is needed whatever the answers.
      !needsHealthCertificate(currentAnswers, application.externalData)
    ) {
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
          onSelect={clearHealthCertificateIfNotNeeded}
        />
      </Box>
    </>
  )
}
