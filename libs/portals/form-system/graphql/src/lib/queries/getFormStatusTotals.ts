import { gql } from '@apollo/client'
import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

interface FormStatusTotalsResponse {
  formSystemFormStatusTotals: {
    published: number
    inDevelopment: number
    publishedBeingChanged: number
  } | null
}

export const GET_FORM_STATUS_TOTALS = gql`
  query FormSystemFormStatusTotals {
    formSystemFormStatusTotals {
      published
      inDevelopment
      publishedBeingChanged
    }
  }
` as TypedDocumentNode<FormStatusTotalsResponse, Record<string, never>>
