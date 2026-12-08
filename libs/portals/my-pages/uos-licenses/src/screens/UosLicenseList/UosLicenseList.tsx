import { LocaleEnum, UosLicenseKind } from '@island.is/api/schema'
import { Box, Stack } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import {
  ActionCard,
  CardLoader,
  IntroWrapper,
  m,
} from '@island.is/portals/my-pages/core'
import { useOrganization } from '@island.is/portals/my-pages/graphql'
import { Problem } from '@island.is/react-spa/shared'

import {
  UOS_LICENSES_NAMESPACE,
  UOS_ORGANIZATION_SLUG,
} from '../../lib/constants'
import { messages } from '../../lib/messages'
import { UosLicensesPaths } from '../../lib/paths'
import { getStatusTag } from '../../lib/status'
import { useGetUosLicensesQuery } from './UosLicenseList.generated'

type Props = {
  kind: UosLicenseKind
}

const UosLicenseList = ({ kind }: Props) => {
  useNamespaces(UOS_LICENSES_NAMESPACE)
  const { formatMessage, formatDateFns, lang } = useLocale()
  const locale = lang === 'en' ? LocaleEnum.En : LocaleEnum.Is
  const { data: organization } = useOrganization(UOS_ORGANIZATION_SLUG)

  const { data, loading, error } = useGetUosLicensesQuery({
    variables: { input: { kind, locale } },
  })

  const isRegistration = kind === UosLicenseKind.REGISTRATION
  const detailPath = isRegistration
    ? UosLicensesPaths.RegistrationDetail
    : UosLicensesPaths.LicenseDetail
  const licenses = data?.uosLicenses?.data ?? []

  return (
    <IntroWrapper
      title={isRegistration ? m.uosRegistrations : m.uosLicensesList}
      intro={
        isRegistration ? messages.registrationsIntro : messages.licensesIntro
      }
      serviceProvider={{ slug: UOS_ORGANIZATION_SLUG }}
      desktopContentSpan="10/12"
    >
      {error && !loading && <Problem error={error} noBorder={false} />}
      {!error && loading && (
        <Box marginTop={6}>
          <CardLoader />
        </Box>
      )}
      {!error && !loading && !licenses.length && (
        <Problem
          type="no_data"
          title={formatMessage(m.noDataFound)}
          message={formatMessage(m.noDataFoundDetail)}
          imgSrc="./assets/images/coffee.svg"
          titleSize="h3"
          noBorder={false}
        />
      )}
      {!error && !loading && !!licenses.length && (
        <Box marginTop={6}>
          <Stack space={2}>
            {licenses.map((license) => {
              const { label, variant } = getStatusTag(
                license.status,
                formatMessage,
              )
              return (
                <ActionCard
                  key={license.id}
                  heading={license.title ?? license.id}
                  text={
                    license.issuedDate
                      ? `${formatMessage(messages.issuedDate)}: ${formatDateFns(
                          license.issuedDate,
                          'd. MMMM yyyy',
                        )}`
                      : undefined
                  }
                  tag={{ label, variant, outlined: true }}
                  cta={{
                    label: formatMessage(m.view),
                    variant: 'text',
                    url: detailPath.replace(
                      ':id',
                      encodeURIComponent(license.id),
                    ),
                  }}
                  image={{ type: 'image', url: organization?.logo?.url }}
                />
              )
            })}
          </Stack>
        </Box>
      )}
    </IntroWrapper>
  )
}

export default UosLicenseList
