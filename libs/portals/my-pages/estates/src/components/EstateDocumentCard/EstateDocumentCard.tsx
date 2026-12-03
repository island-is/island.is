import { ActionCard } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { formatDateOnly, m } from '@island.is/portals/my-pages/core'

import { EstateDocumentFragmentFragment } from '../../lib/fragments.generated'

export const EstateDocumentCard = ({
  document,
  onView,
}: {
  document: EstateDocumentFragmentFragment
  onView: (pdf: { url: string; title?: string }) => void
}) => {
  const { formatMessage } = useLocale()
  const downloadUrl = document.downloadServiceUrl
  const url = document.requestAction?.url
  const label = document.requestAction?.label

  return (
    <ActionCard
      heading={document.name ?? ''}
      text={
        document.documentDate
          ? formatDateOnly(document.documentDate)
          : undefined
      }
      tag={
        document.availability
          ? // TODO: map availability to tag variant once the values are known (Vantar red, Beðið yellow, Móttekið mint)
            {
              label: document.availability,
              variant: 'blue',
              outlined: true,
            }
          : undefined
      }
      cta={
        downloadUrl
          ? {
              label: formatMessage(m.view),
              ariaLabel: document.name
                ? `${formatMessage(m.view)}: ${document.name}`
                : formatMessage(m.view),
              variant: 'text',
              icon: 'copy',
              iconType: 'outline',
              onClick: () =>
                onView({
                  url: downloadUrl,
                  title: document.name ?? undefined,
                }),
            }
          : url && label
          ? {
              label,
              ariaLabel: document.name ? `${label}: ${document.name}` : label,
              variant: 'text',
              icon: 'arrowForward',
              onClick: () => window.open(url, '_blank', 'noopener,noreferrer'),
            }
          : undefined
      }
    />
  )
}
