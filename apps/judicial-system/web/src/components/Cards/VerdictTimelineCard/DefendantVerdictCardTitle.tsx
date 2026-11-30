import type { FC } from 'react'
import { AnimatePresence, motion } from 'motion/react'

import { Box, Icon } from '@island.is/island-ui/core'
import SectionHeading from '@island.is/judicial-system-web/src/components/SectionHeading/SectionHeading'
import type { Defendant } from '@island.is/judicial-system-web/src/graphql/schema'

interface Props {
  defendant: Pick<
    Defendant,
    'name' | 'publicProsecutorIsRegisteredInPoliceSystem'
  >
}

/**
 * The defendant's name on a public prosecution office verdict card, with a
 * checkmark once the office has registered the verdict in LÖKE.
 */
const DefendantVerdictCardTitle: FC<Props> = ({ defendant }) => (
  <Box display="flex" alignItems="center" columnGap={1}>
    <SectionHeading
      title={defendant.name || ''}
      heading="h4"
      marginBottom={0}
    />
    <AnimatePresence>
      {defendant.publicProsecutorIsRegisteredInPoliceSystem && (
        <motion.span
          style={{ display: 'flex' }}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          data-testid="registeredInPoliceSystemCheckmark"
        >
          <Icon icon="checkmark" color="blue400" size="medium" />
        </motion.span>
      )}
    </AnimatePresence>
  </Box>
)

export default DefendantVerdictCardTitle
