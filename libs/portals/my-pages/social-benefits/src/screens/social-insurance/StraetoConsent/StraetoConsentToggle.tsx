import {
  Box,
  Text,
  ToggleSwitchButton,
  toast,
} from '@island.is/island-ui/core'
import { useLocale } from '@island.is/localization'
import { CardLoader } from '@island.is/portals/my-pages/core'
import { Problem } from '@island.is/react-spa/shared'
import { safeAwait } from '@island.is/shared/utils'
import { m } from '../../../lib/messages'
import {
  useSocialInsuranceStraetoConsentQuery,
  useUpdateSocialInsuranceStraetoConsentMutation,
} from './StraetoConsent.generated'

export const StraetoConsentToggle = () => {
  const { formatMessage } = useLocale()
  const { data, loading, error, refetch } =
    useSocialInsuranceStraetoConsentQuery()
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

  if (loading && !consent) {
    return <CardLoader />
  }

  if (error && !consent) {
    return <Problem error={error} noBorder={false} />
  }

  if (!consent?.canShare) {
    return null
  }

  const onChange = async (isSharing: boolean) => {
    if (updating) return

    const { error: updateError } = await safeAwait(
      updateConsent({
        variables: { input: { isSharing } },
        optimisticResponse: {
          updateSocialInsuranceStraetoConsent: isSharing,
        },
      }),
    )
    if (updateError) {
      toast.error(formatMessage(m.straetoConsentUpdateError))
      await safeAwait(refetch())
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
        <Text paddingTop={1}>
          {formatMessage(m.straetoConsentDescription)}
        </Text>
      </Box>
      <ToggleSwitchButton
        label={formatMessage(m.straetoConsentToggleLabel)}
        checked={consent.isSharing}
        onChange={onChange}
        hiddenLabel
      />
    </Box>
  )
}
