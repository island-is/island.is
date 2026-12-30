import { useEffect, useState } from 'react'
import { ContentTypeProps } from 'contentful-management'
import { useCMA } from '@contentful/react-apps-toolkit'

export const useContentTypeData = (contentTypeId: string) => {
  const [contentTypeData, setContentTypeData] = useState<ContentTypeProps>()

  const cma = useCMA()
  useEffect(() => {
    let isCurrent = true
    // Clear the previous content type so its fields aren't shown while (or if) this one can't be loaded
    setContentTypeData(undefined)

    const fetchContentTypeData = async () => {
      try {
        const response = await cma.contentType.get({
          contentTypeId,
        })
        if (isCurrent) setContentTypeData(response)
      } catch {
        // The content type doesn't exist in this environment (or couldn't be fetched)
        if (isCurrent) setContentTypeData(undefined)
      }
    }
    fetchContentTypeData()

    return () => {
      isCurrent = false
    }
  }, [cma.contentType, contentTypeId])

  return contentTypeData
}
