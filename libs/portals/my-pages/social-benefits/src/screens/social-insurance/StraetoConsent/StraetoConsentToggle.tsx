import { Box, Text, ToggleSwitchButton, toast } from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { CardLoader } from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'
import { safeAwait } from '@island.is/shared/utils'
import { useRef } from 'react'
import { m } from '../../../lib/messages'
import {
  SocialInsuranceIsSharingWithStraetoDocument,
  useSocialInsuranceIsSharingWithStraetoQuery,
  useUpdateSocialInsuranceStraetoConsentMutation,
} from './StraetoConsent.generated'

export const StraetoConsentToggle = () => {
  const { formatMessage } = useLocale()
  const { data, loading, error, refetch } =
    useSocialInsuranceIsSharingWithStraetoQuery()
  const saving = useRef(false)
  const [updateConsent] = useUpdateSocialInsuranceStraetoConsentMutation({
    update: (cache, { data: result }) => {
      if (!result) return
      cache.writeQuery({
        query: SocialInsuranceIsSharingWithStraetoDocument,
        data: {
          socialInsuranceIsSharingWithStraeto:
            result.updateSocialInsuranceStraetoConsent,
        },
      })
    },
  })

  const isSharing = data?.socialInsuranceIsSharingWithStraeto

  if (loading && !data) {
    return <CardLoader />
  }

  if (error || typeof isSharing !== 'boolean') {
    return <Problem error={error} noBorder={false} />
  }

  const onChange = async (checked: boolean) => {
    if (saving.current) return
    saving.current = true

    try {
      const { data: result, error: updateError } = await safeAwait(
        updateConsent({
          variables: { input: { isSharing: checked } },
          optimisticResponse: {
            updateSocialInsuranceStraetoConsent: checked,
          },
        }),
      )
      if (updateError) {
        toast.error(formatMessage(m.straetoConsentUpdateError))
        await safeAwait(refetch())
        return
      }
      if (result?.data?.updateSocialInsuranceStraetoConsent !== checked) {
        toast.error(formatMessage(m.straetoConsentUpdateError))
      }
    } finally {
      saving.current = false
    }
  }

  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="spaceBetween"
      columnGap={3}
      borderColor="blue200"
      borderWidth="standard"
      borderRadius="large"
      paddingX={[2, 3, 4]}
      paddingY={[2, 3]}
    >
      <Box>
        <Text variant="h4" as="h2">
          {formatMessage(m.straetoConsentToggleLabel)}
        </Text>
        <Text paddingTop={1}>{formatMessage(m.straetoConsentDescription)}</Text>
      </Box>
      <ToggleSwitchButton
        label={formatMessage(m.straetoConsentToggleLabel)}
        checked={isSharing}
        onChange={onChange}
        hiddenLabel
      />
    </Box>
  )
}
