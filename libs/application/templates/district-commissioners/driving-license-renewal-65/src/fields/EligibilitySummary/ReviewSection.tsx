import React, { FC } from 'react'
import cn from 'classnames'
import { MessageDescriptor } from 'react-intl'
import { useLocale } from '@island.is/localization'
import { coreMessages } from '@island.is/application/core'
import { Box, Icon, Tag, Text } from '@island.is/island-ui/core'

import * as styles from './ReviewSection.css'
import { m } from '../../lib/messages'

// Copied from the driving-license template
// (fields/EligibilitySummary/ReviewSection) so the eligibility screen looks the
// same: a bordered card with a check or warning badge, a title, a status tag
// and a description.
export interface Requirement {
  title: MessageDescriptor
  description: MessageDescriptor
  descriptionValues?: Record<string, string>
  // Text from an outside source (RLS) shown instead of `description`.
  descriptionText?: string
  isMet: boolean
}

export const ReviewSection: FC<{ requirement: Requirement }> = ({
  requirement: {
    title,
    description,
    descriptionValues,
    descriptionText,
    isMet,
  },
}) => {
  const { formatMessage } = useLocale()

  return (
    <Box
      position="relative"
      border="standard"
      borderRadius="large"
      padding={4}
      marginBottom={2}
      borderColor={isMet ? 'mint600' : 'red600'}
    >
      <Box
        display="flex"
        alignItems="center"
        justifyContent="center"
        position="absolute"
        className={cn(styles.sectionNumber, {
          [styles.sectionNumberRequiresAction]: !isMet,
          [styles.sectionNumberComplete]: isMet,
        })}
      >
        {isMet ? (
          <Icon color="white" size="small" icon="checkmark" />
        ) : (
          <Icon color="white" size="small" icon="warning" />
        )}
      </Box>

      <Box
        alignItems="flexStart"
        display="flex"
        flexDirection="row"
        justifyContent="spaceBetween"
      >
        <Text variant="h3">{formatMessage(title)}</Text>
        {isMet ? (
          <Box pointerEvents="none">
            <button type="button" className={styles.container}>
              <Text variant="eyebrow" as="span">
                {formatMessage(m.requirementLookupComplete)}
              </Text>
            </button>
          </Box>
        ) : (
          <Box pointerEvents="none" style={{ whiteSpace: 'nowrap' }}>
            <Tag variant="red">
              {formatMessage(coreMessages.tagsRequiresAction)}
            </Tag>
          </Box>
        )}
      </Box>
      <Box marginTop={[1, 0, 0]} paddingRight={[0, 1, 1]}>
        <Text marginTop={1} variant="default">
          {descriptionText ?? formatMessage(description, descriptionValues)}
        </Text>
      </Box>
    </Box>
  )
}
