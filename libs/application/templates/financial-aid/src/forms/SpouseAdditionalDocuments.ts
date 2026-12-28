import {
  buildAlertMessageField,
  buildForm,
  buildMultiField,
  buildSubmitField,
} from '@island.is/application/core'
import { Application, Form } from '@island.is/application/types'
import { createElement } from 'react'

import { Routes } from '../lib/constants'
import * as m from '../lib/messages'
import { Logo } from '../components/Logo/Logo'

// Veita only. The spouse keeps their role while the applicant is asked for
// documents. Read-only, and the request message is for the applicant only.
export const SpouseAdditionalDocuments: Form = buildForm({
  id: 'FinancialAidApplication',
  title: m.status.sectionTitle,
  logo: (application: Application) => {
    const logo = createElement(Logo, { application })
    return () => logo
  },
  children: [
    buildMultiField({
      id: Routes.ADDITIONALDOCUMENTS,
      title: m.status.spousePageTitle,
      children: [
        buildAlertMessageField({
          id: `${Routes.ADDITIONALDOCUMENTS}.spouseAlert`,
          title: m.additionalDocuments.spouse.title,
          message: m.additionalDocuments.spouse.message,
          alertType: 'info',
        }),
        // An empty submit field hides all buttons in the footer.
        buildSubmitField({ id: '', actions: [] }),
      ],
    }),
  ],
})
