import React, { ElementType, FC, ReactElement } from 'react'
import cn from 'classnames'
import {
  Tooltip as AriakitTooltip,
  TooltipAnchor,
  TooltipArrow,
  useTooltipStore,
} from '@ariakit/react'

import { Colors, theme } from '@island.is/island-ui/theme'

import { Icon } from '../IconRC/Icon'
import { Size } from '../IconRC/types'
import * as styles from './Tooltip.css'

type Placement = 'top' | 'right' | 'bottom' | 'left'

interface TooltipProps {
  placement?: Placement
  text: React.ReactNode
  iconSize?: Size
  color?: Colors
  children?: ReactElement<any>
  fullWidth?: boolean
  renderInPortal?: boolean
  as?: ElementType
  /** Accessible name for the default ⓘ trigger, e.g. "{item}: nánar". */
  label?: string
}

export const Tooltip: FC<React.PropsWithChildren<TooltipProps>> = ({
  placement,
  text,
  iconSize = 'small',
  color = 'dark200',
  children,
  as: Anchor = 'span',
  fullWidth,
  renderInPortal = true,
  label,
}) => {
  const tooltip = useTooltipStore({ placement, showTimeout: 0 })

  const id = React.useId()

  if (!text) {
    return null
  }

  return (
    <>
      <TooltipAnchor
        store={tooltip}
        onBlur={({ relatedTarget }) => {
          const { contentElement } = tooltip.getState()
          if (!contentElement?.contains(relatedTarget)) {
            tooltip.hide()
          }
        }}
        render={
          children ? (
            React.cloneElement(children, {
              'aria-describedby': cn(children.props['aria-describedby'], id),
            })
          ) : (
            <Anchor
              aria-describedby={id}
              aria-label={label}
              role={label ? 'button' : undefined}
              className={styles.icon}
              tabIndex={0}
            >
              <Icon icon="informationCircle" color={color} size={iconSize} />
            </Anchor>
          )
        }
      />
      <AriakitTooltip
        store={tooltip}
        id={id}
        portal={renderInPortal}
        className={cn(styles.tooltip, { [styles.fullWidth]: fullWidth })}
        style={{ zIndex: theme.zIndex.aboveModalBackdrop }}
      >
        <TooltipArrow size={16} />
        {text}
      </AriakitTooltip>
    </>
  )
}
