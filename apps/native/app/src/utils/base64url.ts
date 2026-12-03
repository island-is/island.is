/** base64 as base64url (RFC 4648 §5), without padding. */
export const base64ToBase64url = (base64: string) =>
  base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** Bytes as base64url, without padding. */
export function bytesToBase64url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return base64ToBase64url(btoa(binary))
}
