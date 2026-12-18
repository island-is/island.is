import { defineMessages } from 'react-intl'

export const error = defineMessages({
  nameByNationalId: {
    id: 'ef.application:error.nameByNationalId',
    defaultMessage: 'Tókst ekki að sækja nafn út frá þessari kennitölu.',
    description:
      'Error message if there was no name associated with given national id',
  },
  errorDataProvider: {
    id: 'ef.application:error.dataProvider',
    defaultMessage: 'Reyndu aftur síðar',
    description: 'Unhandled error in data provider',
  },
  couldNotUpdateApplication: {
    id: 'ef.application:error.couldNotUpdateApplication',
    defaultMessage: 'Ekki tókst að uppfæra umsókn, vinsamlegast reynið aftur',
    description: 'Could not update the application answers',
  },
  fillInValidInput: {
    id: 'ef.application:error.fillInValidInput',
    defaultMessage: 'Vinsamlegast fylltu inn gilt gildi',
    description: 'Need to fill in valid input',
  },
  failedToFetchData: {
    id: 'ef.application:error.failedToFetchData',
    defaultMessage: 'Ekki tókst að sækja gögn',
    description: 'Failed to fetch data error',
  },
  submitApplicationError: {
    id: 'ef.application:error.submitApplicationError',
    defaultMessage: 'Villa kom upp við að skila inn umsókn',
    description: 'Failed to submit application',
  },
  priceError: {
    id: 'ef.application:error.priceError',
    defaultMessage: 'Upphæð ekki gild',
    description: 'Price not valid',
  },
  priceCapExceeded: {
    id: 'ef.application:error.priceCapExceeded',
    defaultMessage:
      'Ekki er veittur styrkur fyrir kaup á bifreiðum sem kosta meira en {priceCap}.',
    description:
      'Purchase price is over the price cap when the application is sent',
  },
  confirmPriceDefinitionRequired: {
    id: 'ef.application:error.confirmPriceDefinitionRequired',
    defaultMessage: 'Þú þarft að staðfesta til að geta sent umsóknina',
    description: 'Applicant has not ticked the confirmation checkbox',
  },
  confirmActiveBusinessRequired: {
    id: 'ef.application:error.confirmActiveBusinessRequired',
    defaultMessage:
      'Þú þarft að staðfesta að umsækjandi sé í atvinnurekstri til að geta sent umsóknina',
    description:
      'Applicant for an N1 or N2 vehicle has not confirmed that they are in active business',
  },
  truckTooHeavy: {
    id: 'ef.application:error.truckTooHeavy',
    defaultMessage:
      'Ökutæki með leyfða heildarþyngd 7.000 kg eða meira falla ekki undir þessa umsókn. Sótt er um styrk fyrir þau hjá Loftslags- og orkusjóði á www.orkusjodur.is.',
    description:
      'N2 truck has a permitted total mass of 7,000 kg or more and is referred to the fund',
  },
  truckNotEligible: {
    id: 'ef.application:error.truckNotEligible',
    defaultMessage:
      'Ökutækið uppfyllir ekki skilyrði fyrir styrk. Vörubifreiðar (N2) þurfa að vera nýskráðar á Íslandi 1. janúar 2027 eða síðar og hafa skráða leyfða heildarþyngd undir 7.000 kg.',
    description:
      'N2 truck has no registered permitted total mass or was registered in Iceland before 1 January 2027',
  },
  requiredValidVehicle: {
    id: 'ef.application:error.requiredValidVehicle',
    defaultMessage: 'Ökutæki þarf að vera gilt',
    description: 'Error message if the vehicle chosen is invalid or not chosen',
  },
})
