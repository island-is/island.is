import { ParentSubpagePagesField } from '../../components/parent-subpage-pages-field/ParentSubpagePagesField'

// One app serves the pages field of both organization and project parent
// subpages, to save on the number of apps installed in Contentful
const OrganizationParentSubpagePagesField = () => {
  return <ParentSubpagePagesField />
}

export default OrganizationParentSubpagePagesField
