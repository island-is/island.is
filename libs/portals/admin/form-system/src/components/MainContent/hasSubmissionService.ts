export const hasSubmissionService = (url?: string | null) =>
  Boolean(url?.trim()) && url !== 'zendesk'
