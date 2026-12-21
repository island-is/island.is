import { User } from '@island.is/auth-nest-tools'
import { handle404 } from '@island.is/clients/middlewares'
import {
  SocialInsuranceAdministrationDisabilityPensionService,
  SocialInsuranceAdministrationGeneralService,
  SocialInsuranceAdministrationIncomePlanService,
  SocialInsuranceAdministrationPaymentPlanService,
  SocialInsuranceAdministrationPaymentTypesOverviewService,
  SocialInsuranceAdministrationPensionCalculatorService,
  SocialInsuranceAdministrationPersonalTaxCreditService,
  SocialInsuranceAdministrationStraetoConsentService,
  TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceSetPersonalTaxAllowanceInput,
  TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceEditPersonalTaxAllowanceInput,
  TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceDiscontinuePersonalTaxUsageInput,
  TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceSpouseTaxCardUsageInput,
  TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceSpouseTaxCardUsageDueToDeathInput,
  TrWebCommonsExternalPortalsApiModelsPaymentPlanPaymentPlanDto,
} from '@island.is/clients/social-insurance-administration'
import {
  CmsElasticsearchService,
  CustomPageUniqueIdentifier,
} from '@island.is/cms'
import type { Logger } from '@island.is/logging'
import { LOGGER_PROVIDER } from '@island.is/logging'
import { isDefined } from '@island.is/shared/utils'
import { Locale } from '@island.is/shared/types'
import { ForbiddenException, Inject, Injectable } from '@nestjs/common'
import { PensionCalculationInput } from './dtos/pensionCalculation.input'
import { TemporaryCalculationInput } from './dtos/temporaryCalculation.input'
import { IncomePlan } from './models/income/incomePlan.model'
import { IncomePlanEligbility } from './models/income/incomePlanEligibility.model'
import { PaymentGroup } from './models/payments/paymentGroup.model'
import { mapToPaymentGroupType } from './models/payments/paymentGroupType.model'
import { PersonalTaxCredit } from './models/personalTaxCredit/taxCard.model'
import { YearWithMonths } from './models/personalTaxCredit/taxCardMonthsAndYears.model'
import { mapToTaxCardType } from './enums/taxCardType'
import { PaymentPlan } from './models/payments/paymentPlan.model'
import { Payments } from './models/payments/payments.model'
import { PensionCalculationResponse } from './models/pension/pensionCalculation.model'
import { LOG_CATEGORY } from './socialInsurance.type'
import {
  getPensionCalculationHighlightedItems,
  groupPensionCalculationItems,
  mapPensionCalculationInput,
  toYearWithMonths,
} from './utils'
import { mapDisabilityPensionCertificate } from './mappers/mapDisabilityPensionCertificate'
import { DisabilityPensionCertificate } from './models/medicalDocuments/disabilityPensionCertificate.model'
import { parseIncomePlanStatus } from './mappers/parseIncomePlanStatus'
import {
  mapChildBenefitInformation,
  mapPaymentTypeOverview,
} from './mappers/mapPaymentTypesOverview'
import { parseTaxBracketAction } from './mappers/parseTaxBracketAction'
import { PaymentTypeOverview } from './models/paymentTypes/paymentTypeOverview.model'
import { ChildBenefitInformation } from './models/paymentTypes/childBenefitInformation.model'
import { TaxBracketAction } from './enums/taxBracketAction'
import { PersonalTaxCreditSpouseInfo } from './models/personalTaxCredit/spouseInfo.model'
import { StraetoConsent } from './models/straeto/straetoConsent.model'

@Injectable()
export class SocialInsuranceService {
  constructor(
    @Inject(LOGGER_PROVIDER) private readonly logger: Logger,
    private readonly cmsElasticService: CmsElasticsearchService,
    private readonly generalService: SocialInsuranceAdministrationGeneralService,
    private readonly disabilityPensionService: SocialInsuranceAdministrationDisabilityPensionService,
    private readonly pensionCalculatorService: SocialInsuranceAdministrationPensionCalculatorService,
    private readonly incomePlanService: SocialInsuranceAdministrationIncomePlanService,
    private readonly paymentService: SocialInsuranceAdministrationPaymentPlanService,
    private readonly personalTaxCreditClient: SocialInsuranceAdministrationPersonalTaxCreditService,
    private readonly paymentTypesOverviewClient: SocialInsuranceAdministrationPaymentTypesOverviewService,
    private readonly straetoConsentClient: SocialInsuranceAdministrationStraetoConsentService,
  ) {}

