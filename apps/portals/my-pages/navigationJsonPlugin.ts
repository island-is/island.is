import { join } from 'node:path'
import { build, type Plugin } from 'vite'

import type { PortalNavigationItem } from '@island.is/portals/core'

import { toNavigationJson } from './src/lib/navigationJson'

const loadMainNavigation = async (
  workspaceRoot: string,
): Promise<PortalNavigationItem> => {
  const result = await build({
    configFile: false,
    root: workspaceRoot,
    logLevel: 'warn',
    resolve: { tsconfigPaths: true },
    ssr: { noExternal: true },
    build: {
      ssr: join(__dirname, 'src/lib/masterNavigation.ts'),
      write: false,
      rolldownOptions: { output: { format: 'es' } },
    },
  })
  const outputs = Array.isArray(result)
    ? result
    : 'output' in result
    ? [result]
    : []
  const entry = outputs
    .flatMap((o) => o.output)
    .find((c) => c.type === 'chunk' && c.isEntry)
  if (!entry || entry.type !== 'chunk') {
    throw new Error('navigation.json: no entry chunk built')
  }
  const url = `data:text/javascript;base64,${Buffer.from(entry.code).toString(
    'base64',
  )}`
  const mod: { MAIN_NAVIGATION: PortalNavigationItem } = await import(url)
  return mod.MAIN_NAVIGATION
}

export const emitNavigationJson = (workspaceRoot: string): Plugin => ({
  name: 'emit-navigation-json',
  apply: 'build',
  async generateBundle() {
    const navigation = await loadMainNavigation(workspaceRoot)
    this.emitFile({
      type: 'asset',
      fileName: 'navigation.json',
      source: JSON.stringify(toNavigationJson(navigation), null, 2),
    })
  },
})
