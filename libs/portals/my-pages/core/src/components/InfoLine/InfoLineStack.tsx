import React from 'react'
import { MessageDescriptor } from 'react-intl'

import {
  Box,
  Divider,
  ResponsiveSpace,
  Stack,
  Text,
  TextProps,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'

interface Props {
  space?: ResponsiveSpace
  marginBottom?: ResponsiveSpace
  children?: Array<React.ReactNode>
  label?: MessageDescriptor | string
  labelProps?: Omit<TextProps, 'children'>
}

const defaultLabelProps: Omit<TextProps, 'children'> = {
  variant: 'eyebrow',
  color: 'purple400',
  as: 'h2',
  paddingBottom: 2,
}

export const InfoLineStack = ({
  space = 2,
  marginBottom = 6,
  children,
  label,
  labelProps,
}: Props) => {
  const { formatMessage } = useLocale()

  if (!children || children?.length < 1) {
    return null
  }

  return (
    <Box marginBottom={marginBottom}>
      {label && (
        <Text {...defaultLabelProps} {...labelProps}>
          {formatMessage(label)}
        </Text>
      )}
      <Stack space={space} dividers>
        {children}
      </Stack>
      <Box paddingY={space}>
        <Divider />
      </Box>
    </Box>
  )
}