  async getPayments(user: User): Promise<Payments | undefined> {
    const payments = await this.paymentService
      .getPayments(user)
      .catch(handle404)

    if (!payments) {
      return undefined
    }

    //if no data
    if (!payments.nextPayment && !payments.previousPayment) {
      return undefined
    }

    return {
      nextPayment: payments.nextPayment ?? undefined,
      previousPayment: payments.previousPayment ?? undefined,
    }
  }

  async getPaymentPlan(user: User): Promise<PaymentPlan | undefined> {
    const paymentPlan = await this.paymentService
      .getPaymentPlan(user)
      .catch(handle404)

    if (!paymentPlan) {
      return undefined
    }

    const paymentGroups: Array<PaymentGroup> =
      paymentPlan?.groups
        ?.map((g) => {
          if (!g.group) {
            return null
          }

          return {
            type: mapToPaymentGroupType(g.groupId ?? undefined),
            name: g.group,
            totalYearCumulativeAmount: g.total ?? 0,
            monthlyPaymentHistory:
              g.monthTotals
                ?.map((mt) => {
                  if (!mt.month) {
                    return null
                  }
                  return {
                    monthIndex: mt.month,
                    amount: mt.amount ?? 0,
                  }
                })
                .filter(isDefined) ?? [],
            payments:
              g.rows
                ?.map((r) => {
                  if (!r.name) {
                    return null
                  }
                  return {
                    name: r.name,
                    totalYearCumulativeAmount: r.total ?? 0,
                    markWithAsterisk: r.markWithAsterisk ?? undefined,
                    monthlyPaymentHistory:
                      r.months
                        ?.map((m) => {
                          if (!m.month) {
                            return null
                          }
                          return {
                            monthIndex: m.month,
                            amount: m.amount ?? 0,
                          }
                        })
                        .filter(isDefined) ?? [],
                  }
                })
                .filter(isDefined) ?? [],
          }
        })
        .filter(isDefined) ?? []

    if (!paymentGroups.length) {
      return undefined
    }

    return {
      totalPayments: paymentPlan.totalPayment ?? undefined,
      totalPaymentsReceived: paymentPlan.paidOut ?? undefined,
      totalPaymentsSubtraction: paymentPlan.subtracted ?? undefined,
      paymentGroups,
    }
  }

  async getIncomePlan(user: User): Promise<IncomePlan | undefined> {
    const data = await this.incomePlanService.getLatestIncomePlan(user)

    if (!data?.registrationDate || !data?.status || !data.incomeTypeLines) {
      this.logger.info('Income plan incomplete, returning', {
        category: LOG_CATEGORY,
      })
      return
    }

    let hasIncompleteLines = false
    const incomeCategories = data.incomeTypeLines
      .map((i) => {
        if (!i.incomeTypeName || !i.incomeCategoryName || !i.totalSum) {
          hasIncompleteLines = true
          return undefined
        }
        return {
          name: i.incomeCategoryName,
          typeName: i.incomeTypeName,
          annualSum: i.totalSum,
          currency: i.currency ?? undefined,
        }
      })
      .filter(isDefined)

    if (hasIncompleteLines) {
      this.logger.info(
        'Income category data filtered out some incomplete lines',
        {
          category: LOG_CATEGORY,
        },
      )
    }

    return {
      registrationDate: data.registrationDate,
      status: parseIncomePlanStatus(data.status),
      incomeCategories,
    }
  }

  async getIncomePlanChangeEligibility(
    user: User,
  ): Promise<IncomePlanEligbility> {
    const data = await this.incomePlanService.isUserEligibleForIncomePlan(user)

    return {
      isEligible: data.isEligible ?? undefined,
      reason: data.reason ?? undefined,
    }
  }

