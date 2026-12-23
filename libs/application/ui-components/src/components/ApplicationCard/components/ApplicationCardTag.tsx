import React from 'react'
import { Tag } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { coreMessages } from '@island.is/application/core'
import { ApplicationCardFields, DefaultCardData } from '../types'

interface Props {
  actionCard: ApplicationCardFields['actionCard']
  defaultData: DefaultCardData
  expired?: boolean
}

export const ApplicationCardTag = ({
  actionCard,
  defaultData,
  expired,
}: Props) => {
  const { formatMessage } = useLocale()
  if (expired) {
    return (
      <Tag outlined={false} variant="dark" disabled>
        {formatMessage(coreMessages.tagsExpired)}
      </Tag>
    )
  }
  const label = actionCard?.tag?.label
    ? formatMessage(actionCard.tag.label)
    : formatMessage(defaultData.tag.label)
  const variant = actionCard?.tag?.variant || defaultData.tag.variant

  return (
    <Tag outlined={false} variant={variant} disabled>
      {label}
    </Tag>
  )
}
