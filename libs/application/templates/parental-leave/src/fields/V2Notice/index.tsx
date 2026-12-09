import { FC } from 'react'
import { ActionCard, Box, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { v2NoticeMessages } from '../../lib/messages'

interface V2NoticeProps {
  /** The approved application, which the new application is prefilled from */
  applicationId: string
}

/**
 * Tells the applicant that changes to an approved application are made in the
 * new parental leave application (V2).
 */
export const V2Notice: FC<V2NoticeProps> = ({ applicationId }) => {
  const { formatMessage } = useLocale()

  return (
    <Box paddingY={[3, 5, 8]}>
      <Text variant="h2" as="h2" marginBottom={3}>
        {formatMessage(v2NoticeMessages.title)}
      </Text>
      <Text marginBottom={3}>
        {formatMessage(v2NoticeMessages.descriptionChanged)}
      </Text>
      <Text marginBottom={5}>
        {formatMessage(v2NoticeMessages.descriptionData)}
      </Text>
      <ActionCard
        backgroundColor="blue"
        heading={formatMessage(v2NoticeMessages.cardTitle)}
        text={formatMessage(v2NoticeMessages.cardDescription)}
        cta={{
          label: formatMessage(v2NoticeMessages.createNewApplication),
          // The link is a message so it can be changed in Contentful. V1 sends
          // its own id to VMST, so V2 can look the leave up with it.
          onClick: () =>
            window.location.assign(
              formatMessage(v2NoticeMessages.newApplicationLink, {
                applicationId: encodeURIComponent(applicationId),
              }),
            ),
        }}
      />
    </Box>
  )
}
