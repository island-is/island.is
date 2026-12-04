import { defineMessages } from 'react-intl'

export const conclusionMessages = defineMessages({
  multiFieldTitle: {
    id: 'stwlr.application:conclusion.multiFieldTitle',
    defaultMessage: 'Takk fyrir að ljúka skráningunni',
    description: 'Thank you for completing the registration',
  },
  consentAlertTitle: {
    id: 'stwlr.application:conclusion.consentAlertTitle',
    defaultMessage:
      'Barnið þitt hefur nú verið skráð á miðlægan biðlista talþjálfunar',
    description:
      'Your child has now been registered on the central speech therapy waiting list',
  },
  declineAlertTitle: {
    id: 'stwlr.application:conclusion.declineAlertTitle',
    defaultMessage:
      'Þú hefur hafnað skráningu á miðlægan biðlista talþjálfunar',
    description:
      'You have declined registration on the central speech therapy waiting list',
  },
  consentDescription: {
    id: 'stwlr.application:conclusion.consentDescription#markdown',
    defaultMessage:
      'Með samþykkinu tekur skráning barnsins á miðlægan biðlista talþjálfunar gildi.\n\nÞegar talmeinafræðingur getur tekið barnið í þjónustu er haft samband við forsjáraðila.\n\nStaðfesting á samþykkinu berst í rafrænt pósthólf þitt á Ísland.is.',
    description:
      'With your consent, the child’s registration on the central speech therapy waiting list takes effect.\n\nThe legal guardians will be contacted when a speech pathologist is able to take the child on.\n\nConfirmation of your consent will be sent to your digital mailbox on Ísland.is.',
  },
  declineDescription: {
    id: 'stwlr.application:conclusion.declineDescription#markdown',
    defaultMessage:
      'Engin skráning hefur átt sér stað á miðlægan biðlista talþjálfunar',
    description:
      'No registration has been made on the central speech therapy waiting list',
  },
  myPagesMessage: {
    id: 'stwlr.application:conclusion.myPagesMessage',
    defaultMessage:
      'Á mínum síðum Ísland.is getur þú nálgast allar þínar skráningar.',
    description:
      'You can access all your registrations on My pages on Ísland.is.',
  },
})
