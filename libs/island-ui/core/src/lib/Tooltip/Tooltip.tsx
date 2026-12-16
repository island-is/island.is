import React, { ElementType, FC, ReactElement } from 'react'
import cn from 'classnames'
import {
  Tooltip as AriakitTooltip,
  TooltipArrow,
  TooltipAnchor,
  useTooltipStore,
} from '@ariakit/react'
import * as styles from './Tooltip.css'
import { Icon } from '../IconRC/Icon'
import { Size } from '../IconRC/types'
import { Colors, theme } from '@island.is/island-ui/theme'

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
        render={
          children ? (
            React.cloneElement(children, {
              'aria-describedby': cn(children.props['aria-describedby'], id),
            })
          ) : (
            <Anchor aria-describedby={id} className={styles.icon} tabIndex={0}>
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
