import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Box, Text } from '@island.is/island-ui/core'
import { m } from '../../lib/messages'
import type { PreviewFormatMessage } from '../../types/translationWorkspace'

interface Props {
  componentName: string
  formatMessage: PreviewFormatMessage
  resetKey?: string
  children: ReactNode
}

interface State {
  error: Error | null
  showDetails: boolean
}

export class CustomFieldErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, showDetails: false }

  static getDerivedStateFromError(error: Error): State {
    return { error, showDetails: false }
  }

  override componentDidUpdate(prevProps: Props) {
    if (
      this.state.error &&
      (prevProps.resetKey !== this.props.resetKey ||
        prevProps.componentName !== this.props.componentName)
    ) {
      this.setState({ error: null, showDetails: false })
    }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn(
      `[CustomFieldErrorBoundary] "${this.props.componentName}" crashed:`,
      error,
      info.componentStack,
    )
  }

  private toggleDetails = () => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }))
  }

  override render() {
    if (this.state.error) {
      const { componentName, formatMessage } = this.props

      return (
        <Box
          padding={2}
          border="standard"
          borderColor="yellow400"
          borderRadius="standard"
          background="yellow200"
        >
          <Text variant="eyebrow" color="dark400">
            {formatMessage(m.customFieldPreviewEyebrow, { componentName })}
          </Text>
          <Text variant="small" color="dark300">
            {formatMessage(m.customFieldPreviewFailed)}
            <br />
            {formatMessage(m.customFieldPreviewFailedNote)}
          </Text>
          <Box
            display="inlineBlock"
            cursor="pointer"
            onClick={this.toggleDetails}
          >
            <Text variant="small" color="blue400">
              {formatMessage(
                this.state.showDetails
                  ? m.customFieldPreviewHideDetails
                  : m.customFieldPreviewShowDetails,
              )}
            </Text>
          </Box>
          {this.state.showDetails && (
            <Text variant="small" color="dark300">
              {this.state.error.message}
            </Text>
          )}
        </Box>
      )
    }

    return this.props.children
  }
}
