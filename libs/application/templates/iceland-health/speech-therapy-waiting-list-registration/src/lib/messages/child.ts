import { defineMessages } from 'react-intl'

export const childMessages = defineMessages({
  sectionTitle: {
    id: 'stwlr.application:child.sectionTitle',
    defaultMessage: 'Barn',
    description: 'Child',
  },
  description: {
    id: 'stwlr.application:child.description#markdown',
    defaultMessage:
      'Hér staðfestir þú skráningu barnsins á miðlægan biðlista talþjálfunar.\n\nBiðlistinn er sameiginlegur fyrir allt landið. Skráningin tekur gildi þegar forsjáraðili hefur veitt samþykki sitt hér.',
    description:
      'Here you confirm the child’s registration on the central speech therapy waiting list.\n\nThe waiting list is shared across the whole country. The registration takes effect once a legal guardian has given their consent here.',
  },
  waitingListConsentYes: {
    id: 'stwlr.application:child.waitingListConsentYes',
    defaultMessage: 'Ég samþykki skráningu á biðlista',
    description: 'I consent to registration on the waiting list',
  },
  waitingListConsentNo: {
    id: 'stwlr.application:child.waitingListConsentNo',
    defaultMessage: 'Ég hafna skráningu á biðlista',
    description: 'I decline registration on the waiting list',
  },
  waitingListDeclineReason: {
    id: 'stwlr.application:child.waitingListDeclineReason',
    defaultMessage: 'Ástæða',
    description: 'Reason',
  },
  waitingListDeclineReasonPlaceholder: {
    id: 'stwlr.application:child.waitingListDeclineReasonPlaceholder',
    defaultMessage: 'Veldu ástæðu',
    description: 'Select reason',
  },
})
