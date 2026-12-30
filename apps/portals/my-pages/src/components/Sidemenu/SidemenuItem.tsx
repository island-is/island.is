import { ReactElement } from 'react'
import { Box, Icon } from '@island.is/island-ui/core'
import * as styles from './Sidemenu.css'
import { useLocale } from '@island.is/localization'
import { Link } from 'react-router-dom'
import cn from 'classnames'
import { PortalNavigationItem } from '@island.is/portals/core'
import { useToggle } from 'react-use'

interface Props {
  item: PortalNavigationItem
  setSidemenuOpen: (open: boolean) => void
}
const SidemenuItem = ({
  item,
  setSidemenuOpen,
}: Props): ReactElement | null => {
  const { formatMessage } = useLocale()
  const [isHovered, toggleIsHovered] = useToggle(false)

  const itemText = formatMessage(item.name)
  // Long names wrap to two lines, so use less vertical padding to keep the
  // fixed tile height.
  const isLongText = itemText.length > 17

  return (
    <Box position="relative" className={styles.itemContainer}>
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        border="standard"
        // Active reuses the island-ui focus border
        borderColor={
          item.active ? 'mint400' : isHovered ? 'blue400' : 'blue200'
        }
        borderRadius="standard"
        className={cn(styles.itemBlock, {
          [styles.itemActive]: item.active,
        })}
        background="white"
        onMouseEnter={(value) => toggleIsHovered(value)}
        onMouseLeave={(value) => toggleIsHovered(value)}
      >
        <Link
          to={item.path ?? '/'}
          onClick={() => setSidemenuOpen(false)}
          className={styles.itemLink}
        >
          <Box
            display="flex"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            paddingX={1}
            position={
              item.subscribesTo === 'documents' ? 'relative' : undefined
            }
            paddingY={isLongText ? 1 : 2}
          >
            {item.icon && (
              <Box className={styles.icon}>
                <Icon icon={item.icon.icon} type="outline" color="blue400" />
              </Box>
            )}
            <p className={styles.itemText} title={itemText}>
              {itemText}
            </p>
          </Box>
        </Link>
      </Box>
    </Box>
  )
}

export default SidemenuItem
