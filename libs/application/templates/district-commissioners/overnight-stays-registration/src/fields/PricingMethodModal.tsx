import React, { FC } from 'react'
import { Box, Button, ModalBase, Text } from '@island.is/island-ui/core'
import { coreMessages } from '@island.is/application/core'
import { useLocale } from '@island.is/localization'
import { applicationMessages as m } from '../lib/messages'
import { PricingMethod } from '../lib/types'

interface PricingMethodModalProps {
  isVisible: boolean
  onVisibilityChange: (isVisible: boolean) => void
  /** The method the applicant is about to switch to. */
  pendingMethod: PricingMethod
  onConfirm: () => void
}

/** Asks the applicant to confirm a switch that replaces the amounts entered. */
export const PricingMethodModal: FC<PricingMethodModalProps> = ({
  isVisible,
  onVisibilityChange,
  pendingMethod,
  onConfirm,
}) => {
  const { formatMessage } = useLocale()
  const changingToMonthly = pendingMethod === 'monthly'

  return (
    <ModalBase
      baseId="pricing-method-confirmation"
      isVisible={isVisible}
      modalLabel={formatMessage(
        changingToMonthly
          ? m.pricingConvertTitle
          : m.pricingPerVisitSwitchTitle,
      )}
      onVisibilityChange={onVisibilityChange}
      hideOnClickOutside
    >
      {({ closeModal }) => (
        <Box background="white" paddingY={[3, 6, 12]} paddingX={[3, 6, 12, 15]}>
          <Text variant="h2" as="h2" marginBottom={1}>
            {formatMessage(
              changingToMonthly
                ? m.pricingConvertTitle
                : m.pricingPerVisitSwitchTitle,
            )}
          </Text>
          <Text paddingTop={2}>
            {formatMessage(
              changingToMonthly
                ? m.pricingConvertMessage
                : m.pricingPerVisitSwitchMessage,
            )}
          </Text>
          <Box
            marginTop={4}
            display="flex"
            flexDirection="row"
            justifyContent="spaceBetween"
          >
            <Button variant="ghost" size="small" onClick={closeModal}>
              {formatMessage(coreMessages.buttonCancel)}
            </Button>
            <Button
              size="small"
              onClick={() => {
                onConfirm()
                closeModal()
              }}
            >
              {formatMessage(
                changingToMonthly
                  ? m.pricingConvertButton
                  : m.pricingPerVisitSwitchButton,
              )}
            </Button>
          </Box>
        </Box>
      )}
    </ModalBase>
  )
}
