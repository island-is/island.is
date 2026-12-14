import { MMKVInstance, MMKVLoader } from 'react-native-mmkv-storage'

const storages: MMKVInstance[] = []

export const createMMKVStorage = ({
  withEncryption = false,
  id,
}: {
  withEncryption?: boolean
  /** Its own instance: one is either encrypted or not, from the start. */
  id?: string
} = {}): MMKVInstance => {
  const loader = id ? new MMKVLoader().withInstanceID(id) : new MMKVLoader()
  const storage = withEncryption
    ? loader
        .withEncryption() // Generates a random key and stores it securely in Keychain
        .initialize()
    : loader.initialize()

  storages.push(storage)

  return storage
}

export const clearAllStorages = () => {
  storages.forEach((storage) => storage.clearStore())
}
