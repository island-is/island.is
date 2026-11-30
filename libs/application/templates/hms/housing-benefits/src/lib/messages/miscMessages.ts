import { defineMessages } from 'react-intl'

export const miscMessages = defineMessages({
  yes: {
    id: 'hb.application:misc.yes',
    defaultMessage: 'Já',
    description: 'Yes option',
  },
  no: {
    id: 'hb.application:misc.no',
    defaultMessage: 'Nei',
    description: 'No option',
  },
  applicationName: {
    id: 'hb.application:misc.applicationName',
    defaultMessage: 'Húsnæðisbætur',
    description: 'Application name',
  },
  institutionName: {
    id: 'hb.application:misc.institutionName',
    defaultMessage: 'Húsnæðis, mannvirkja og skipulagsstofnun',
    description: 'Institution name',
  },
  pruneReminderApplicationName: {
    id: 'hb.application:misc.pruneReminderApplicationName',
    defaultMessage: 'Umsókn um húsnæðisbætur',
    description: 'Application name in the prune reminder notification',
  },
  pruneReminderReason: {
    id: 'hb.application:misc.pruneReminderReason',
    defaultMessage:
      'Umsóknin fyrir heimilisfangið {address} þarf að berast HMS innan 45 daga frá því að hún hófst.',
    description:
      'Reason in the prune reminder notification, with the rental address',
  },
})
