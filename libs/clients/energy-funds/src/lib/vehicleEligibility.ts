export const N2_MIN_PERMITTED_MASS_KG = 3500
export const N2_MAX_PERMITTED_MASS_KG = 7000
export const N2_FIRST_REGISTRATION_START = new Date('2027-01-01T00:00:00Z')

export enum N2Ineligibility {
  TOO_HEAVY = 'tooHeavy',
  WEIGHT_NOT_ELIGIBLE = 'weightNotEligible',
  REGISTERED_TOO_EARLY = 'registeredTooEarly',
}

export const isTruckN2 = (vehicleGroup?: string | null) =>
  vehicleGroup?.trim().toUpperCase().startsWith('N2') ?? false

export const getN2Ineligibility = ({
  vehicleGroup,
  permittedMass,
  firstRegistrationDate,
}: {
  vehicleGroup?: string | null
  permittedMass?: number | null
  firstRegistrationDate?: Date | string | null
}): N2Ineligibility | undefined => {
  if (!isTruckN2(vehicleGroup)) {
    return undefined
  }
  if (permittedMass && permittedMass >= N2_MAX_PERMITTED_MASS_KG) {
    return N2Ineligibility.TOO_HEAVY
  }
  if (!permittedMass || permittedMass <= N2_MIN_PERMITTED_MASS_KG) {
    return N2Ineligibility.WEIGHT_NOT_ELIGIBLE
  }
  const firstRegistration = firstRegistrationDate
    ? new Date(firstRegistrationDate)
    : undefined
  if (
    !firstRegistration ||
    isNaN(firstRegistration.getTime()) ||
    firstRegistration < N2_FIRST_REGISTRATION_START
  ) {
    return N2Ineligibility.REGISTERED_TOO_EARLY
  }
  return undefined
}
