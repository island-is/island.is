import { Box, Divider, toast } from '@island.is/island-ui/core'
import { useLocale, useNamespaces } from '@island.is/localization'
import { safeAwait } from '@island.is/shared/utils'

import { mStraetoConsent } from '../../../lib/messages'
import { SettingsCard } from '../../NotificationSettings/cards/SettingsCard/SettingsCard'
import {
  useSocialInsuranceStraetoConsentQuery,
  useSocialInsuranceToggleStraetoConsentMutation,
} from './straetoConsent.generated'

export const StraetoConsent = () => {
  useNamespaces('sp.settings')
  const { formatMessage } = useLocale()
  const { data } = useSocialInsuranceStraetoConsentQuery()
  const [toggleConsent, { loading: toggling }] =
    useSocialInsuranceToggleStraetoConsentMutation({
      update: (cache, { data: result }) => {
        if (!result) return
        cache.modify({
          fields: {
            socialInsuranceStraetoConsent: () =>
              result.socialInsuranceToggleStraetoConsent,
          },
        })
      },
    })

  const consent = data?.socialInsuranceStraetoConsent

  // TODO: restore `!consent?.canShare` before PR
  if (!consent) {
    return null
  }

  const onChange = async () => {
    const { error } = await safeAwait(toggleConsent())
    if (error) {
      toast.error(formatMessage(mStraetoConsent.updateError))
    }
  }

  return (
    <>
      <Divider />
      <Box paddingTop={4}>
        <SettingsCard
          title={formatMessage(mStraetoConsent.title)}
          subtitle={formatMessage(mStraetoConsent.description)}
          toggleLabel={formatMessage(mStraetoConsent.ariaLabel)}
          checked={consent.isSharing}
          onChange={onChange}
          disabled={toggling}
        />
      </Box>
    </>
  )
}
