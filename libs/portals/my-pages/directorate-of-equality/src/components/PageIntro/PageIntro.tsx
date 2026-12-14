import { ReactNode } from 'react'

import { Box, BoxProps, Text } from '@island.is/island-ui/core'
import { LinkButton } from '@island.is/portals/my-pages/core'

type PageLink = { href: string; text: string }

export const PageActions = ({
  links = [],
  action,
  marginTop,
  marginBottom,
}: {
  links?: Array<PageLink>
  action?: ReactNode
  marginTop?: BoxProps['marginTop']
  marginBottom?: BoxProps['marginBottom']
}) =>
  links.length > 0 || action ? (
    <Box
      display="flex"
      justifyContent="spaceBetween"
      alignItems="center"
      flexWrap="wrap"
      columnGap={2}
      rowGap={2}
      marginTop={marginTop}
      marginBottom={marginBottom}
    >
      {links.length > 0 && (
        <Box display="flex" flexWrap="wrap" columnGap={2} rowGap={2}>
          {links.map((link) => (
            <LinkButton
              key={link.href}
              to={link.href}
              text={link.text}
              variant="utility"
              icon="open"
            />
          ))}
        </Box>
      )}
      {action}
    </Box>
  ) : null

export const PageIntro = ({
  intro,
  links,
  action,
}: {
  intro: ReactNode
  links?: Array<PageLink>
  action?: ReactNode
}) => (
  <>
    <Text>{intro}</Text>
    <PageActions links={links} action={action} marginTop={3} />
  </>
)
