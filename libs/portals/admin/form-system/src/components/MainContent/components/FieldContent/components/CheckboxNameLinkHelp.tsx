import { m } from '@island.is/form-system/ui'
import { Text } from '@island.is/island-ui/core'
import { useIntl } from 'react-intl'

export const CheckboxNameLinkHelp = () => {
  const { formatMessage } = useIntl()

  return (
    <Text variant="small">
      {formatMessage(m.checkboxNameLinkHelp)}
      <br />
      {formatMessage(m.checkboxNameLinkExample)}
    </Text>
  )
}
