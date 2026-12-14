import { AccordionItem } from '@island.is/island-ui/core'
import { ComponentProps, useState } from 'react'

export const InitiallyExpandedAccordionItem = ({
  startExpanded,
  ...props
}: Pick<ComponentProps<typeof AccordionItem>, 'id' | 'label' | 'children'> & {
  startExpanded: boolean
}) => {
  const [expanded, setExpanded] = useState(startExpanded)
  return <AccordionItem {...props} expanded={expanded} onToggle={setExpanded} />
}
