import { writeFileSync } from 'node:fs'

import { MAIN_NAVIGATION } from './lib/masterNavigation'
import { modules } from './lib/modules'
import { buildNavigationJson } from './lib/navigationJson'

const outFile = process.argv[2]

buildNavigationJson({ modules, navigation: MAIN_NAVIGATION })
  .then((navigation) => {
    writeFileSync(outFile, JSON.stringify(navigation, null, 2))
    process.exit(0)
  })
  .catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
