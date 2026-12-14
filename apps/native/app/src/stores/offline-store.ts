import { create } from 'zustand'
import { useStore } from 'zustand/react'
import { isDefined } from '../utils/is-defined'

interface OfflineState {
  pastIsConnected: boolean
  isConnected: boolean | null
  bannerVisible: boolean
  bannerHasBeenShown: boolean
  /**
   * The app was opened without a connection, with biometrics on the phone
   * only: it has no tokens, shows saved data and sends no requests, until it
   * connects with biometrics against IAS.
   */
  isOfflineSession: boolean
}

interface OfflineActions {
  toggleBanner(show: boolean): void
  setIsConnected(isConnected: boolean): void
  setNetInfoNoConnection(): void
  setBannerHasBeenShown(bannerHasBeenShown: boolean): void
  resetConnectionState(): void
}

export type OfflineStore = OfflineState & {
  actions: OfflineActions
}

export const offlineStore = create<OfflineStore>((set) => ({
  pastIsConnected: true,
  isConnected: false,
  bannerVisible: false,
  bannerHasBeenShown: false,
  isOfflineSession: false,

  actions: {
    setIsConnected: (isConnected) =>
      set((state) => ({ isConnected, pastIsConnected: !!state.isConnected })),

    setNetInfoNoConnection: () =>
      set(({ isConnected }) => ({
        pastIsConnected: isDefined(isConnected) ? !isConnected : true,
        isConnected: false,
        bannerVisible: true,
      })),

    toggleBanner: (show) => set((state) => ({ bannerVisible: show })),

    setBannerHasBeenShown: (bannerHasBeenShown) =>
      set((state) => ({ bannerHasBeenShown })),

    resetConnectionState: () =>
      set((state) => ({
        pastIsConnected: true,
        isConnected: true,
        // Opened without a connection, a banner that's up stays: it offers
        // to connect once the connection gets through.
        bannerVisible: state.isOfflineSession && state.bannerVisible,
        bannerHasBeenShown: false,
      })),
  },
}))

export const useOfflineStore = <U = OfflineStore>(
  selector?: (state: OfflineStore) => U,
) => useStore(offlineStore, selector!)
export const useOfflineActions = () =>
  useStore(offlineStore, (store) => store.actions)
