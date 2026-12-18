const startsWithCategory = (
  vehicleRegistrationCode: string | null | undefined,
  category: string,
) => vehicleRegistrationCode?.trim().toUpperCase().startsWith(category) ?? false

export const isPassengerCar = (vehicleRegistrationCode?: string | null) =>
  startsWithCategory(vehicleRegistrationCode, 'M1')

export const isTruckN2 = (vehicleRegistrationCode?: string | null) =>
  startsWithCategory(vehicleRegistrationCode, 'N2')
