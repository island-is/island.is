import { defineMessages } from 'react-intl'

export const m = {
  shared: defineMessages({
    title: {
      id: 'web.openinvoices:shared.title',
      defaultMessage: 'Opnir reikningar',
    },
  }),
  overview: defineMessages({
    title: {
      id: 'web.openinvoices:overview.title',
      defaultMessage: 'Yfirlit yfir greiðslur',
    },
    description: {
      id: 'web.openinvoices:overview.description',
      defaultMessage:
        'Yfirlitið sýnir heildargreiðslur á völdu tímabili. Með því að opna staka línu sést sundurliðun á greiðslum og reikningum sem þær tengjast. Nota má leit og síun til að þrengja listann.',
    },
    featuredImage: {
      id: 'web.openinvoices:overview.featuredImage',
      defaultMessage:
        'https://images.ctfassets.net/8k0h54kbe6bj/3GD65AzjZTv6TEguWRWyKQ/7d7ca644d742d5ded3f5a7cac84169c2/skjaldarmerki-bla-linuteikning.svg',
    },
    supplier: {
      id: 'web.openinvoices:overview.supplier',
      defaultMessage: 'Seljandi',
    },
    supplierIdTooltip: {
      id: 'web.openinvoices:overview.supplierIdTooltip',
      defaultMessage: 'Kennitala: {kennitala}',
    },
    customer: {
      id: 'web.openinvoices:overview.customer',
      defaultMessage: 'Kaupandi',
    },
    amount: {
      id: 'web.openinvoices:overview.amount',
      defaultMessage: 'Upphæð',
    },

    searchTitle: {
      id: 'web.openinvoices:overview.searchTitle',
      defaultMessage: 'Leit og síun',
    },
    emptyTable: {
      id: 'web.openinvoices:overview.emptyTable',
      defaultMessage: 'Engar upplýsingar til að birta',
    },
    paymentsLoaded: {
      id: 'web.openinvoices:overview.paymentsLoaded',
      defaultMessage: 'Greiðslur hlaðnar',
    },
    noResultsTitle: {
      id: 'web.openinvoices:overview.noResultsTitle',
      defaultMessage: 'Engar greiðslur fundust',
    },
    noResultsDescription: {
      id: 'web.openinvoices:overview.noResultsDescription',
      defaultMessage:
        'Þau skilyrði sem leitað er eftir skiluðu engum niðurstöðum.',
    },
    errorLoading: {
      id: 'web.openinvoices:overview.errorLoading',
      defaultMessage: 'Villa kom upp við að sækja gögn',
    },
    errorTitle: {
      id: 'web.openinvoices:overview.errorTitle',
      defaultMessage: 'Villa kom upp',
    },
    expandRow: {
      id: 'web.openinvoices:overview.expandRow',
      defaultMessage: 'Skoða nánar',
    },
    srCaption: {
      id: 'web.openinvoices:overview.srCaption',
      defaultMessage: 'Tafla með yfirliti greiðslna',
    },
    sortHint: {
      id: 'web.openinvoices:overview.sortHint',
      defaultMessage: 'Takkar í dálkahausum stýra röðun þess dálks',
    },
    headerLink1Title: {
      id: 'web.openinvoices:overview.link1Title',
      defaultMessage: 'Um vefinn',
    },
    headerLink1Url: {
      id: 'web.openinvoices:overview.link1Url',
      defaultMessage: 'todo',
    },
  }),
  totals: defineMessages({
    total: {
      id: 'web.openinvoices:totals.total',
      defaultMessage: 'Samtals greitt:',
    },
    invoiceAmount: {
      id: 'web.openinvoices:totals.invoiceAmount',
      defaultMessage: 'Upphæð reiknings',
    },
    paid: {
      id: 'web.openinvoices:totals.paidAmount',
      defaultMessage: 'Greitt',
    },
    invoiceHeading: {
      id: 'web.openinvoices:totals.invoiceHeading',
      defaultMessage:
        'Reikningur {number}{linked, select, true { - tengist fleiri greiðslum} other {}}',
    },
  }),
  search: defineMessages({
    filterTitle: {
      id: 'web.openinvoices:search.filterTitle',
      defaultMessage: 'Leitarsíur',
    },
    clearFilters: {
      id: 'web.openinvoices:search.clearFilters',
      defaultMessage: 'Hreinsa allar síur',
    },
    selectedCount: {
      id: 'web.openinvoices:search.selectedCount',
      defaultMessage:
        '{category}: {count, plural, =0 {Ekkert atriði valið} one {# atriði valið} other {# atriði valin}}',
    },
    openFilter: {
      id: 'web.openinvoices:search.openFilter',
      defaultMessage: 'Opna síu',
    },
    closeFilter: {
      id: 'web.openinvoices:search.closeFilter',
      defaultMessage: 'Loka síu',
    },
    range: {
      id: 'web.openinvoices:search.range',
      defaultMessage: 'Tímabil',
    },
    dateFrom: {
      id: 'web.openinvoices:search.dateFrom',
      defaultMessage: 'Frá',
    },
    dateTo: {
      id: 'web.openinvoices:search.dateTo',
      defaultMessage: 'Til',
    },
    maxDateSpan: {
      id: 'web.openinvoices:search.maxDateSpan',
      defaultMessage: 'Hámark {days} dagar',
    },
    types: {
      id: 'web.openinvoices:search.types',
      defaultMessage: 'Flokkun',
    },
    listConjunction: {
      id: 'web.openinvoices:search.listConjunction',
      defaultMessage: 'og',
      description:
        'Conjunction joining the final two items of a list, e.g. the payment type codes in a group tooltip.',
    },
    suppliers: {
      id: 'web.openinvoices:search.suppliers',
      defaultMessage: 'Seljendur',
    },
    customers: {
      id: 'web.openinvoices:search.customers',
      defaultMessage: 'Kaupendur',
    },
    ministries: {
      id: 'web.openinvoices:search.ministries',
      defaultMessage: 'Stofnanir ráðuneyta',
    },
    viewResults: {
      id: 'web.openinvoices:search.viewResults',
      defaultMessage: 'Skoða niðurstöður',
    },
    resultFound: {
      id: 'web.openinvoices:search.resultFound#markdown',
      defaultMessage:
        '1 greiðsla fannst fyrir valið tímabil, samtals **{sum}**',
    },
    resultFoundNoSum: {
      id: 'web.openinvoices:search.resultFoundNoSum#markdown',
      defaultMessage: '1 greiðsla fannst fyrir valið tímabil',
    },
    resultsFound: {
      id: 'web.openinvoices:search.resultsFound#markdown',
      defaultMessage:
        '**{recordsFormatted}** greiðslur fundust fyrir valið tímabil, samtals **{sum}**',
    },
    resultsFoundNoSum: {
      id: 'web.openinvoices:search.resultsFoundNoSum#markdown',
      defaultMessage:
        '**{recordsFormatted}** greiðslur fundust fyrir valið tímabil',
    },
    recordsFoundShort: {
      id: 'web.openinvoices:search.recordsFoundShort#markdown',
      defaultMessage:
        '**{recordsFormatted}** {records, plural, one {greiðsla fannst} other {greiðslur fundust}}',
    },
    totalLineShort: {
      id: 'web.openinvoices:search.totalLineShort#markdown',
      defaultMessage: 'Samtals: **{sum}**',
    },
    filterSearch: {
      id: 'web.openinvoices:search.filterSearch',
      defaultMessage: 'Leita...',
    },
    loadingMore: {
      id: 'web.openinvoices:search.loadingMore',
      defaultMessage: 'Sæki fleiri niðurstöður',
    },
    fetchingResults: {
      id: 'web.openinvoices:search.fetchingResults',
      defaultMessage: 'Sæki greiðslur...',
    },
    loading: {
      id: 'web.openinvoices:search.loading',
      defaultMessage: 'Sæki niðurstöður',
    },
    searchIn: {
      id: 'web.openinvoices:search.searchIn',
      defaultMessage: 'Leita í {category}',
    },
    optionInfo: {
      id: 'web.openinvoices:search.optionInfo',
      defaultMessage: '{name}: nánar',
    },
    pagination: {
      id: 'web.openinvoices:search.pagination',
      defaultMessage: 'Síður',
    },
    goToPage: {
      id: 'web.openinvoices:search.goToPage',
      defaultMessage: 'Síða {page}',
    },
    previousPage: {
      id: 'web.openinvoices:search.previousPage',
      defaultMessage: 'Fyrri síða',
    },
    nextPage: {
      id: 'web.openinvoices:search.nextPage',
      defaultMessage: 'Næsta síða',
    },
  }),
}
