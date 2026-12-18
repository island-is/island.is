import { Box, Text } from '@island.is/island-ui/core'
import { formatNationalId } from '@island.is/portals/core'

import { IdentityCard } from '../IdentityCard/IdentityCard'

export const PersonSection = ({
  title,
  name,
  nationalId,
}: {
  title: string
  name: string
  nationalId: string
}) => (
  <Box display="flex" flexDirection="column" rowGap={2}>
    <Text variant="h5">{title}</Text>
    <Box alignSelf="flexStart">
      <IdentityCard
        title={name}
        description={formatNationalId(nationalId)}
        size="small"
      />
    </Box>
  </Box>
)
