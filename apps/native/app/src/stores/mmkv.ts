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

// A backup can restore the files without their key, which lives in the
// Keystore or keychain. The storage then never opens and silently does
// nothing, so we move on to the next ID, which gets a new key.
const ENCRYPTED_STORAGE_IDS = [
  'default',
  'encrypted-2',
  'encrypted-3',
  'encrypted-4',
  'encrypted-5',
]
const OPEN_CHECK_KEY = 'opens'

/** An encrypted storage that opens, also after a backup restore. */
export const createEncryptedMMKVStorage = (
  ids = ENCRYPTED_STORAGE_IDS,
): MMKVInstance => {
  const [id, ...nextIds] = ids
  const storage = createMMKVStorage({ withEncryption: true, id })
  // A write returns true only once the storage is open.
  const opens = storage.setString(OPEN_CHECK_KEY, '1') === true
  if (opens || nextIds.length === 0) {
    return storage
  }
  return createEncryptedMMKVStorage(nextIds)
}

export const clearAllStorages = () => {
  storages.forEach((storage) => storage.clearStore())
}
