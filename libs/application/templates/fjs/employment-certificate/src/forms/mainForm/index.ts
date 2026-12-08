import { buildForm } from '@island.is/application/core'
import { FormModes } from '@island.is/application/types'
import { FjarsyslaRikisinsLogo } from '@island.is/application/assets/institution-logos'
import { personalInformationSection } from './personalInformationSection'
import { employmentHistorySection } from './employmentHistorySection'
import { application } from '../../lib/messages'

export const MainForm = buildForm({
  id: 'MainForm',
  title: application.name,
  mode: FormModes.DRAFT,
  renderLastScreenButton: true,
  renderLastScreenBackButton: true,
  logo: FjarsyslaRikisinsLogo,
  children: [personalInformationSection, employmentHistorySection],
})
