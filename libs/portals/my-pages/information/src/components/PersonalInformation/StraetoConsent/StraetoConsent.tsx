import { Box, Divider, toast } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { safeAwait } from '@island.is/shared/utils'

import { mStraetoConsent } from '../../../lib/messages'
import { SettingsCard } from '../../NotificationSettings/cards/SettingsCard/SettingsCard'
import {
  useSocialInsuranceStraetoConsentQuery,
  useUpdateSocialInsuranceStraetoConsentMutation,
} from './straetoConsent.generated'

export const StraetoConsent = () => {
  const { formatMessage } = useLocale()
  const { data } = useSocialInsuranceStraetoConsentQuery()
  const [updateConsent, { loading: updating }] =
    useUpdateSocialInsuranceStraetoConsentMutation({
      update: (cache, { data: result }) => {
        if (!result) return
        cache.modify({
          fields: {
            socialInsuranceStraetoConsent: () =>
              result.updateSocialInsuranceStraetoConsent,
          },
        })
      },
    })

  const consent = data?.socialInsuranceStraetoConsent

  if (!consent?.canShare) {
    return null
  }

  const onChange = async (isSharing: boolean) => {
    if (updating) return

    const { error } = await safeAwait(
      updateConsent({
        variables: { input: { isSharing } },
        optimisticResponse: {
          updateSocialInsuranceStraetoConsent: { ...consent, isSharing },
        },
      }),
    )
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
          titleAs="h2"
          checked={consent.isSharing}
          onChange={onChange}
        />
      </Box>
    </>
  )
}
