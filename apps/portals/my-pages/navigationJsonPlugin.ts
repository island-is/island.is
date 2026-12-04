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

export const emitNavigationJson = (appDir: string): Plugin => ({
  name,
  apply: 'build',
  async generateBundle() {
    const outDir = mkdtempSync(join(tmpdir(), 'navigation-json-'))
    try {
      const loaded = await loadConfigFromFile(
        { command: 'build', mode: 'production' },
        join(appDir, 'vite.config.ts'),
      )
      if (!loaded)
        throw new Error('navigation.json: could not load vite.config.ts')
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
          timeout: 120_000,
        },
      )
      if (run.error || run.status !== 0) {
        throw new Error(
          `navigation.json: routing run failed (${
            run.error?.message ?? run.signal ?? `exit ${run.status}`
          })\n${run.stderr ?? ''}`,
        )
      }
      this.emitFile({
        type: 'asset',
        fileName: 'navigation.json',
        source: readFileSync(outFile, 'utf8'),
      })
    } finally {
      rmSync(outDir, { recursive: true, force: true })
    }
  },
})
