import AsyncStorage from '@react-native-async-storage/async-storage'
import { ImageSourcePropType } from 'react-native'
import { create, StateCreator } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { useStore } from 'zustand/react'
import islandLogoSrc from '../assets/logo/logo-64w.png'
import organizations from '../graphql/cache/organizations.json'
import { getApolloClientAsync } from '../graphql/client'
import { ListOrganizationsDocument } from '../graphql/types/schema'
import { lowerCase } from '../lib/lowercase'
import { environmentStore } from './environment-store'
import { omit } from 'lodash'

interface Organization {
  id: string
  title: string
  shortTitle: string
  description: string
  slug: string
  tag: Array<{ id: string; title: string }>
  link: string
  logo: null | {
    id: string
    url: string
    title: string
    width: number
    height: number
  }
  query: string
}

interface OrganizationsStore {
  organizations: Organization[]
  getOrganizationLogoUrl(
    forName: string,
    size?: number,
    canReturnEmpty?: true,
  ): ImageSourcePropType | undefined
  getOrganizationLogoUrl(
    forName: string,
    size?: number,
    canReturnEmpty?: false,
  ): ImageSourcePropType
  getOrganizationLogoUrl(
    forName: string,
    size?: number,
    canReturnEmpty?: boolean,
  ): ImageSourcePropType | undefined
  getSenderLogo(
    sender: { logoUrl?: string | null } | null | undefined,
    size?: number,
  ): ImageSourcePropType
  getOrganizationNameBySlug(slug: string): string
  getOrganizationNameById(id?: string | null): string
  actions: {
    updateOriganizations(): Promise<void>
  }
}

function processItems(items: Omit<Organization, 'query'>[]) {
  return items.map((item) => ({
    ...(item || {}),
    query: lowerCase(item.title),
  }))
}

const logoCache = new Map()

const COAT_OF_ARMS_URL =
  'https://images.ctfassets.net/8k0h54kbe6bj/6XhCz5Ss17OVLxpXNVDxAO/d3d6716bdb9ecdc5041e6baf68b92ba6/coat_of_arms.svg'

export const organizationsStore = create<OrganizationsStore>()(
  persist(
    (set, get) => ({
      organizations: processItems(organizations),
      /**
       * Get the logo image source for an organization.
       * @param forName - The name of the organization.
       * @param size - The size of the logo.
       * @param canReturnEmpty - Whether to return an empty image if the logo is not found.
       */
      getOrganizationLogoUrl(
        forName: string,
        size = 100,
        canReturnEmpty = false,
      ) {
        if (size === 64 && forName === 'Stafrænt Ísland') {
          return islandLogoSrc
        }

        let c = logoCache.get(forName)

        if (!c) {
          const qs = lowerCase(String(forName).trim())
          const orgs = get().organizations

          let match = orgs.find((o) => o.query === qs)

          if (!match && !canReturnEmpty) {
            match = orgs.find((o) => o.logo?.title === 'Skjaldarmerki')
          }

          c = match?.logo?.url

          if (c) {
            if (!c.startsWith('https://')) {
              logoCache.set(forName, `https:${c}`)
            } else {
              logoCache.set(forName, c)
            }
          }
        }

        if (canReturnEmpty && !c) {
          return undefined
        }

        const url = c ?? COAT_OF_ARMS_URL
        const uri = `${url}?w=${size}&h=${size}&fit=pad&fm=png`

        return { uri }
      },
      getSenderLogo(
        sender: { logoUrl?: string | null } | null | undefined,
        size = 100,
      ) {
        const raw = sender?.logoUrl ?? COAT_OF_ARMS_URL
        const url = raw.startsWith('https://') ? raw : `https:${raw}`
        return { uri: `${url}?w=${size}&h=${size}&fit=pad&fm=png` }
      },
      getOrganizationNameBySlug(slug: string) {
        const org = get().organizations.find((o) => o.slug === slug)
        return org?.title ?? ''
      },
      getOrganizationNameById(id?: string | null) {
        const org = get().organizations.find((o) => o.id === id)
        return org?.title ?? ''
      },
      actions: {
        updateOriganizations: async () => {
          const client = await getApolloClientAsync()
          const environment = environmentStore.getState().environment
          if (environment.id !== 'mock') {
            const querySub = client
              .watchQuery({ query: ListOrganizationsDocument })
              .subscribe(({ data }) => {
                set({
                  organizations: processItems(data.getOrganizations.items),
                })
                querySub.unsubscribe()
              })
          }
        },
      },
    }),
    {
      name: 'organizations_02',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => omit(state, ['actions']),
    },
  ),
)

export const useOrganizationsStore = <U = OrganizationsStore>(
  selector?: (state: OrganizationsStore) => U,
) => useStore(organizationsStore, selector!)

organizationsStore.getState().actions.updateOriganizations()
