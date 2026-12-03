import type { Plugin } from 'vite'

import {
  createNavigationProgram,
  navigationSourceFiles,
  readNavigationJson,
} from './src/lib/navigationJson'

export const emitNavigationJson = (workspaceRoot: string): Plugin => ({
  name: 'emit-navigation-json',
  apply: 'build',
  generateBundle() {
    const files = navigationSourceFiles(workspaceRoot)
    const navigation = readNavigationJson(
      createNavigationProgram(workspaceRoot, files),
      files,
    )
    this.emitFile({
      type: 'asset',
      fileName: 'navigation.json',
      source: JSON.stringify(navigation, null, 2),
    })
  },
})
