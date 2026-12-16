import { FormSystemForm } from '@island.is/api/schema'

export const canShowServiceSettings = (url?: string | null) => url !== 'zendesk'

export const showZendeskSettings = (url?: string | null) =>
  !url?.trim() || url === 'zendesk'

export const hasZendeskMappings = (form: FormSystemForm) =>
  showZendeskSettings(form.submissionServiceUrl) &&
  form.fields?.some(
    (field) =>
      field?.fieldSettings?.zendeskIsCustomField ||
      field?.fieldSettings?.zendeskCustomFieldId,
  )
