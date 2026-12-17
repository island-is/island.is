export const formatMessageLinkUrl = (url: string): string =>
  /^https?:\/\//i.test(url)
    ? url.replace(/^https?:\/\//i, 'https://')
    : `https://${url}`
