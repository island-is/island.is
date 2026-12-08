import {
  buildAlertMessageField,
  buildFileUploadField,
  buildForm,
  buildMultiField,
  buildSubmitField,
  buildTextField,
} from '@island.is/application/core'
import {
  Application,
  DefaultEvents,
  Form,
  FormModes,
} from '@island.is/application/types'
import { createElement } from 'react'

import {
  ADDITIONAL_DOCUMENTS_COMMENT_MAX_LENGTH,
  FILE_SIZE_LIMIT,
  Routes,
  UPLOAD_ACCEPT,
} from '../lib/constants'
import * as m from '../lib/messages'
import { getAdditionalDocumentsMessage } from '../lib/utils'
import { Logo } from '../components/Logo/Logo'

export const AdditionalDocuments: Form = buildForm({
  id: 'FinancialAidApplication',
  title: m.additionalDocuments.general.sectionTitle,
  mode: FormModes.IN_PROGRESS,
  renderLastScreenButton: true,
  logo: (application: Application) => {
    const logo = createElement(Logo, { application })
    return () => logo
  },
  children: [
    buildMultiField({
      id: Routes.ADDITIONALDOCUMENTS,
      title: m.additionalDocuments.general.pageTitle,
      description: m.additionalDocuments.general.description,
      children: [
        buildAlertMessageField({
          id: Routes.ADDITIONALDOCUMENTSREQUESTMESSAGE,
          title: m.additionalDocuments.request.messageTitle,
          alertType: 'info',
          message: (application, locale) =>
            getAdditionalDocumentsMessage(application.answers, locale),
          condition: (answers) =>
            getAdditionalDocumentsMessage(answers, 'is').length > 0,
          marginBottom: 3,
        }),
        // TODO: File restrictions (types, size, count) are still to be decided.
        // Uses the same limits as the other Veita uploads for now.
        buildFileUploadField({
          id: Routes.ADDITIONALDOCUMENTSFILES,
          title: '',
          uploadAccept: UPLOAD_ACCEPT.join(','),
          maxSize: FILE_SIZE_LIMIT,
          maxSizeErrorText: m.filesText.sizeErrorMessage,
          uploadHeader: m.additionalDocuments.files.header,
          uploadDescription: m.additionalDocuments.files.description,
          uploadButtonLabel: m.filesText.buttonLabel,
          uploadMultiple: true,
        }),
        buildTextField({
          id: Routes.ADDITIONALDOCUMENTSCOMMENT,
          title: m.additionalDocuments.comment.title,
          placeholder: m.additionalDocuments.comment.placeholder,
          variant: 'textarea',
          rows: 6,
          maxLength: ADDITIONAL_DOCUMENTS_COMMENT_MAX_LENGTH,
        }),
        buildSubmitField({
          id: 'additionalDocumentsSubmit',
          stickyFooter: false,
          refetchApplicationAfterSubmit: true,
          actions: [
            {
              event: DefaultEvents.SUBMIT,
              name: m.additionalDocuments.general.submit,
              type: 'primary',
            },
          ],
        }),
      ],
    }),
  ],
})
