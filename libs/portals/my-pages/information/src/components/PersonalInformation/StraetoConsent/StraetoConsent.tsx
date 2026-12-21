import {
  Box,
  Divider,
  Text,
  ToggleSwitchButton,
  toast,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { safeAwait } from '@island.is/shared/utils'

import { mStraetoConsent } from '../../../lib/messages'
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
      toast.error(formatMessage(mStraetoConsent.updateError))
    }
  }

  return (
    <>
      <Divider />
      <Box
        paddingTop={4}
        display="flex"
        alignItems="center"
        justifyContent="spaceBetween"
        columnGap={3}
      >
        <Box>
          <Text variant="h5" as="h2" marginBottom={1}>
            {formatMessage(mStraetoConsent.title)}
          </Text>
          <Text variant="medium">
            {formatMessage(mStraetoConsent.description)}
          </Text>
        </Box>
        <ToggleSwitchButton
          label={formatMessage(mStraetoConsent.title)}
          checked={consent.isSharing}
          onChange={onChange}
          hiddenLabel
        />
      </Box>
    </>
  )
}
