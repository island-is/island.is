import { defineMessages } from 'react-intl'

export const sameMonth = {
  check: defineMessages({
    tabTitle: {
      id: 'vmst.ub.application:sameMonth.check.tabTitle',
      defaultMessage: 'Eldri umsókn',
      description: 'Tab title of the same-month message screen',
    },
    title: {
      id: 'vmst.ub.application:sameMonth.check.title',
      defaultMessage: 'Eldri umsókn tekin til skoðunar',
      description: 'Title of the same-month message screen',
    },
    description: {
      id: 'vmst.ub.application:sameMonth.check.description',
      defaultMessage:
        'Stutt er síðan þú sóttir um síðast hjá okkur. Til að flýta fyrir umsóknarferlinu verður eldri umsókn þín frá síðustu fjórum vikum tekin til skoðunar. Ef þú velur "Hætta við" verður þessari umsókn lokað og ekki send inn til Vinnumálastofnunar.',
      description: 'Text of the same-month message screen (VMST wording)',
    },
    confirmButton: {
      id: 'vmst.ub.application:sameMonth.check.confirmButton',
      defaultMessage: 'Staðfesta',
      description: 'Confirms that the earlier application is reviewed instead',
    },
    cancelButton: {
      id: 'vmst.ub.application:sameMonth.check.cancelButton',
      defaultMessage: 'Hætta við',
      description: 'Cancels and closes the application',
    },
  }),
  cancelled: defineMessages({
    tabTitle: {
      id: 'vmst.ub.application:sameMonth.cancelled.tabTitle',
      defaultMessage: 'Hætt við',
      description: 'Tab title of the same-month cancelled screen',
    },
    title: {
      id: 'vmst.ub.application:sameMonth.cancelled.title',
      defaultMessage: 'Hætt við umsókn',
      description: 'Heading of the same-month cancelled screen',
    },
    alertTitle: {
      id: 'vmst.ub.application:sameMonth.cancelled.alertTitle',
      defaultMessage: 'Umsókn lokað',
      description: 'Title of the same-month cancelled alert',
    },
    alertMessage: {
      id: 'vmst.ub.application:sameMonth.cancelled.alertMessage',
      defaultMessage:
        'Umsókninni hefur verið lokað og ekki er hægt að halda henni áfram.',
      description: 'Message of the same-month cancelled alert',
    },
    bottomButtonMessage: {
      id: 'vmst.ub.application:sameMonth.cancelled.bottomButtonMessage',
      defaultMessage:
        'Á Mínum síðum Ísland.is getur þú nálgast aðrar umsóknir og upplýsingar.',
      description:
        'Text next to the My Pages button; the cancelled application is not listed there',
    },
  }),
  confirmed: defineMessages({
    alertTitle: {
      id: 'vmst.ub.application:sameMonth.confirmed.alertTitle',
      defaultMessage: 'Beiðni móttekin',
      description: 'Title of the same-month confirmation alert',
    },
    alertMessage: {
      id: 'vmst.ub.application:sameMonth.confirmed.alertMessage',
      defaultMessage:
        'Eldri umsókn þín frá síðustu fjórum vikum verður tekin til skoðunar.',
      description: 'Message of the same-month confirmation alert',
    },
    whatHappensNext: {
      id: 'vmst.ub.application:sameMonth.confirmed.whatHappensNext#markdown',
      defaultMessage:
        '* Greiðslustofa Vinnumálastofnunar fer yfir eldri umsókn þína.\n* Þú þarft ekki að fylla út nýja umsókn.',
      description: 'What happens next after the same-month confirmation',
    },
    actionCardTag: {
      id: 'vmst.ub.application:sameMonth.confirmed.actionCardTag',
      defaultMessage: 'Eldri umsókn til skoðunar',
      description:
        'My pages action card tag for the same-month confirmed state',
    },
    historyLog: {
      id: 'vmst.ub.application:sameMonth.confirmed.historyLog',
      defaultMessage: 'Staðfest að eldri umsókn verði tekin til skoðunar',
      description:
        'History log when the applicant confirms the same-month message',
    },
  }),
}
