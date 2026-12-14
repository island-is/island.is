import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, loadConfigFromFile, type Plugin, type PluginOption } from 'vite'

const name = 'emit-navigation-json'

const droppedPlugins = new Set([
  'emit-navigation-json',
  'static-assets-dir',
  'emit-index-src-html',
])

const isDroppedPlugin = (plugin: PluginOption): boolean =>
  typeof plugin === 'object' &&
  plugin !== null &&
  !Array.isArray(plugin) &&
  'name' in plugin &&
  (droppedPlugins.has(plugin.name) ||
    plugin.name.startsWith('vite-plugin-node-polyfills'))

const writeNavigationJson = async (appDir: string): Promise<string> => {
  const outDir = mkdtempSync(join(tmpdir(), 'navigation-json-'))
  try {
    const loaded = await loadConfigFromFile(
      { command: 'build', mode: 'production' },
      join(appDir, 'vite.config.ts'),
    )
    if (!loaded) throw new Error('could not load vite.config.ts')
    const { config } = loaded
    await build({
      ...config,
      configFile: false,
      logLevel: 'warn',
      plugins: (config.plugins ?? [])
        .flat(Infinity)
        .filter((plugin) => !isDroppedPlugin(plugin)),
      ssr: {
        noExternal: true,
        target: 'node',
        resolve: {
          mainFields: ['module', 'main'],
          conditions: ['import', 'module', 'default'],
        },
      },
      build: {
        ...config.build,
        ssr: join(appDir, 'src/navigationJsonEntry.ts'),
        outDir,
        emptyOutDir: true,
        target: 'node22',
        minify: false,
        rollupOptions: {
          output: {
            format: 'esm',
            entryFileNames: 'navigationJsonEntry.mjs',
          },
        },
      },
    })
    const outFile = join(outDir, 'navigation.json')
    const run = spawnSync(
      process.execPath,
      [join(outDir, 'navigationJsonEntry.mjs'), outFile],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'inherit', 'pipe'],
        timeout: 30_000,
      },
    )
    if (run.error || run.status !== 0) {
      throw new Error(
        `routing run failed (${
          run.error?.message ?? run.signal ?? `exit ${run.status}`
        })\n${run.stderr ?? ''}`,
      )
    }
    return readFileSync(join(outDir, 'navigation.json'), 'utf8')
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
}

export const emitNavigationJson = (appDir: string): Plugin => ({
  name,
  apply: 'build',
  async generateBundle() {
    try {
      const source = await writeNavigationJson(appDir)
      this.emitFile({ type: 'asset', fileName: 'navigation.json', source })
    } catch (error) {
      this.warn(
        `navigation.json skipped; the My Pages Notion sync fails until it builds again. ` +
          `It runs every module's routes() in Node with a stub user and no network ` +
          `(apps/portals/my-pages/AGENTS.md): look for a routes() that throws or fetches, ` +
          `or a module touching window/document at import.\n${
            error instanceof Error ? error.message : String(error)
          }`,
      )
    }
  },
})
