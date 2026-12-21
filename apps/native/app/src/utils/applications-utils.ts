import { getConfig } from '../config'
import {
  ApplicationCard,
  SearchArticleFragmentFragment,
} from '../graphql/types/schema'

// applicationPath is relative to the web root, e.g. `umsoknir/<slug>/<id>`
// for application-system and `form/<slug>/<id>` for form-system
export const getApplicationUrl = (
  application: Pick<ApplicationCard, 'applicationPath'>,
) => {
  const uri = `${getConfig().apiUrl.replace(/api$/, '')}${
    application.applicationPath ?? ''
  }`
  return uri
}

export const getApplicationOverviewUrl = (
  application: Pick<SearchArticleFragmentFragment, 'slug'>,
) => {
  const uri = `${getConfig().apiUrl.replace(/api$/, '')}${application.slug}`
  return uri
}
