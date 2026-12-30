import template from './lib/template'

export const getFields = () => import('./fields/')

export const getTranslationWorkspacePreviewApplication = () =>
  import('./lib/translationWorkspacePreview').then((module) =>
    module.getPreviewApplication(),
  )

export { getDebtPaymentItems } from './utils/getSelectedDebts'
export * from './lib/messages'
export { payment as paymentMessages } from './lib/messages'

export default template
