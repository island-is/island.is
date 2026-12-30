import type { KilometerFee, KilometerFeePeriod } from '../../gen/fetch'

export const mockKilometerFee = (
  permno: string,
  year: number,
): KilometerFee => {
  if (year === 2024) {
    throw new Error('Simulated kilometer fee service failure')
  }

  const periods: KilometerFeePeriod[] =
    year === 2025
      ? []
      : [
          {
            year,
            month: 1,
            provisionalPayment: 4000,
            settlementPayment: 4600,
            difference: 600,
            differenceOutcome: 'Billed',
            description: null,
          },
          {
            year,
            month: 2,
            provisionalPayment: 4000,
            settlementPayment: 3500,
            difference: -500,
            differenceOutcome: 'Refunded',
            description: null,
          },
          {
            year,
            month: 3,
            provisionalPayment: 4000,
            settlementPayment: 4050,
            difference: 50,
            differenceOutcome: 'Reversed',
            description: null,
          },
          {
            year,
            month: 4,
            provisionalPayment: 4000,
            settlementPayment: null,
            difference: null,
            differenceOutcome: null,
            description: null,
          },
        ]

  return {
    permno,
    firstRegistration: { year: 2024, month: 1 },
    reversalThreshold: 200,
    periods,
    provisionalPaymentTotal: periods.reduce(
      (sum, period) => sum + period.provisionalPayment,
      0,
    ),
    settlementPaymentTotal: periods.reduce(
      (sum, period) => sum + (period.settlementPayment ?? 0),
      0,
    ),
  }
}
