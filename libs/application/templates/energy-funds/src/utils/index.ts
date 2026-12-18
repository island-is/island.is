export { getSelectedVehicle } from './getSelectedVehicle'
export { getPriceCap } from './priceCap'
export { isPassengerCar, isTruckN2 } from './vehicleCategory'

export const formatIsk = (value: number): string =>
  value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' kr.'
