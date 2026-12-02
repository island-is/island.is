import { useContext } from 'react'
import { Box, Text } from '@island.is/island-ui/core'
import type { Application } from '@island.is/application/types'
import { FieldTypes } from '@island.is/application/types'
import { CustomFieldErrorBoundary } from '../CustomFieldErrorBoundary/CustomFieldErrorBoundary'
import { noop } from '../../utils/translationWorkspaceFieldConstants'
import { fieldPreviewLayoutProps } from '../../utils/translationWorkspaceStaticText'
import {
  buildPreviewFieldFromScreen,
  TRANSLATION_WORKSPACE_UI_FIELD_TYPES,
} from '../../utils/buildPreviewFieldFromScreen'
import type { PreviewFieldComponent } from '../../utils/previewFieldRegistry'
import type {
  PreviewFormatMessage,
  ScreenIntrospection,
} from '../../types/translationWorkspace'
import { CustomFieldPropsContext } from '../../utils/customFieldProps'
import {
  buildMockCustomField,
  inferTranslationWorkspaceShowFieldName,
} from './translationWorkspaceFieldPreviewUtils'

export type CustomFieldPreviewProps = {
  screen: ScreenIntrospection
  previewApplication: Application
  previewFields?: Record<string, PreviewFieldComponent>
  errorMessage?: string
  isMultiFieldChild?: boolean
  formatMessage: PreviewFormatMessage
}

export const shouldRenderCustomOrRegisteredField = (
  screen: ScreenIntrospection,
  previewFields?: Record<string, PreviewFieldComponent>,
): boolean => {
  if (screen.type === FieldTypes.CUSTOM && screen.component) {
    return true
  }
  const componentName = screen.component ?? ''
  const PreviewCtrl =
    componentName !== '' ? previewFields?.[componentName] : undefined
  return Boolean(
    PreviewCtrl &&
      screen.type !== FieldTypes.CUSTOM &&
      TRANSLATION_WORKSPACE_UI_FIELD_TYPES.has(screen.type) &&
      buildPreviewFieldFromScreen(screen),
  )
}

export const CustomFieldPreview = ({
  screen,
  previewApplication,
  previewFields,
  errorMessage,
  isMultiFieldChild,
  formatMessage,
}: CustomFieldPreviewProps) => {
  const layout = fieldPreviewLayoutProps(screen)
  const customFieldProps = useContext(CustomFieldPropsContext)
  const registry = previewFields ?? {}
  const componentName = screen.component ?? ''
  const PreviewCtrl = componentName !== '' ? registry[componentName] : undefined

  if (
    PreviewCtrl &&
    screen.type !== FieldTypes.CUSTOM &&
    TRANSLATION_WORKSPACE_UI_FIELD_TYPES.has(screen.type)
  ) {
    const builtField = buildPreviewFieldFromScreen(screen)
    if (builtField) {
      return (
        <Box {...layout}>
          <CustomFieldErrorBoundary
            key={screen.id}
            resetKey={screen.id}
            componentName={componentName}
            formatMessage={formatMessage}
          >
            <PreviewCtrl
              application={previewApplication}
              field={builtField}
              error={errorMessage}
              errors={{}}
              showFieldName={inferTranslationWorkspaceShowFieldName(
                screen,
                isMultiFieldChild,
              )}
              goToScreen={noop}
              refetch={noop}
            />
          </CustomFieldErrorBoundary>
        </Box>
      )
    }
  }

  if (screen.type === FieldTypes.CUSTOM && screen.component) {
    const CustomComponent = registry[screen.component]
    if (CustomComponent) {
      const mockField = buildMockCustomField(
        screen,
        customFieldProps[screen.id],
      )
      return (
        <Box {...layout}>
          <CustomFieldErrorBoundary
            key={screen.id}
            resetKey={screen.id}
            componentName={screen.component}
            formatMessage={formatMessage}
          >
            <CustomComponent
              application={previewApplication}
              field={mockField}
              error={undefined}
              errors={{}}
              goToScreen={noop}
              refetch={noop}
            />
          </CustomFieldErrorBoundary>
        </Box>
      )
    }
    return (
      <Box
        padding={2}
        border="standard"
        borderRadius="standard"
        background="blue100"
      >
        <Text variant="eyebrow" color="blue400">
          CUSTOM
        </Text>
        <Text variant="small">{screen.component}</Text>
      </Box>
    )
  }

  return null
}
