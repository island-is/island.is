import type { AppProps } from 'next/app'
import Head from 'next/head'

import { globalStyles } from '@island.is/island-ui/core'

import { getPublicRuntimeEnv } from '../environments/runtimeEnvironment'

import '@island.is/api/mocks'

globalStyles()

const IslandWebApp = ({ Component, pageProps }: AppProps) => {

  return (
    <>
      <Head>
        {/* Required by the IBM Watson web chat for correct rendering on mobile devices,
            see https://cloud.ibm.com/docs/watson-assistant?topic=watson-assistant-web-chat-architecture */}
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Component {...pageProps} />
    </>
  )
}

export default IslandWebApp
