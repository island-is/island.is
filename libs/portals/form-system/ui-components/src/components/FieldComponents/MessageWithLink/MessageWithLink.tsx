import { FormSystemField } from '@island.is/api/schema'
import { formatMessageLinkUrl } from '@island.is/form-system/shared'
import { Box, Button, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { Dispatch, ReactNode } from 'react'
import { Action } from '../../../lib'
import { renderInformationText } from '../../../lib/renderInformationText'

interface Props {
  item: FormSystemField
  dispatch?: Dispatch<Action>
  hasError?: boolean
  children?: ReactNode
}

export const MessageWithLink = ({ item, children }: Props) => {
  const { lang } = useLocale()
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
      {item.fieldSettings?.hasLink && (
        <Box display="flex" justifyContent="flexEnd" paddingTop={1}>
          <Button
            onClick={() => {
              window.open(
                formatMessageLinkUrl(item.fieldSettings?.url ?? ''),
                '_blank',
              )
            }}
            size="small"
            icon="open"
            variant="ghost"
          >
            {item?.fieldSettings?.buttonText?.[lang]}
          </Button>
        </Box>
      )}
    </Box>
  )
}
