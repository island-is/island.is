import React from 'react'
import cn from 'classnames'

import {
  Box,
  Hidden,
  Link,
  ResponsiveSpace,
  Text,
  TextProps,
} from '@island.is/island-ui/core'
import { theme } from '@island.is/island-ui/theme'
import { useWindowSize } from '@island.is/web/hooks/useViewport'

import * as styles from './DefaultHeader.css'

export interface DefaultHeaderProps {
  fullWidth?: boolean
  image?: string
  background?: string
  title: string
  underTitle?: string
  titleSectionPaddingLeft?: ResponsiveSpace
  logo?: string
  logoHref?: string
  titleColor?: TextProps['color']
  customTitleColor?: string
  imagePadding?: string
  imageIsFullHeight?: boolean
  imageObjectFit?: 'contain' | 'cover'
  imageObjectPosition?: 'left' | 'center' | 'right'
  /** Show the image behind the whole header, with `background` painted over it */
  imageIsBackground?: boolean
  /** Used instead of `background` below the lg breakpoint, with a background image */
  mobileBackground?: string
  className?: string
  titleClassName?: string
  logoImageClassName?: string
  logoAltText?: string
  hasLargerLogo?: boolean
  isSubpage?: boolean
}

export const DefaultHeader: React.FC<
  React.PropsWithChildren<DefaultHeaderProps>
> = ({
  fullWidth,
  image,
  background,
  title,
  underTitle,
  logo,
  logoHref,
  titleColor = 'dark400',
  customTitleColor,
  imagePadding = '20px',
  imageIsFullHeight = true,
  imageObjectFit = 'contain',
  imageObjectPosition = 'center',
  imageIsBackground = false,
  mobileBackground,
  className,
  titleClassName,
  logoImageClassName,
  logoAltText,
  hasLargerLogo = false,
  titleSectionPaddingLeft,
  isSubpage,
}) => {
  const { width } = useWindowSize()
  const imageProvided = !!image
  const logoProvided = !!logo
  const LinkWrapper = logoHref ? Link : Box

  const isMobile = width < theme.breakpoints.lg

  const showBackgroundImage = imageIsBackground && imageProvided && !!image

  const logoClassName =
    logoImageClassName || (hasLargerLogo ? styles.largerLogo : styles.logo)
  const logoSubpageClassName = hasLargerLogo
    ? styles.largerLogoSubpage
    : styles.logoSubpage

  return (
    <>
      {logoProvided && (
        <Hidden below="lg">
          <div
            className={cn(styles.contentContainer, {
              [styles.contentContainerSubpage]: isSubpage,
            })}
          >
            <div className={styles.innerContentContainer}>
              <LinkWrapper href={logoHref as string}>
                <Box
                  className={cn(styles.logoContainer, {
                    [styles.logoContainerSubpage]: isSubpage,
                  })}
                  borderRadius="full"
                  background="white"
                >
                  <img className={logoClassName} src={logo} alt={logoAltText} />
                </Box>
              </LinkWrapper>
            </div>
          </div>
        </Hidden>
      )}
      <div
        className={cn({
          [styles.gridContainerWidth]: !fullWidth,
          [styles.backgroundImage]: showBackgroundImage,
        })}
        style={
          showBackgroundImage
            ? getBackgroundImageStyle(
                image,
                background,
                mobileBackground,
                imageObjectPosition,
              )
            : { background }
        }
      >
        <div
          className={cn(
            {
              [styles.gridContainer]: !className,
              [styles.gridContainerSubpage]: isSubpage,
            },
            className,
          )}
        >
          <div
            className={cn(styles.textContainer, {
              [styles.textContainerSubpage]: isSubpage,
            })}
            style={
              !logoProvided
                ? {
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                  }
                : {}
            }
          >
            <div
              className={cn(styles.textInnerContainer, {
                [styles.textInnerContainerSubpage]: isSubpage,
              })}
            >
              {logoProvided && (
                <Hidden above="md">
                  <LinkWrapper href={logoHref as string}>
                    <Box
                      className={cn(styles.logoContainerMobile, {
                        [styles.logoContainerMobileSubpage]: isSubpage,
                      })}
                      borderRadius="full"
                      background="white"
                    >
                      <img
                        className={
                          isSubpage ? logoSubpageClassName : logoClassName
                        }
                        src={logo}
                        alt={logoAltText}
                      />
                    </Box>
                  </LinkWrapper>
                </Hidden>
              )}
              <Box
                className={cn(
                  styles.title,
                  {
                    [styles.titleSubpage]: isSubpage,
                  },
                  titleClassName,
                )}
                paddingLeft={!isMobile ? titleSectionPaddingLeft : undefined}
              >
                <Text
                  variant={isSubpage ? 'h4' : 'h2'}
                  as="h1"
                  color={!customTitleColor ? titleColor : undefined}
                  className={styles.titleText}
                >
                  <span style={{ color: customTitleColor }}>{title}</span>
                </Text>
                {underTitle && (
                  <Text
                    fontWeight="regular"
                    color={!customTitleColor ? titleColor : undefined}
                  >
                    <span style={{ color: customTitleColor }}>
                      {underTitle}
                    </span>
                  </Text>
                )}
              </Box>
            </div>
          </div>
          {imageProvided && !isSubpage && !imageIsBackground && (
            <Hidden below="lg">
              <img
                style={{
                  padding: imagePadding,
                  objectFit: imageObjectFit,
                  objectPosition: imageObjectPosition,
                  height: imageIsFullHeight ? '100%' : undefined,
                }}
                className={styles.headerImage}
                src={image}
                alt=""
              />
            </Hidden>
          )}
        </div>
      </div>
    </>
  )
}

const backgroundImageUrl = (image: string, width: number) =>
  // Let Contentful resize the image, unless it's an SVG
  /\.svg$/i.test(image) ? image : `${image}?w=${width}&fm=webp&q=75`

/**
 * Sets the CSS variables DefaultHeader.css.ts uses to draw the image behind
 * the header, with the background (usually a gradient) painted over it
 */
const getBackgroundImageStyle = (
  image: string,
  background = '',
  mobileBackground = '',
  position: DefaultHeaderProps['imageObjectPosition'] = 'center',
) => {
  // Only the bottom background layer can be a plain colour, so a colour
  // painted over the image is turned into a gradient
  const overlay = (value: string) =>
    !value
      ? 'none'
      : /gradient\(|url\(/.test(value)
      ? value
      : `linear-gradient(${value}, ${value})`

  return {
    '--default-header-overlay': overlay(background),
    '--default-header-overlay-mobile': overlay(mobileBackground || background),
    '--default-header-image': `url("${backgroundImageUrl(image, 1920)}")`,
    '--default-header-image-mobile': `url("${backgroundImageUrl(
      image,
      1080,
    )}")`,
    '--default-header-image-position': position,
  } as React.CSSProperties
}
