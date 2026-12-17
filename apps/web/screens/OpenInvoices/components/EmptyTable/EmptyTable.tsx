import { useIntl } from 'react-intl'

import { Box, BoxProps, LoadingDots, Text } from '@island.is/island-ui/core'
import { helperStyles } from '@island.is/island-ui/theme'

import { m } from '../../messages'
import * as styles from './EmptyTable.css'

type Props = {
  message?: string
  loading?: boolean
  error?: boolean
  background?: BoxProps['background']
}

export const EmptyTable: React.FC<Props> = ({
  message,
  loading,
  error,
  background,
}) => {
  const { formatMessage } = useIntl()

  return (
    <Box className={styles.emptyTable} background={background}>
      <Box className={styles.divider} />
      <Box
        className={styles.emptyTableText}
        role={error ? 'alert' : 'status'}
      >
        {loading && (
          <>
            <LoadingDots />
            <span className={helperStyles.srOnly}>
              {formatMessage(m.search.loading)}
            </span>
          </>
        )}
        {!loading && message && (
          <Text color="dark400" variant="default">
            {message}
          </Text>
        )}
      </Box>
      <Box className={styles.divider} />
    </Box>
  )
}
