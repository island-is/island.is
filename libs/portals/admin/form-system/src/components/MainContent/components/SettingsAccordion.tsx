import { Accordion, Box } from '@island.is/island-ui/core'
import type { ComponentProps } from 'react'

type Props = Pick<
  ComponentProps<typeof Accordion>,
  'children' | 'singleExpand'
> & {
  nested?: boolean
}

export const SettingsAccordion = ({
  children,
  singleExpand = false,
  nested = false,
}: Props) => (
  <Box
    background={nested ? 'blue100' : 'white'}
    marginLeft={nested ? 2 : 0}
    paddingX={2}
    borderRadius="large"
  >
    <Accordion
      singleExpand={singleExpand}
      dividers={false}
      dividerOnTop={!nested}
      dividerOnBottom={false}
    >
      {children}
    </Accordion>
  </Box>
)
