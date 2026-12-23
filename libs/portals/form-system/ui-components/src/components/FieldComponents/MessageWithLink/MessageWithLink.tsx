import { FormSystemField } from '@island.is/api/schema'
import { formatMessageLinkUrl } from '@island.is/form-system/shared'
import { Box, Button, LinkV2, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch, ReactNode } from 'react'
import { Action } from '../../../lib'
import { renderInformationText } from '../../../lib/renderInformationText'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
  hasError?: boolean
  children?: ReactNode
  linkVariant?: 'button' | 'text'
}

export const MessageWithLink = ({
  item,
  children,
  linkVariant = 'button',
}: Props) => {
  const { lang } = useLocale()
  const label = item.fieldSettings?.buttonText?.[lang]
  const url = item.fieldSettings?.url?.trim()
  return (
    <Box
      flexDirection="column"
      display="flex"
      background="white"
      alignItems="stretch"
    >
      <Box
        display="flex"
        flexDirection="column"
        style={{ flex: 1, minWidth: 0 }}
      >
        {children ?? (
          <>
            <Box paddingBottom={1}>
              <Text variant="h4">{item?.name?.[lang]}</Text>
            </Box>
            <Box overflow="hidden">
              <Text whiteSpace="breakSpaces" textAlign="justify">
                {renderInformationText(item?.informationText?.[lang] ?? '')}
              </Text>
            </Box>
          </>
        )}
      </Box>
      {item.fieldSettings?.hasLink &&
        (linkVariant === 'text' ? (
          url &&
          label?.trim() && (
            <Box display="flex" justifyContent="flexStart" paddingTop={1}>
              <LinkV2
                href={formatMessageLinkUrl(url)}
                newTab
                color="blue400"
                underline="normal"
                underlineVisibility="always"
              >
                {label}
              </LinkV2>
            </Box>
          )
        ) : (
          <Box display="flex" justifyContent="flexEnd" paddingTop={1}>
            <Button
              onClick={() =>
                window.open(formatMessageLinkUrl(url ?? ''), '_blank')
              }
              size="small"
              icon="open"
              variant="ghost"
            >
              {label}
            </Button>
          </Box>
        ))}
    </Box>
  )
}
