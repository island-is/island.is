import { NodeHtmlMarkdown } from 'node-html-markdown'
import { richTextFromMarkdown } from '@contentful/rich-text-from-markdown'

import { ReferenceFieldMappingProps } from './ReferenceFieldMapping'

export type FileData = string[][]

export const isPrimitiveField = (field: { type: string }) => {
  return (
    field.type === 'Symbol' ||
    field.type === 'Integer' ||
    field.type === 'Number' ||
    field.type === 'RichText'
  )
}

// Converts a spreadsheet cell into the value a primitive Contentful field expects
export const getPrimitiveFieldValue = async (
  fieldType: string,
  value: string | number,
) => {
  if (fieldType === 'RichText') {
    return convertHtmlToContentfulRichText(String(value ?? ''))
  }
  if (fieldType === 'Integer') {
    return typeof value === 'number' ? Math.round(value) : value
  }
  if (fieldType === 'Number' && typeof value === 'string') {
    const trimmed = value.trim()
    const parsed = Number(trimmed)
    return trimmed && Number.isFinite(parsed) ? parsed : value
  }
  return value
}

export const extractContentType = (
  field: ReferenceFieldMappingProps['referenceFieldMapping'][number],
) => {
  let validations = field.contentfulField.data.validations ?? []
  if (validations.length === 0) {
    validations = field.contentfulField.data.items?.validations ?? []
  }
  return validations.find((v) => v?.linkContentType)?.linkContentType?.[0] ?? ''
}

export const convertHtmlToContentfulRichText = async (html: string) => {
  const markdown = NodeHtmlMarkdown.translate(html || '')
  return richTextFromMarkdown(markdown)
}

export const downloadCsv = (csvContent: string, filename: string) => {
  const blob = new Blob([csvContent], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