  async getPensionCalculation(
    input: PensionCalculationInput,
  ): Promise<PensionCalculationResponse> {
    const pageData = await this.cmsElasticService.getCustomPage({
      lang: 'is',
      uniqueIdentifier: CustomPageUniqueIdentifier.PensionCalculator,
    })

    const mappedInput = mapPensionCalculationInput(input, pageData)
    const calculation =
      await this.pensionCalculatorService.getPensionCalculation(mappedInput)

    const groups = groupPensionCalculationItems(calculation, pageData)
    const highlightedItems = getPensionCalculationHighlightedItems(
      calculation,
      pageData,
    )

    return {
      highlightedItems,
      groups,
    }
  }

  async getTemporaryCalculations(
    user: User,
    input: TemporaryCalculationInput,
  ): Promise<TrWebCommonsExternalPortalsApiModelsPaymentPlanPaymentPlanDto> {
    return await this.incomePlanService.getTemporaryCalculations(user, input)
  }

  async getDisabilityPensionCertificate(
    user: User,
    locale: Locale,
  ): Promise<DisabilityPensionCertificate | null> {
    const data = await this.disabilityPensionService
      .getCertificateForDisabilityPension(user)
      .catch(handle404)
    return data ? mapDisabilityPensionCertificate(data, locale) : null
  }

  async getCountries(user: User, locale: Locale) {
    const data = (await this.generalService.getCountries(user, locale)) ?? []
    return data.map((data) => ({
      code: data.value,
      name: data.label,
    }))
  }

  async getPersonalTaxCredit(user: User): Promise<PersonalTaxCredit | null> {
    const taxCardsResult = await this.personalTaxCreditClient.getTaxCards(user)

    const registrationMonthsAndYears =
      await this.personalTaxCreditClient.getTaxCardMonthsAndYears(user)

    const discontinuingMonthsAndYears =
      taxCardsResult?.canDiscontinuePersonalAllowance
        ? await this.personalTaxCreditClient.getTaxCardMonthsAndYearsWhenDiscontinuing(
            user,
          )
        : undefined

    return {
      taxCards: taxCardsResult?.taxCards
        ?.map((tc) => {
          const type = mapToTaxCardType(tc.taxCardType)
          if (!type || tc.percentage == null || !tc.validFrom) {
            return null
          }
          return {
            percentage: tc.percentage,
            validFrom: tc.validFrom,
            validTo: tc.validTo ?? undefined,
            type,
          }
        })
        .filter(isDefined),
      canEdit: taxCardsResult?.canEditPersonalAllowance ?? false,
      canDiscontinue: taxCardsResult?.canDiscontinuePersonalAllowance ?? false,
      registrationMonthsAndYears: toYearWithMonths(registrationMonthsAndYears),
      discontinuingMonthsAndYears: toYearWithMonths(
        discontinuingMonthsAndYears,
      ),
    }
  }

  async setTaxCardAllowance(
    user: User,
    input: TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceSetPersonalTaxAllowanceInput,
  ): Promise<void> {
    return this.personalTaxCreditClient.setTaxCardAllowance(user, input)
  }

  async editTaxCardAllowance(
    user: User,
    input: TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceEditPersonalTaxAllowanceInput,
  ): Promise<void> {
    return this.personalTaxCreditClient.editTaxCardAllowance(user, input)
  }

  async discontinueTaxCardAllowance(
    user: User,
    input: TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceDiscontinuePersonalTaxUsageInput,
  ): Promise<void> {
    return this.personalTaxCreditClient.discontinueTaxCardAllowance(user, input)
  }

  async getPaymentTypes(
    user: User,
    locale: Locale,
  ): Promise<PaymentTypeOverview[] | null> {
    const data = await this.paymentTypesOverviewClient
      .getPaymentTypesOverview(user)
      .catch(handle404)
    return data ? data.map((row) => mapPaymentTypeOverview(row, locale)) : null
  }

