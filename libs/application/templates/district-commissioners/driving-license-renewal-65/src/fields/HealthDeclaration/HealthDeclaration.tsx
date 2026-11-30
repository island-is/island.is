import React, { FC } from 'react'
import { useFormContext } from 'react-hook-form'
import { getValueViaPath, NO, YES } from '@island.is/application/core'
import type { CustomField, FieldBaseProps } from '@island.is/application/types'
import { Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { RadioController } from '@island.is/shared/form-fields'
import { m } from '../../lib/messages'
import {
  declarationRequiresHealthCertificate,
  hasGlassesRemark,
  hasVisionMismatch,
} from '../../lib/health'

interface Props extends FieldBaseProps {
  field: CustomField
}

// One yes/no health question. Same layout and behaviour as the driving-license
// template's HealthDeclaration field: the vision questions also set
// `healthDeclaration.contactGlassesMismatch`, which shows the glasses alert,
// and an answer that leaves no reason for a certificate clears the upload.
export const HealthDeclaration: FC<React.PropsWithChildren<Props>> = ({
  field,
  application,
  error,
}) => {
  const { formatMessage } = useLocale()
  const { setValue, getValues } = useFormContext()
  const id = field.id as string
  const { title, label } = field.props as {
    title?: Parameters<typeof formatMessage>[0]
    label: Parameters<typeof formatMessage>[0]
  }

  const updateVisionMismatch = (value: string) => {
    if (
      id !== 'healthDeclaration.usesContactGlasses' &&
      id !== 'healthDeclaration.hasReducedPeripheralVision'
    ) {
      return
    }

    const answerTo = (question: string) =>
      id === question ? value : (getValues(question) as string | undefined)

    setValue(
      'healthDeclaration.contactGlassesMismatch',
      hasVisionMismatch(
        hasGlassesRemark(application.externalData),
        answerTo('healthDeclaration.usesContactGlasses'),
        answerTo('healthDeclaration.hasReducedPeripheralVision'),
      ),
    )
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
      !declarationRequiresHealthCertificate(
        currentAnswers,
        application.externalData,
      )
    ) {
      setValue('healthCertificate', undefined)
    }
  }

  return (
    <>
      {title && (
        <Box marginBottom={4}>
          <Text variant="h4" as="h4">
            {formatMessage(title)}
          </Text>
        </Box>
      )}
      <Box marginBottom={1}>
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
          onSelect={(value) => {
            updateVisionMismatch(value)
            clearHealthCertificateIfNotNeeded(value)
          }}
        />
      </Box>
    </>
  )
}
