import * as FileSystem from 'expo-file-system'
import * as Share from 'expo-sharing'

import { getAndRefreshToken } from '@/graphql/client'
import {
  clearLockScreenSuppression,
  suppressLockScreen,
} from '@/stores/auth-store'
import { isAndroid } from '@/utils/devices'
import { withTimeout } from '@/utils/with-timeout'

const DOWNLOAD_TIMEOUT_MS = 30_000

async function fetchAttachment(url: string, signal: AbortSignal) {
  const token = await getAndRefreshToken()
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
  if (!response.ok) {
    throw new Error(`Failed to download attachment (${response.status})`)
  }
  return {
    data: new Uint8Array(await response.arrayBuffer()),
    mimeType: response.headers.get('content-type') ?? undefined,
  }
}

interface DownloadHealthAttachmentProps {
  /** Download-service URL from the attachment (accepts an authorized POST) */
  url: string
  fileName: string
}

/**
 * Downloads a health conversation attachment (e.g. a certificate) from the
 * download service and opens the OS share sheet, like the inbox does for
 * PDF documents. Unlike inbox documents the content isn't available through
 * GraphQL, so the bytes are fetched from the download service with the same
 * bearer token the API client uses.
 */
export const downloadHealthAttachment = async ({
  url,
  fileName,
}: DownloadHealthAttachmentProps) => {
  if (isAndroid) {
    suppressLockScreen()
  }

  try {
    // Bounded, so a stalled download can't leave the lock screen suppressed
    // and the attachment chip stuck loading indefinitely. One that's given
    // up on stops.
    const controller = new AbortController()
    const { data, mimeType } = await withTimeout(
      fetchAttachment(url, controller.signal),
      DOWNLOAD_TIMEOUT_MS,
    ).finally(() => controller.abort())
    const cacheDir = new FileSystem.Directory(FileSystem.Paths.cache)
    const file = new FileSystem.File(cacheDir, fileName.replace(/[/\\]/g, '_'))
    file.write(data)

    await Share.shareAsync(file.uri, {
      dialogTitle: fileName,
      mimeType,
      UTI: mimeType, // For iOS, to specify the file type
    })
  } finally {
    if (isAndroid) {
      clearLockScreenSuppression()
    }
  }
}
