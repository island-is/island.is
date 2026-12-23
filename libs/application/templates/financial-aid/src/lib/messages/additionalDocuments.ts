import { defineMessages } from 'react-intl'

export const additionalDocuments = {
  general: defineMessages({
    sectionTitle: {
      id: 'fa.application:section.additionalDocuments.general.sectionTitle',
      defaultMessage: 'Viðbótargögn',
      description: 'Additional documents section title',
    },
    pageTitle: {
      id: 'fa.application:section.additionalDocuments.general.pageTitle',
      defaultMessage: 'Senda inn viðbótargögn',
      description: 'Additional documents page title',
    },
    description: {
      id: 'fa.application:section.additionalDocuments.general.description',
      defaultMessage:
        'Sveitarfélagið þarf frekari gögn til að geta unnið umsóknina þína. Hladdu þeim upp hér að neðan og sendu inn.',
      description: 'Additional documents intro text',
    },
    submit: {
      id: 'fa.application:section.additionalDocuments.general.submit',
      defaultMessage: 'Senda gögn',
      description: 'Additional documents submit button',
    },
  }),
  spouse: defineMessages({
    title: {
      id: 'fa.application:section.additionalDocuments.spouse.title',
      defaultMessage: 'Viðbótargögn óskast',
      description:
        'Alert title for the spouse while the applicant is asked for additional documents',
    },
    message: {
      id: 'fa.application:section.additionalDocuments.spouse.message',
      defaultMessage:
        'Sveitarfélagið hefur óskað eftir frekari gögnum frá maka þínum vegna umsóknarinnar. Ekki er þörf á aðgerðum af þinni hálfu.',
      description:
        'Alert message for the spouse while the applicant is asked for additional documents',
    },
  }),
  request: defineMessages({
    messageTitle: {
      id: 'fa.application:section.additionalDocuments.request.messageTitle',
      defaultMessage: 'Skilaboð frá sveitarfélaginu',
      description: 'Title above the message from the municipality',
    },
  }),
  files: defineMessages({
    header: {
      id: 'fa.application:section.additionalDocuments.files.header',
      defaultMessage: 'Dragðu skjöl hingað til að hlaða upp',
      description: 'Additional documents upload header',
    },
    description: {
      id: 'fa.application:section.additionalDocuments.files.description',
      defaultMessage:
        'Tekið er við skjölum með endingu: .pdf, .doc, .docx, .rtf, .jpg, .jpeg, .png, .heic',
      description: 'Additional documents upload description',
    },
  }),
  comment: defineMessages({
    title: {
      id: 'fa.application:section.additionalDocuments.comment.title',
      defaultMessage: 'Athugasemd',
      description: 'Title of the comment field',
    },
    placeholder: {
      id: 'fa.application:section.additionalDocuments.comment.placeholder',
      defaultMessage: 'Viltu láta athugasemd fylgja með gögnunum?',
      description: 'Placeholder of the comment field',
    },
  }),
}
