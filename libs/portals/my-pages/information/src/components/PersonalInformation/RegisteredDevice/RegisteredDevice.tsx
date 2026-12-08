import { useState } from 'react'

import { Box, Button, Text, toast } from '@island.is/island-ui/core'
import { Features } from '@island.is/feature-flags'
import { useLocale } from '@island.is/localization'
import { useUserInfo } from '@island.is/react-spa/bff'
import { Problem } from '@island.is/react-spa/shared'
import { useFeatureFlag } from '@island.is/react/feature-flags'
import { Modal } from '@island.is/react/components'

import { mRegisteredDevice } from '../../../lib/messages'
import { InputSection } from '../Forms/ProfileForm/components/InputSection'
import {
  GetAuthAppLoginsQuery,
  useGetAuthAppLoginsQuery,
  useRemoveAuthAppLoginMutation,
} from './RegisteredDevice.generated'

type Device = NonNullable<GetAuthAppLoginsQuery['authAppLogins']>[number]

/** Only for the person's own session: their devices are not shown while acting for someone. */
export const useShowRegisteredDevice = () => {
  const { profile } = useUserInfo()
  const { value: enabled } = useFeatureFlag(
    Features.isMyPagesAppLoginsEnabled,
    false,
  )

  return enabled && !profile.actor
}

export const RegisteredDevice = () => {
  const { formatMessage, formatDateFns } = useLocale()
  const [toRemove, setToRemove] = useState<Device>()

  const { data, loading, error, refetch } = useGetAuthAppLoginsQuery({
    fetchPolicy: 'network-only',
  })
  const [
    removeAppLogin,
    { loading: removing },
  ] = useRemoveAuthAppLoginMutation()

  const devices = data?.authAppLogins ?? []

  const deviceName = (device: Device) =>
    device.deviceName ?? formatMessage(mRegisteredDevice.unknownDevice)

  const remove = async () => {
    if (!toRemove) return
    const { id } = toRemove
    try {
      await removeAppLogin({ variables: { input: { id } } })
      toast.success(formatMessage(mRegisteredDevice.removed))
    } catch {
      toast.error(formatMessage(mRegisteredDevice.removeError))
    }
    setToRemove((current) => (current?.id === id ? undefined : current))
    refetch()
  }

  return (
    <InputSection
      title={formatMessage(mRegisteredDevice.title)}
      text={formatMessage(mRegisteredDevice.intro)}
      loading={loading}
      divider={false}
    >
      {error && <Problem size="small" error={error} />}
      {!error && devices.length === 0 && (
        <Box
          border="standard"
          borderRadius="large"
          paddingX={3}
          paddingY={2}
          display="flex"
          alignItems="center"
          justifyContent="spaceBetween"
          columnGap={3}
        >
          <Box paddingY={2}>
            <Text variant="h4" as="h3" marginBottom={1}>
              {formatMessage(mRegisteredDevice.emptyTitle)}
            </Text>
            <Text>{formatMessage(mRegisteredDevice.emptyText)}</Text>
          </Box>
          <Box display={['none', 'block']} flexShrink={0}>
            <img
              src="./assets/images/digitalServices.svg"
              alt=""
              width={140}
              height={144}
            />
          </Box>
        </Box>
      )}
      {!error && devices.length > 0 && (
        <Box display="flex" flexDirection="column" rowGap={2}>
          {devices.map((device) => (
            <Box
              key={device.id}
              border="standard"
              borderRadius="large"
              paddingX={2}
              paddingY={[2, 3]}
              display="flex"
              flexDirection={['column', 'row']}
              justifyContent="spaceBetween"
              alignItems={['flexStart', 'center']}
              rowGap={2}
              columnGap={3}
            >
              <Box>
                <Text variant="h4" as="h3">
                  {deviceName(device)}
                </Text>
                <Text variant="small">
                  {formatMessage(mRegisteredDevice.registered, {
                    date: formatDateFns(device.created, 'd. MMMM yyyy'),
                  })}
                </Text>
              </Box>
              <Button
                variant="text"
                size="small"
                colorScheme="destructive"
                icon="trash"
                iconType="outline"
                onClick={() => setToRemove(device)}
              >
                {formatMessage(mRegisteredDevice.remove)}
              </Button>
            </Box>
          ))}
        </Box>
      )}
      {toRemove && (
        <Modal
          id="remove-registered-device"
          label={formatMessage(mRegisteredDevice.remove)}
          isVisible
          onClose={() => setToRemove(undefined)}
          closeButtonLabel={formatMessage(mRegisteredDevice.cancel)}
        >
          <Box paddingY={3} paddingX={[0, 8]}>
            <Text variant="h3" as="h2">
              {formatMessage(mRegisteredDevice.remove)}
            </Text>
            <Text marginTop={1}>
              {formatMessage(mRegisteredDevice.removeText, {
                device: deviceName(toRemove),
              })}
            </Text>
            <Box
              display="flex"
              justifyContent="spaceBetween"
              alignItems="center"
              marginTop={4}
            >
              <Button
                variant="ghost"
                size="small"
                onClick={() => setToRemove(undefined)}
              >
                {formatMessage(mRegisteredDevice.cancel)}
              </Button>
              <Button
                colorScheme="destructive"
                size="small"
                loading={removing}
                onClick={remove}
              >
                {formatMessage(mRegisteredDevice.remove)}
              </Button>
            </Box>
          </Box>
        </Modal>
      )}
    </InputSection>
  )
}
