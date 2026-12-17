import { getValueViaPath } from '@island.is/application/core'
import { Application } from '@island.is/application/types'
import { CustomerDebt, SelectedDebt } from './types'
import { getDebts } from './getDebts'

export const getAmountToPay = (
  debt: CustomerDebt,
  typedAmount: string | undefined,
): number => {
  const amount = parseInt(typedAmount ?? '', 10)

  return Number.isNaN(amount)
    ? debt.debts
    : Math.min(Math.max(amount, 1), debt.debts)
}

export const pickSelectedDebts = (
  debts: CustomerDebt[],
  selectedFlags?: boolean[],
  payIds?: string[],
  typedAmounts?: string[],
): SelectedDebt[] => {
  const selectedAmounts = new Map(
    (payIds ?? []).flatMap((payId, index) =>
      selectedFlags?.[index] ? [[payId, typedAmounts?.[index]] as const] : [],
    ),
  )

  return debts
    .filter((debt) => selectedAmounts.has(debt.payID))
    .map((debt) => ({
      ...debt,
      amountToPay: getAmountToPay(debt, selectedAmounts.get(debt.payID)),
    }))
}

export const getSelectedDebts = (application: Application): SelectedDebt[] =>
  pickSelectedDebts(
    getDebts(application),
    getValueViaPath<boolean[]>(application.answers, 'selectedDebts'),
    getValueViaPath<string[]>(application.answers, 'selectedDebtIds'),
    getValueViaPath<string[]>(application.answers, 'debtsToPay'),
  )

export const getDebtPaymentItems = (application: Application) =>
  getSelectedDebts(application).map((debt) => ({
    payId: debt.payID,
    amount: debt.amountToPay,
    label: `${debt.chargeTypeName} - ${debt.chargeItemSubject}`.slice(0, 255),
  }))
