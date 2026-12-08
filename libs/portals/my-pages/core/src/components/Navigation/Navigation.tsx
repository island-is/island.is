import {
  Box,
  BoxProps,
  Button,
  FocusableBox,
  Icon,
  IconProps,
  ModalBase,
  Text,
  VisuallyHidden,
} from '@island.is/island-ui/core'
import { Colors, theme } from '@island.is/island-ui/theme'
import cn from 'classnames'
import React, {
  createContext,
  FC,
  ReactElement,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import AnimateHeight from 'react-animate-height'

import * as styles from './Navigation.css'

type NavigationContextProps = {
  baseId: string
  activeAccordions: Array<string>
  toggleAccordion: (id: string) => void
}

export const NavigationContext = createContext<NavigationContextProps>({
  baseId: '',
  activeAccordions: [],
  toggleAccordion: () => null,
})

export type NavigationColorAttributes =
  | 'color'
  | 'dividerColor'
  | 'backgroundColor'
  | 'activeColor'

const colorSchemeColors: Record<
  keyof typeof styles.colorScheme,
  Record<NavigationColorAttributes, Colors>
> = {
  blue: {
    color: 'blue600' as Colors,
    dividerColor: 'blue200' as Colors,
    backgroundColor: 'blue100' as Colors,
    activeColor: 'blue400' as Colors,
  },
  darkBlue: {
    color: 'white' as Colors,
    dividerColor: 'blue600' as Colors,
    backgroundColor: 'blue400' as Colors,
    activeColor: 'white' as Colors,
  },
  purple: {
    color: 'purple600' as Colors,
    dividerColor: 'purple200' as Colors,
    backgroundColor: 'purple100' as Colors,
    activeColor: 'purple400' as Colors,
  },
}

export interface NavigationItem {
  title: string
  href?: string
  active?: boolean
  accordion?: boolean
  items?: NavigationItem[]
  typename?: string
  slug?: string[]
}
interface MobileNavigationDialogProps {
  title: string
  titleIcon?: Pick<IconProps, 'icon' | 'type'>
  colorScheme: keyof typeof styles.colorScheme
  items: NavigationItem[]
  renderLink: NavigationTreeProps['renderLink']
  asSpan?: NavigationTreeProps['asSpan']
  isVisible: boolean
  onClick: () => void
  mobileNavigationButtonCloseLabel?: string
  menuFooter?: ReactNode
}

interface NavigationTreeProps {
  items: NavigationItem[]
  level?: Level
  colorScheme?: keyof typeof styles.colorScheme
  expand?: boolean
  renderLink?: (link: ReactElement, item?: NavigationItem) => ReactNode
  linkOnClick?: () => void
  id?: string
  labelId?: string
  asSpan?: boolean
}

export interface NavigationProps {
  title: string
  titleIcon?: Pick<IconProps, 'icon' | 'type'>
  label?: string
  activeItemTitle?: string
  colorScheme?: keyof typeof styles.colorScheme
  /**
   * Keep all child menu items expanded
   */
  expand?: boolean
  /**
   * Only a single acccordion can be expanded at a time
   */
  singleAccordion?: boolean
  isMenuDialog?: boolean
  /**
   * The menu button has stuck full width, so its row slides out to line up with the open dialog
   */
  isMenuStuck?: boolean
  /**
   * Sidebar only: the menu dialog (isMenuDialog) renders a plain title
   */
  titleLink?: Pick<NavigationItem, 'href' | 'active'>
  items: NavigationItem[]
  baseId: string
  /**
   * Render function for all links, useful for wrapping framework specific routing links
   */
  renderLink?: NavigationTreeProps['renderLink']
  /**
   * Wrap the link in a <span> instead of a <a> for passing in framework specific routing links
   */
  asSpan?: NavigationTreeProps['asSpan']
  titleProps?: NavigationItem
  mobileNavigationButtonOpenLabel?: string
  mobileNavigationButtonCloseLabel?: string
  menuFooter?: ReactNode
}

// The sidebar nav is not designed to show more than 2 levels.
type Level = keyof typeof styles.level

const MAX_LEVELS = 2

const basePadding = {
  paddingY: 1,
  paddingX: 3,
} as Pick<BoxProps, 'paddingY' | 'paddingX'>

const defaultLinkRender: NavigationTreeProps['renderLink'] = (link) => link

const toggleId = (arr: Array<string> = [], id: string, single = false) =>
  arr.includes(id) ? arr.filter((i) => i !== id) : [...(single ? [] : arr), id]

export const Navigation: FC<React.PropsWithChildren<NavigationProps>> = ({
  title = 'Efnisyfirlit',
  titleLink,
  titleIcon,
  activeItemTitle,
  label,
  colorScheme = 'blue',
  expand,
  singleAccordion = false,
  renderLink = defaultLinkRender,
  isMenuDialog = false,
  isMenuStuck = false,
  items,
  titleProps,
  menuFooter,
  baseId,
  asSpan,
  mobileNavigationButtonOpenLabel = 'Open',
  mobileNavigationButtonCloseLabel = 'Close',
}) => {
  // First-level accordion ids that match the current route. 'items' is
  // recomputed whenever the route changes (and when async sub-routes finish loading)
  // so this must stay in sync rather than being seeded only once on mount.
  const activeAccordionIds = useMemo(
    () =>
      (items ?? [])
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item.accordion && item.active)
        .map(({ index }) => `1-${index}`),
    [items],
  )

  const [activeAccordions, setActiveAccordions] = useState<Array<string>>(
    // In single-accordion mode only one may be open, so seed with the active
    // route only (last one wins if several match, mirroring toggle behaviour).
    singleAccordion ? activeAccordionIds.slice(-1) : activeAccordionIds,
  )

  // Expand the accordion for the active route when navigating to a sub-path or
  // when its children finish loading.
  useEffect(() => {
    if (activeAccordionIds.length === 0) {
      return
    }
    setActiveAccordions((prev) => {
      if (singleAccordion) {
        // Only one accordion may be open; the active route replaces whatever
        // was open. Return prev unchanged if it already matches to skip a render.
        const next = activeAccordionIds.slice(-1)
        return prev.length === next.length && prev[0] === next[0] ? prev : next
      }
      // Additive: open the active accordion(s) without closing ones the user
      // opened manually.
      const missing = activeAccordionIds.filter((id) => !prev.includes(id))
      return missing.length ? [...prev, ...missing] : prev
    })
    // This useEffect would fire every re-render since activeAccordionIds
    // is a new array every render, Using join() so it only runs when content changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAccordionIds.join('|'), singleAccordion])

  const color = colorSchemeColors[colorScheme]['color']
  const activeColor = colorSchemeColors[colorScheme]['activeColor']
  const backgroundColor = colorSchemeColors[colorScheme]['backgroundColor']
  const dividerColor = colorSchemeColors[colorScheme]['dividerColor']

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const menuBtnRef = useRef<HTMLElement>(null)

  // Return focus ourselves without scrolling: reakit's own focus return scrolls
  // the sticky button into view, which the mobile header reads as a scroll up.
  // Reakit skips its focus return when focus is already outside the dialog.
  const closeMobileMenu = () => {
    menuBtnRef.current?.focus({ preventScroll: true })
    setMobileMenuOpen(false)
  }

  const titleLinkProps = titleLink
    ? {
        href: titleLink.href,
      }
    : null

  const toggleAccordion = (id: string) => {
    setActiveAccordions(toggleId(activeAccordions, id, singleAccordion))
  }

  const Title: ReactNode = titleLinkProps ? (
    renderLink(
      <FocusableBox
        component={asSpan ? 'span' : 'a'}
        href={asSpan ? undefined : titleLink?.href}
        borderRadius="large"
        className={styles.link}
        paddingX={[2, 2, 3]}
        paddingY={basePadding.paddingY}
      >
        {({ isFocused, isHovered }) => {
          const textColor =
            titleLink?.active || isFocused || isHovered ? activeColor : color

          return (
            <>
              <Text as="span" variant="h4" color={textColor}>
                {title}
              </Text>
              <Text
                as="span"
                variant="h4"
                color={titleLink?.active ? activeColor : color}
              >
                {title}
              </Text>
            </>
          )
        }}
      </FocusableBox>,
      titleProps,
    )
  ) : (
    <Box paddingX={[2, 2, 3]} paddingBottom={1} style={{ paddingTop: 6 }}>
      <Box display="flex" flexDirection="row" alignItems="center">
        {titleIcon && (
          <Box
            display="flex"
            alignItems="center"
            justifyContent="center"
            marginRight={2}
          >
            <Icon
              icon={titleIcon.icon}
              type="outline"
              color={color}
              size={'medium'}
            />
          </Box>
        )}
        <Text as="span" variant="h4" color={color}>
          {title}
        </Text>
      </Box>
    </Box>
  )

  return (
    <NavigationContext.Provider
      value={{ baseId, activeAccordions, toggleAccordion }}
    >
      {isMenuDialog ? (
        <Box background={backgroundColor} alignItems="center">
          <Box
            ref={menuBtnRef}
            component="button"
            type="button"
            className={cn(styles.menuRow, styles.menuBtn, {
              [styles.menuBtnStuck]: isMenuStuck,
            })}
            onClick={() => setMobileMenuOpen(true)}
            aria-expanded={mobileMenuOpen}
            aria-haspopup="dialog"
          >
            <MobileHeaderRow
              title={activeItemTitle ?? title}
              titleIcon={titleIcon}
              color={activeColor}
              action={
                // Span, not button: the whole row is already the button
                <Button
                  as="span"
                  variant="utility"
                  colorScheme="white"
                  size="small"
                  icon="chevronDown"
                  iconType="outline"
                  unfocusable
                >
                  {mobileNavigationButtonOpenLabel}
                </Button>
              }
            />
          </Box>
          <MobileNavigationDialog
            title={title}
            titleIcon={titleIcon}
            colorScheme={colorScheme}
            items={items}
            renderLink={renderLink}
            asSpan={asSpan}
            isVisible={mobileMenuOpen}
            mobileNavigationButtonCloseLabel={mobileNavigationButtonCloseLabel}
            menuFooter={menuFooter}
            onClick={closeMobileMenu}
          />
        </Box>
      ) : (
        <Box
          component="nav"
          borderRadius="large"
          paddingY={2}
          aria-label={label ?? title}
          background={backgroundColor}
          className={cn(styles.root, styles.colorScheme[colorScheme])}
        >
          {Title}
          <Box display="flex" alignItems="center" paddingY={2}>
            <Box background={dividerColor} className={styles.divider} />
          </Box>
          <NavigationTree
            id="desktop"
            items={items}
            asSpan={asSpan}
            colorScheme={colorScheme}
            renderLink={renderLink}
            expand={expand}
          />
        </Box>
      )}
    </NavigationContext.Provider>
  )
}

const MobileNavigationDialog = ({
  title,
  titleIcon,
  colorScheme,
  items,
  renderLink,
  onClick,
  isVisible,
  asSpan,
  mobileNavigationButtonCloseLabel,
  menuFooter,
}: MobileNavigationDialogProps) => {
  return (
    <ModalBase
      baseId={'mobile-nav'}
      isVisible={isVisible}
      onVisibilityChange={(isVisible) => {
        if (!isVisible) onClick()
      }}
      preventBodyScroll
      className={styles.mobileNav}
    >
      <Box
        component="nav"
        background={colorSchemeColors[colorScheme]['backgroundColor']}
        paddingBottom={2}
        className={styles.mobileNavContent}
      >
        <Box className={styles.menuRow}>
          <MobileHeaderRow
            title={title}
            titleIcon={titleIcon}
            color={colorSchemeColors[colorScheme]['activeColor']}
            action={
              <FocusableBox
                component="button"
                onClick={onClick}
                background="white"
                className={styles.dropdownIcon}
              >
                <VisuallyHidden>
                  {mobileNavigationButtonCloseLabel}
                </VisuallyHidden>
                <Icon icon="close" size="medium" color="blue400" />
              </FocusableBox>
            }
          />
        </Box>
        <Box display="flex" alignItems="center" paddingBottom={2}>
          <Box
            background={colorSchemeColors[colorScheme]['dividerColor']}
            className={styles.divider}
          />
        </Box>
        <NavigationTree
          id="mobile"
          items={items}
          asSpan={asSpan}
          colorScheme={colorScheme}
          renderLink={renderLink}
          linkOnClick={onClick}
        />
        {menuFooter && (
          <Box className={styles.menuFooter} paddingX={2} paddingTop={3}>
            {menuFooter}
          </Box>
        )}
      </Box>
    </ModalBase>
  )
}
interface MobileHeaderRowProps {
  title: string
  titleIcon?: Pick<IconProps, 'icon' | 'type'>
  color: Colors
  action: ReactNode
}

// Same markup for the menu button and the dialog header, so they line up
const MobileHeaderRow = ({
  title,
  titleIcon,
  color,
  action,
}: MobileHeaderRowProps) => (
  <Box
    component="span"
    display="flex"
    justifyContent="spaceBetween"
    alignItems="center"
    paddingY={1}
  >
    <Box display="flex" flexDirection="row" className={styles.menuRowTitle}>
      {titleIcon && (
        <Box
          display="flex"
          alignItems="center"
          justifyContent="center"
          marginRight={2}
        >
          <Icon
            icon={titleIcon.icon}
            type="outline"
            size="medium"
            color={color}
          />
        </Box>
      )}
      <Text as="span" variant="h4" color={color} lineHeight="lg">
        {title}
      </Text>
    </Box>
    <Box
      component="span"
      position="absolute"
      right={0}
      marginRight={2}
      className={styles.menuRowAction}
    >
      {action}
    </Box>
  </Box>
)

export const NavigationTree: FC<
  React.PropsWithChildren<NavigationTreeProps>
> = ({
  items,
  level = 1,
  colorScheme = 'blue',
  expand = false,
  renderLink = defaultLinkRender,
  linkOnClick,
  id = '',
  labelId = '',
  asSpan,
}: NavigationTreeProps) => {
  return (
    <NavigationContext.Consumer>
      {({ baseId, activeAccordions, toggleAccordion }) => (
        <Box
          component="ul"
          role="menu"
          {...(id && { id: `navigation-tree-${id}` })}
          {...(labelId && { 'aria-labelledby': labelId })}
          className={cn(styles.ul, styles.level[level])}
          style={{
            borderLeftColor:
              level > 1
                ? theme.color[colorSchemeColors[colorScheme]['dividerColor']]
                : undefined,
          }}
        >
          {items.map((item, index) => {
            const { title, href, items = [], active, accordion } = item
            const nextLevel: Level = (level + 1) as Level
            const isChildren = level > 1
            const showNextLevel =
              (active || expand) &&
              items.length &&
              nextLevel <= MAX_LEVELS &&
              !accordion
            const isAccordion = !!(
              items.length &&
              nextLevel <= MAX_LEVELS &&
              accordion
            )
            const accordionId = `${level}-${index}`
            const activeAccordion = activeAccordions.includes(accordionId)
            const labelId = `${baseId}-title-${accordionId}`
            const ariaId = `${baseId}-tree-${accordionId}`
            const titleId = `navigation-title-${accordionId}${
              id ? `-${id}` : ''
            }`

            const nextLevelTree = (
              <NavigationTree
                id="accordion"
                items={items}
                level={nextLevel}
                asSpan={asSpan}
                colorScheme={colorScheme}
                expand={expand}
                renderLink={renderLink}
                linkOnClick={linkOnClick}
              />
            )

            const parentItem = (
              <FocusableBox
                component={asSpan ? 'span' : 'a'}
                href={asSpan ? undefined : href}
                borderRadius="large"
                paddingLeft={isChildren ? 2 : 3}
                paddingRight={2}
                paddingY={isChildren ? 'smallGutter' : [1, 1, 'smallGutter']}
                className={styles.link}
                onClick={() => {
                  if (linkOnClick && !isAccordion) {
                    linkOnClick()
                  }
                  if (isAccordion) {
                    toggleAccordion(accordionId)
                  }
                }}
              >
                {({ isFocused, isHovered }) => {
                  const textColor =
                    active || isFocused || isHovered
                      ? colorSchemeColors[colorScheme]['activeColor']
                      : colorSchemeColors[colorScheme]['color']

                  return (
                    <span
                      className={cn(styles.text, {
                        [styles.textNarrower]: isAccordion,
                      })}
                    >
                      <Text
                        id={titleId}
                        as="span"
                        color={textColor}
                        variant={isChildren ? 'h5' : 'h4'}
                        fontWeight={active ? 'semiBold' : 'light'}
                      >
                        {title}
                      </Text>
                    </span>
                  )
                }}
              </FocusableBox>
            )
            return (
              <li
                key={index}
                className={cn(styles.listItem, styles.itemLevel[level])}
                role="menuitem"
              >
                {/*Note: Need to review usage (e.g. PortalNavigation) if we change the rendered element to something other than FocusableBox.*/}
                {isAccordion ? parentItem : renderLink(parentItem, item)}
                {isAccordion && (
                  <FocusableBox
                    component="button"
                    onClick={() => {
                      toggleAccordion(accordionId)
                    }}
                    //background={colorSchemeColors[colorScheme]['dividerColor']}
                    marginRight={[2, 2, 3]}
                    aria-expanded={activeAccordion}
                    aria-controls={ariaId}
                    aria-labelledby={titleId}
                    className={cn(
                      styles.accordionIcon,
                      styles.largerClickableArea,
                    )}
                  >
                    <Icon
                      icon="chevronDown"
                      color={colorSchemeColors[colorScheme]['color']}
                      size="medium"
                      className={cn(
                        styles.icon,
                        activeAccordion
                          ? styles.iconAddHidden
                          : styles.iconAddVisible,
                      )}
                    />
                    <Icon
                      icon="chevronUp"
                      color={colorSchemeColors[colorScheme]['color']}
                      size="medium"
                      className={cn(
                        styles.icon,
                        activeAccordion
                          ? styles.iconRemoveVisible
                          : styles.iconRemoveHidden,
                      )}
                    />
                  </FocusableBox>
                )}
                {isAccordion && (
                  <AnimateHeight
                    id={ariaId}
                    duration={300}
                    height={activeAccordion ? 'auto' : 0}
                    aria-labelledby={titleId}
                  >
                    {nextLevelTree}
                  </AnimateHeight>
                )}
                {!!showNextLevel && nextLevelTree}
              </li>
            )
          })}
        </Box>
      )}
    </NavigationContext.Consumer>
  )
}
