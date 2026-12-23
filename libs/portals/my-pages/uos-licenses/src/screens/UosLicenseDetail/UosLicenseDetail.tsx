import { useParams } from 'react-router-dom'

import { LocaleEnum } from '@island.is/api/schema'

import { AlertMessage } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  InfoLine,
  InfoLineStack,
  IntroWrapper,
  LinkButton,
  m,
} from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'

import { StatusTag } from '../../components/StatusTag/StatusTag'
import {
  UOS_LICENSES_NAMESPACE,
  UOS_ORGANIZATION_SLUG,
} from '../../lib/constants'
import { formatCalendarDate } from '../../lib/date'
import { messages } from '../../lib/messages'
import { useGetUosLicenseQuery } from './UosLicenseDetail.generated'

type UseParams = {
  id: string
}

const UosLicenseDetail = () => {
  useNamespaces(UOS_LICENSES_NAMESPACE)
  const { id } = useParams() as UseParams
  const { formatMessage, lang } = useLocale()
  const locale = lang === 'en' ? LocaleEnum.En : LocaleEnum.Is

  const { data, loading, error } = useGetUosLicenseQuery({
    variables: { input: { id, locale } },
  })

  const license = data?.uosLicense
  const formatDate = (date?: string | null) =>
    date ? formatCalendarDate(date, lang) : undefined

  return (
    <IntroWrapper
      title={license?.title ?? license?.id ?? ''}
      loading={loading}
      buttonGroup={
        license?.documentUrl
          ? {
              actions: [
                <LinkButton
                  key="license-document"
                  variant="utility"
                  to={license.documentUrl}
                  text={formatMessage(messages.viewLicense)}
                  icon="document"
                />,
              ],
            }
          : undefined
      }
      serviceProvider={{
        slug: UOS_ORGANIZATION_SLUG,
        tooltip: formatMessage(messages.serviceProviderTooltip),
      }}
      desktopContentSpan="10/12"
    >
      {error && !loading && (
        <AlertMessage
          type="warning"
          title={formatMessage(m.couldNotFetchAllItems)}
          message={formatMessage(messages.fetchError)}
        />
      )}
      {!error && !loading && !license && (
        <Problem type="not_found" noBorder={false} />
      )}
      {!error && (loading || license) && (
        <InfoLineStack space={1}>
          <InfoLine
            loading={loading}
            label={messages.licensee}
            content={license?.licensees.join(', ')}
          />
          {(loading || license?.type) && (
            <InfoLine
              loading={loading}
              label={messages.type}
              content={license?.type ?? ''}
            />
          )}
          <InfoLine
            loading={loading}
            label={messages.offshore}
            content={formatMessage(
              license?.offshore ? messages.yes : messages.no,
            )}
          />
          {(loading || license?.issuer) && (
            <InfoLine
              loading={loading}
              label={messages.issuer}
              content={license?.issuer ?? ''}
            />
          )}
          {(loading || license?.issuedDate) && (
            <InfoLine
              loading={loading}
              label={messages.issuedDate}
              content={formatDate(license?.issuedDate)}
            />
          )}
          {(loading || license?.validFrom) && (
            <InfoLine
              loading={loading}
              label={messages.validFrom}
              content={formatDate(license?.validFrom)}
            />
          )}
          {(loading || license?.validTo) && (
            <InfoLine
              loading={loading}
              label={messages.validTo}
              content={formatDate(license?.validTo)}
            />
          )}
          <InfoLine
            loading={loading}
            label={messages.status}
            content={license ? <StatusTag status={license.status} /> : ''}
          />
        </InfoLineStack>
      )}
    </IntroWrapper>
  )
}

export default UosLicenseDetail
