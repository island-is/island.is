import { useId } from 'react'
import type { Node } from 'slate'
import { DialogsAPI } from '@contentful/app-sdk'
import { FormControl } from '@contentful/f36-components'

import type { CalculatorLocalizedMarkdown } from '@island.is/tax-calculators'

import { MarkdownEditor } from '../../../translation-namespace/components/MarkdownEditor'
import { unifyAndDeserialize } from '../../../translation-namespace/utils/deserialize'
import { serializeAndFormat } from '../../../translation-namespace/utils/serialize'
import type { CalculatorTokenOption } from '../tokens'
import { unknownTokens } from '../tokens'
import { isBlankMarkdown } from '../utils'
import { InsertValueMenu } from './InsertValueMenu'
import { TokenPreview } from './TokenPreview'

const LOCALES: { id: 'is' | 'en'; suffix: string }[] = [
  { id: 'is', suffix: 'Icelandic' },
  { id: 'en', suffix: 'English' },
]

interface Props {
  rowKey: string
  label: string
  value?: CalculatorLocalizedMarkdown
  isDisabled?: boolean
  dialogs: DialogsAPI
  tokenOptions?: CalculatorTokenOption[]
  onChange: (next: CalculatorLocalizedMarkdown) => void
}

export const LocalizedMarkdownFields = ({
  rowKey,
  label,
  value,
  isDisabled,
  dialogs,
  tokenOptions,
  onChange,
}: Props) => {
  const baseId = useId()
  const setLocale = (locale: 'is' | 'en', markdown: string) => {
    const trimmed = isBlankMarkdown(markdown) ? '' : markdown
    onChange({
      is: locale === 'is' ? trimmed : value?.is ?? '',
      en: locale === 'en' ? trimmed : value?.en,
    })
  }

  return (
    <>
      {LOCALES.map((locale) => {
        const localeLabel = `${label} (${locale.suffix})`
        const markdown = value?.[locale.id]
        const tokens = tokenOptions ? unknownTokens(markdown, tokenOptions) : []
        const messageId = `${baseId}-${locale.id}-tokens`
        return (
          <FormControl
            key={locale.id}
            marginBottom="none"
            isInvalid={tokens.length > 0}
          >
            <FormControl.Label>{localeLabel}</FormControl.Label>
            <MarkdownEditor
              /* Remounts the uncontrolled editor for each row and locale. */
              key={`${rowKey}-${locale.id}`}
              value={unifyAndDeserialize(markdown)}
              dialogs={dialogs}
              readOnly={isDisabled}
              ariaLabel={localeLabel}
              ariaInvalid={tokens.length > 0}
              ariaDescribedBy={tokens.length > 0 ? messageId : undefined}
              onChange={(next: Node[]) => {
                const serialized = serializeAndFormat(
                  next as Parameters<typeof serializeAndFormat>[0],
                )
                /* Ignores Slate selection changes. */
                if (serialized === (markdown ?? '')) return
                setLocale(locale.id, serialized)
              }}
            >
              {tokenOptions && tokenOptions.length > 0 && (
                <InsertValueMenu
                  options={tokenOptions}
                  targetLabel={localeLabel}
                />
              )}
            </MarkdownEditor>
            {tokenOptions && markdown && (
              <TokenPreview
                markdown={markdown}
                options={tokenOptions}
                label={`Preview (${locale.suffix})`}
              />
            )}
            <div aria-live="polite" id={messageId}>
              {tokens.map((token) => (
                <FormControl.ValidationMessage key={token}>
                  {token} in {localeLabel} isn&apos;t a value this calculator
                  has here.
                </FormControl.ValidationMessage>
              ))}
            </div>
          </FormControl>
        )
      })}
    </>
  )
}
