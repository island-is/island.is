import { defineMessages } from 'react-intl'

export const m = defineMessages({
  seeMoreRulings: {
    id: 'web.complaintsCommitteeRulings:seeMoreRulings',
    defaultMessage: 'Sjá fleiri úrskurði',
    description: 'Sjá fleiri úrskurði',
  },
  yearLabel: {
    id: 'web.complaintsCommitteeRulings:yearLabel',
    defaultMessage: 'Ár',
    description: 'Year filter label',
  },
  yearPlaceholder: {
    id: 'web.complaintsCommitteeRulings:yearPlaceholder',
    defaultMessage: 'Veldu ár',
    description: 'Year filter placeholder',
  },
  allYears: {
    id: 'web.complaintsCommitteeRulings:allYears',
    defaultMessage: 'Öll ár',
    description: 'Year filter option that shows rulings from all years',
  },
  searchLabel: {
    id: 'web.complaintsCommitteeRulings:searchLabel',
    defaultMessage: 'Leit',
    description: 'Search input label',
  },
  searchPlaceholder: {
    id: 'web.complaintsCommitteeRulings:searchPlaceholder',
    defaultMessage: 'Leitarorð eða málsnúmer',
    description: 'Search input placeholder',
  },
  noRulingsFound: {
    id: 'web.complaintsCommitteeRulings:noRulingsFound',
    defaultMessage: 'Engir úrskurðir fundust fyrir valin skilyrði.',
    description: 'No rulings found message',
  },
  openPdf: {
    id: 'web.complaintsCommitteeRulings:openPdf',
    defaultMessage: 'Opna PDF',
    description: 'Open PDF button label',
  },
  viewPdf: {
    id: 'web.complaintsCommitteeRulings:viewPdf',
    defaultMessage: 'Skoða PDF skjal',
    description: 'View PDF document button label',
  },
  downloadPdf: {
    id: 'web.complaintsCommitteeRulings:downloadPdf',
    defaultMessage: 'Hlaða niður',
    description: 'Download PDF button label',
  },
  errorLoadingRulings: {
    id: 'web.complaintsCommitteeRulings:errorLoadingRulings',
    defaultMessage:
      'Villa kom upp við að sækja úrskurði. Vinsamlegast reyndu aftur síðar.',
    description: 'Error message when rulings fail to load',
  },
  goBack: {
    id: 'web.complaintsCommitteeRulings:goBack',
    defaultMessage: 'Til baka',
    description: 'Go back from PDF viewer',
  },
  errorLoadingPdf: {
    id: 'web.complaintsCommitteeRulings:errorLoadingPdf',
    defaultMessage:
      'Ekki tókst að opna PDF skjal. Vinsamlegast reyndu aftur síðar.',
    description: 'Error message when PDF fails to load',
  },
})
