export const formatMessageLinkUrl = (url: string): string => {
  if (url.startsWith('http://')) {
    return url.replace('http://', 'https://')
  }
  return url.startsWith('https://') ? url : `https://${url}`
}
