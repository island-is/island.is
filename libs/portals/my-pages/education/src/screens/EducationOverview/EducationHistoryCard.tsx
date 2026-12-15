import { Box, Icon, IconProps, Tag, Text } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { formatDate, LinkResolver } from '@island.is/portals/my-pages/core'
import cn from 'classnames'
import { ReactNode } from 'react'
import { educationOverviewMessages as om } from '../../lib/messages'
import { EducationHistoryItem } from './educationHistory.mapper'
import * as styles from './EducationHistoryCard.css'

const initials = (name?: string) =>
  (name ?? '')
    .split(/\s+/)
    .filter((word) => /^\p{Lu}/u.test(word))
    .map((word) => word[0])
    .join('')
    .slice(0, 3)

const Logo = ({ url, name }: { url?: string; name?: string }) => (
  <Box className={cn(styles.logo, { [styles.logoWithImage]: url })}>
    {url ? (
      <img src={url} alt="" className={styles.logoImage} />
    ) : (
      <Text variant="small" fontWeight="semiBold" as="span">
        {initials(name)}
      </Text>
    )}
  </Box>
)

const Line = ({
  icon,
  children,
}: {
  icon: IconProps['icon']
  children: ReactNode
}) => (
  <Box display="flex" alignItems="center" columnGap={1}>
    <Icon icon={icon} type="outline" color="blue400" size="small" />
    <Text>{children}</Text>
  </Box>
)

export const EducationHistoryCard = ({
  item,
}: {
  item: EducationHistoryItem
}) => {
  const { formatMessage } = useLocale()
  const withLogo = item.level !== 'primarySchool'

  return (
    <LinkResolver href={item.to} className={styles.link}>
      <Box
        className={styles.card}
        border="standard"
        borderColor="blue200"
        borderRadius="large"
        background="white"
        padding={[2, 2, 3]}
      >
        <Box display="flex" alignItems="flexStart" columnGap={2}>
          {withLogo && <Logo url={item.logoUrl} name={item.institution} />}
          <Box flexGrow={1}>
            {withLogo && item.institution && (
              <Text variant="small">{item.institution}</Text>
            )}
            <Text variant="h4" as="h4" color="blue400">
              {item.title}
            </Text>
            {!withLogo && (
              <Text>
                {[item.institution, item.period].filter(Boolean).join(' · ')}
              </Text>
            )}
          </Box>
          <Box flexShrink={0} display="flex">
            <Icon
              icon="arrowForward"
              type="outline"
              color="blue400"
              size="small"
            />
          </Box>
        </Box>
        {withLogo && (item.unit || item.date || item.tag) && (
          <Box display="flex" flexDirection="column" rowGap={1} marginTop={2}>
            {item.unit && <Line icon="location">{item.unit}</Line>}
            {item.date && (
              <Line icon="calendar">
                {formatMessage(om.historyGraduated, {
                  date: formatDate(item.date),
                })}
              </Line>
            )}
            {item.tag && (
              <Box marginTop={1}>
                <Tag variant="blue" disabled>
                  {item.tag}
                </Tag>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </LinkResolver>
  )
}
