export const N2_MAX_PERMITTED_MASS_KG = 7000
export const N2_REGISTRATION_START = new Date('2027-01-01T00:00:00Z')

export enum N2Ineligibility {
  TOO_HEAVY = 'tooHeavy',
  WEIGHT_UNKNOWN = 'weightUnknown',
  REGISTERED_TOO_EARLY = 'registeredTooEarly',
}

export const isTruckN2 = (vehicleGroup?: string | null) =>
  vehicleGroup?.trim().toUpperCase().startsWith('N2') ?? false

export const getN2Ineligibility = ({
  vehicleGroup,
  permittedMass,
  registrationDate,
}: {
  vehicleGroup?: string | null
  permittedMass?: number | null
  registrationDate?: Date | string | null
}): N2Ineligibility | undefined => {
  if (!isTruckN2(vehicleGroup)) {
    return undefined
  }
  if (!permittedMass) {
    return N2Ineligibility.WEIGHT_UNKNOWN
  }
  if (permittedMass >= N2_MAX_PERMITTED_MASS_KG) {
    return N2Ineligibility.TOO_HEAVY
  }
  const registration = registrationDate ? new Date(registrationDate) : undefined
  if (
    !registration ||
    isNaN(registration.getTime()) ||
    registration < N2_REGISTRATION_START
  ) {
    return N2Ineligibility.REGISTERED_TOO_EARLY
  }
  return undefined
}

export const requiresActiveBusiness = (vehicleGroup?: string | null) => {
  const group = vehicleGroup?.trim().toUpperCase() ?? ''
  return group.startsWith('N1') || group.startsWith('N2')
}
