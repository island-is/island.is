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
    description: 'Description when consent is given',
  },
  declineDescription: {
    id: 'stwlr.application:conclusion.declineDescription#markdown',
    defaultMessage:
      'Engin skráning hefur átt sér stað á miðlægan biðlista talþjálfunar',
    description: 'Description when consent is declined',
  },
  myPagesMessage: {
    id: 'stwlr.application:conclusion.myPagesMessage',
    defaultMessage:
      'Á Mínum síðum Ísland.is getur þú nálgast staðfestingu á að skráningin hafi borist.',
    description:
      'On My pages on Ísland.is you can find confirmation that the registration has been received.',
  },
})
