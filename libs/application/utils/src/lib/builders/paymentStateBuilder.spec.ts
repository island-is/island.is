import { InstitutionNationalIds } from '@island.is/application/types'
import { buildPaymentState } from './paymentStateBuilder'

describe('buildPaymentState', () => {
  it('does not allow the applicant to write answers in the default payment state', () => {
    const state = buildPaymentState({
      organizationId: InstitutionNationalIds.SYSLUMENN,
      chargeItems: [{ code: 'AY105' }],
    })
    const roles = (state.meta as { roles?: Array<Record<string, unknown>> })
      ?.roles
    expect(roles).toHaveLength(1)
    expect(roles?.[0]).not.toHaveProperty('write')
    expect(roles?.[0]?.delete).toBe(true)
  })
})