  async getChildBenefits(
    user: User,
  ): Promise<ChildBenefitInformation[] | null> {
    const data = await this.paymentTypesOverviewClient
      .getChildBenefitsInformation(user)
      .catch(handle404)
    return data ? data.map(mapChildBenefitInformation) : null
  }

  async getTaxBracket(user: User): Promise<TaxBracketAction | null> {
    const data = await this.personalTaxCreditClient
      .getTaxBracket(user)
      .catch(handle404)
    return parseTaxBracketAction(data?.taxBracket)
  }

  async setTaxBracket(user: User, taxBracket: TaxBracketAction): Promise<void> {
    return this.personalTaxCreditClient.setTaxBracket(user, taxBracket)
  }

  async getSpouseInfo(user: User): Promise<PersonalTaxCreditSpouseInfo | null> {
    const data = await this.personalTaxCreditClient
      .getSpouseInfo(user)
      .catch(handle404)
    if (!data?.nationalId) return null

    let deceasedReasonNotAllowedCode: string | undefined
    let deceasedMonthsAndYears: YearWithMonths[] | undefined = undefined

    if (data.isDeceased) {
      const deceasedData =
        await this.personalTaxCreditClient.getSpouseDeceasedTaxAllowanceValidMonthsAndYears(
          user,
        )

      if (deceasedData?.canApply === false) {
        deceasedReasonNotAllowedCode =
          deceasedData.reasonNotAllowed ?? undefined
      }

      deceasedMonthsAndYears = deceasedData?.allowedYearMonths
        ? toYearWithMonths(deceasedData.allowedYearMonths) ?? undefined
        : undefined
    }

    return {
      nationalId: data.nationalId,
      name: data.name ?? undefined,
      isDeceased: data.isDeceased ?? undefined,
      deceasedMonthsAndYears,
      deceasedReasonNotAllowedCode,
    }
  }

  async setSpouseTaxCard(
    user: User,
    input: TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceSpouseTaxCardUsageInput,
  ): Promise<void> {
    return this.personalTaxCreditClient.setSpouseTaxCard(user, input)
  }

  async setSpouseTaxCardDueToDeath(
    user: User,
    input: TrWebContractsExternalDigitalIcelandPersonalTaxAllowanceSpouseTaxCardUsageDueToDeathInput,
  ): Promise<void> {
    return this.personalTaxCreditClient.setSpouseTaxCardDueToDeath(user, input)
  }

  private refuseStraetoConsentForActor(user: User): void {
    if (user.actor) {
      this.logger.warn('Straeto consent refused, user is acting on behalf', {
        category: LOG_CATEGORY,
      })
      throw new ForbiddenException('Straeto consent is not open to delegates')
    }
  }

  async getStraetoConsent(user: User): Promise<StraetoConsent> {
    this.refuseStraetoConsentForActor(user)

    const canShare = await this.straetoConsentClient.canShareInformation(user)
    if (!canShare) {
      return { canShare, isSharing: false }
    }

    const isSharing = await this.straetoConsentClient.isSharingInformation(user)
    return { canShare, isSharing }
  }

  async setStraetoConsent(
    user: User,
    isSharing: boolean,
  ): Promise<StraetoConsent> {
    this.refuseStraetoConsentForActor(user)

    const [canShare, current] = await Promise.all([
      this.straetoConsentClient.canShareInformation(user),
      this.straetoConsentClient.isSharingInformation(user),
    ])
    if (!canShare) {
      this.logger.warn('Straeto consent update refused, user not eligible', {
        category: LOG_CATEGORY,
      })
      throw new ForbiddenException('Not eligible to share with Straeto')
    }
    if (current === isSharing) {
      return { canShare, isSharing: current }
    }

    await this.straetoConsentClient.toggleSharingInformation(user)
    const confirmed = await this.straetoConsentClient.isSharingInformation(user)
    if (confirmed !== isSharing) {
      this.logger.warn('Straeto consent differs from request after toggle', {
        category: LOG_CATEGORY,
      })
    }
    return { canShare, isSharing: confirmed }
  }
}
