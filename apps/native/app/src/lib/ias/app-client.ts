import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Application from 'expo-application'
import * as Device from 'expo-device'
import { Platform } from 'react-native'
import Keychain from 'react-native-keychain'
import { getBrowserClientId, getClientId, getConfig } from '../../config'
import { createMMKVStorage } from '../../stores/mmkv'
import { createIasClient, revokeBrowserRefreshToken } from './client'
import { deviceKeysIasDevice } from './device'
import { createMockIasClient } from './mock'
import type { IasClient, IasStorage, StoredAttestation } from './types'

const KEYCHAIN_SERVICE = 'is.island.ias-attestation'
// isBiometricsEnabled reads it, so it can't wait for the keychain.
const BIOMETRIC_KEY_PENDING = 'biometricKeyPending'
const flags = createMMKVStorage({ id: 'ias' })
// Not in `flags`: a logout clears the MMKV storages, and this has to outlast
// it.
const INSTALLATION_ID_KEY = 'ias_installation_id'

const iasStorage: IasStorage = {
  async getAttestation() {
    const item = await Keychain.getGenericPassword({
      service: KEYCHAIN_SERVICE,
    })
    return item ? (JSON.parse(item.password) as StoredAttestation) : null
  },
  async setAttestation(attestation) {
    await Keychain.setGenericPassword(
      'attestation',
      JSON.stringify(attestation),
      {
        service: KEYCHAIN_SERVICE,
        accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      },
    )
  },
  isBiometricKeyPending: () => flags.getBool(BIOMETRIC_KEY_PENDING) === true,
  setBiometricKeyPending(pending) {
    if (pending) {
      flags.setBool(BIOMETRIC_KEY_PENDING, true)
    } else {
      flags.removeItem(BIOMETRIC_KEY_PENDING)
    }
  },
  getInstallationId: () => AsyncStorage.getItem(INSTALLATION_ID_KEY),
  setInstallationId: (id) => AsyncStorage.setItem(INSTALLATION_ID_KEY, id),
}

/** Revokes a refresh token from older versions' browser login. */
export async function revokeBrowserLogin(refreshToken: string) {
  const { id, idsIssuer: issuer } = getConfig()
  if (id === 'mock') {
    return
  }
  await revokeBrowserRefreshToken({
    issuer,
    clientId: getBrowserClientId(),
    refreshToken,
  })
}

/** Native login tokens are DPoP-bound to the install key; browser ones aren't. */
export function isNativeLogin(tokens: { tokenType?: string } | undefined) {
  return tokens?.tokenType === 'DPoP'
}

/**
 * The phone's model as people know it, e.g. "iPhone 16 Pro". Android has no
 * such names, so its maker goes in front unless the model says it already:
 * "Samsung SM-S918B". Not the name the person gave the phone, which can be
 * theirs.
 */
function getDeviceName() {
  const model = Device.modelName
  const maker = Device.manufacturer
  if (!model || Platform.OS !== 'android' || !maker) {
    return model ?? undefined
  }
  if (model.toLowerCase().startsWith(maker.toLowerCase())) {
    return model
  }
  return `${maker.charAt(0).toUpperCase()}${maker.slice(1)} ${model}`
}

let current: { key: string; client: IasClient } | undefined

/** The client for the selected environment. */
export function getIasClient(): IasClient {
  const { id, idsIssuer: issuer, idsScopes } = getConfig()
  const clientId = getClientId()
  const key = `${id} ${issuer} ${clientId}`
  if (current?.key !== key) {
    current = {
      key,
      client:
        id === 'mock'
          ? createMockIasClient()
          : createIasClient({
              issuer,
              clientId,
              scopes: idsScopes,
              // IAS tidies up the model name itself.
              deviceDetails: {
                appVersion: Application.nativeApplicationVersion ?? undefined,
                osVersion: Device.osVersion ?? undefined,
                deviceModel:
                  (Platform.OS === 'ios' ? Device.modelId : Device.modelName) ??
                  undefined,
              },
              deviceName: getDeviceName(),
              device: deviceKeysIasDevice,
              storage: iasStorage,
            }),
    }
  }
  return current.client
}
