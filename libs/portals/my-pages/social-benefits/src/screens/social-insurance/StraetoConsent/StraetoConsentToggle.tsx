import {
  Box,
  Text,
  ToggleSwitchButton,
  toast,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { safeAwait } from '@island.is/shared/utils'
import { m } from '../../../lib/messages'
import {
  useSocialInsuranceStraetoConsentQuery,
  useUpdateSocialInsuranceStraetoConsentMutation,
} from './StraetoConsent.generated'

export const StraetoConsentToggle = () => {
  const { formatMessage } = useLocale()
  const { data } = useSocialInsuranceStraetoConsentQuery()
  const [updateConsent, { loading: updating }] =
    useUpdateSocialInsuranceStraetoConsentMutation({
      update: (cache, { data: result }) => {
        if (!result) return
        cache.modify({
          fields: {
            socialInsuranceStraetoConsent: (existing) => ({
              ...existing,
              isSharing: result.updateSocialInsuranceStraetoConsent,
            }),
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
          updateSocialInsuranceStraetoConsent: isSharing,
        },
      }),
    )
    if (error) {
      toast.error(formatMessage(m.straetoConsentUpdateError))
    }
  }

  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="spaceBetween"
      columnGap={3}
    >
      <Text variant="medium">
        {formatMessage(m.straetoConsentDescription)}
      </Text>
      <ToggleSwitchButton
        label={formatMessage(m.straetoConsentToggleLabel)}
        checked={consent.isSharing}
        onChange={onChange}
        hiddenLabel
      />
    </Box>
  )
}
