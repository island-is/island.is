import type { ExternalData, FormValue } from '@island.is/application/types'
import type { CustomerDebt } from '../utils/types'

const sampleDebt: CustomerDebt = {
  payID: 'preview-1',
  chargeTypeId: 'AB',
  chargeTypeName: 'Dæmi um gjaldflokk',
  dueDate: '2026-01-15',
  finalDueDate: '2026-02-15',
  principal: 10000,
  interest: 500,
  cost: 250,
  debts: 10750,
  chargeItemSubject: '000000-0000',
  timePeriod: '202601',
  salaryPayerName: 'Dæmi ehf.',
}

export const getPreviewApplication = (): {
  answers: FormValue
  externalData: ExternalData
} => ({
  answers: {
    selectedDebts: [true],
    selectedDebtIds: [sampleDebt.payID],
  },
  externalData: {
    customerDebts: {
      data: { debts: [sampleDebt], moreDebts: false, downloadServiceURL: '' },
      date: new Date(),
      status: 'success',
    },
  },
})
