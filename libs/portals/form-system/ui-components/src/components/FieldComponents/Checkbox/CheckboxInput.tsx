import { Checkbox } from '@island.is/island-ui/core'
import { ComponentProps, useCallback } from 'react'

type Props = ComponentProps<typeof Checkbox> & { errorId?: string }

export const CheckboxInput = ({ errorId, ...props }: Props) => {
  const setContainer = useCallback(
    (container: HTMLDivElement | null) => {
      if (!container || !props.hasError) return

      // Core fixes the error ID; checkbox lists reference a shared error instead.
      const input = container.querySelector<HTMLInputElement>(
        'input[type="checkbox"]',
      )
      input?.setAttribute(
        'aria-describedby',
        errorId ?? `${props.id ?? props.name}-error`,
      )
    },
    [errorId, props.hasError, props.id, props.name],
  )

  return (
    <div ref={setContainer} style={{ display: 'contents' }}>
      <Checkbox {...props} />
    </div>
  )
}
