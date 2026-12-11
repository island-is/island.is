import { Box, Inline, Tag } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { LinkResolver } from '@island.is/portals/my-pages/core'
import { educationOverviewMessages as om } from '../../lib/messages'
import { EducationPaths } from '../../lib/paths'

const quickLinks = [
  { href: EducationPaths.EducationAssessment, label: om.quickLinkAssessment },
  {
    href: EducationPaths.EducationFramhskoliGraduationOverview,
    label: om.quickLinkDiplomas,
  },
  {
    href: EducationPaths.EducationHaskoliGraduation,
    label: om.quickLinkUniversity,
  },
]

export const EducationQuickLinks = () => {
  const { formatMessage } = useLocale()

  return (
    <Box
      component="nav"
      aria-label={formatMessage(om.quickLinksLabel)}
      marginBottom={4}
    >
      <Inline space={[1, 2]}>
        {quickLinks.map((link) => (
          <LinkResolver key={link.href} href={link.href}>
            <Tag variant="blue">{formatMessage(link.label)}</Tag>
          </LinkResolver>
        ))}
      </Inline>
    </Box>
  )
}
