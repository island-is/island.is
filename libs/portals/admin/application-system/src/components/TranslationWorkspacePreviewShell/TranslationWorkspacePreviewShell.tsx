import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  InMemoryCache,
  Observable,
} from '@apollo/client'
import {
  FormProvider,
  useForm,
  type DefaultValues,
  type FieldValues,
} from 'react-hook-form'
import { IntlProvider } from 'react-intl'
import type { FormValue } from '@island.is/application/types'
import { FormAlertBannerSlotContext } from '@island.is/application/ui-components'
import { Box } from '@island.is/island-ui/core'
import type { Locale } from '@island.is/shared/types'
import { LocaleContext } from '@island.is/localization'
import { noop } from '../../utils/translationWorkspaceFieldConstants'
import type {
  MessageDescriptor,
  ResolvePreviewString,
  ScreenIntrospection,
} from '../../types/translationWorkspace'
import { buildTranslationWorkspacePreviewIntlMessages } from '../../utils/translationWorkspacePreviewIntlMessages'

const previewApolloClient = new ApolloClient({
  cache: new InMemoryCache(),
  link: new ApolloLink(
    (operation) =>
      new Observable(() => {
        console.info(
          `Translation preview blocked network call (${operation.operationName})`,
        )
      }),
  ),
})

const collectScreenFieldIdsDeep = (
  screens: ScreenIntrospection[],
): string[] => {
  const ids: string[] = []
  const seen = new Set<string>()

  const visit = (s: ScreenIntrospection) => {
    if (s.id && !seen.has(s.id)) {
      seen.add(s.id)
      ids.push(s.id)
    }
    if (Array.isArray(s.children)) {
      for (const c of s.children) visit(c)
    }
  }

  for (const s of screens) {
    visit(s)
  }
  return ids
}

const buildTranslationWorkspacePreviewDefaultValues = (
  previewScreens: ScreenIntrospection[],
  previewFieldValues: Record<string, string>,
  previewAnswers?: FormValue,
): Record<string, unknown> => {
  const values: Record<string, unknown> = { ...previewAnswers }
  const ids = collectScreenFieldIdsDeep(previewScreens)
  for (const id of ids) {
    const answer = previewAnswers?.[id]
    values[id] =
      previewFieldValues[id] ?? (typeof answer === 'string' ? '' : answer ?? '')
  }
  return values
}

interface TranslationWorkspacePreviewShellProps {
  activeLocale: 'is' | 'en'
  previewScreens: ScreenIntrospection[]
  previewFieldValues: Record<string, string>
  previewAnswers?: FormValue
  resolvePreviewString: ResolvePreviewString
  extraMessageDescriptors?: MessageDescriptor[]
  children: ReactNode
}

/**
 * Binds `@island.is/application/ui-fields` hooks to Translation Workspace locale and copy:
 * overrides `IntlProvider` + `LocaleContext` for preview subtree only (no Apollo `LocaleProvider`).
 */
export const TranslationWorkspacePreviewShell = ({
  activeLocale,
  previewScreens,
  previewFieldValues,
  previewAnswers,
  resolvePreviewString,
  extraMessageDescriptors,
  children,
}: TranslationWorkspacePreviewShellProps) => {
  const [alertBannerSlot, setAlertBannerSlot] = useState<HTMLElement | null>(
    null,
  )
  const messages = useMemo(
    () =>
      buildTranslationWorkspacePreviewIntlMessages(
        previewScreens,
        resolvePreviewString,
        extraMessageDescriptors,
      ),
    [previewScreens, resolvePreviewString, extraMessageDescriptors],
  )

  const defaultValues = useMemo(
    () =>
      buildTranslationWorkspacePreviewDefaultValues(
        previewScreens,
        previewFieldValues,
        previewAnswers,
      ),
    [previewScreens, previewFieldValues, previewAnswers],
  )

  const methods = useForm({
    mode: 'onBlur',
    defaultValues: defaultValues as DefaultValues<FieldValues>,
  })

  useEffect(() => {
    methods.reset(defaultValues as DefaultValues<FieldValues>)
  }, [defaultValues, activeLocale])

  const localeCtx = useMemo(
    () => ({
      lang: activeLocale as Locale,
      loadingMessages: false,
      loadedNamespaces: [] as string[],
      messages,
      loadMessages: noop as (namespaces: string | string[]) => void,
      changeLanguage: noop as (lang: Locale) => void,
    }),
    [activeLocale, messages],
  )

  return (
    <ApolloProvider client={previewApolloClient}>
      <LocaleContext.Provider value={localeCtx}>
        <IntlProvider
          locale={activeLocale}
          messages={messages}
          defaultLocale="is"
        >
          <FormProvider {...methods}>
            <Box ref={setAlertBannerSlot} />
            <FormAlertBannerSlotContext.Provider value={alertBannerSlot}>
              {children}
            </FormAlertBannerSlotContext.Provider>
          </FormProvider>
        </IntlProvider>
      </LocaleContext.Provider>
    </ApolloProvider>
  )
}
