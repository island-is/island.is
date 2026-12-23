import { Markdown } from '@island.is/shared/components'

import * as styles from './PremiseDescription.css'

export const PremiseDescription = ({ children }: { children: string }) => (
  <div className={styles.description}>
    <Markdown>{children}</Markdown>
  </div>
)
