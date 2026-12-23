export enum SocialBenefitsPaths {
  SocialBenefitsRoot = '/framfaersla',
}

export enum SocialInsuranceMaintenancePaths {
  SocialInsuranceRoot = '/framfaersla/almannatryggingar',
  SocialInsurancePaymentPlan = '/framfaersla/almannatryggingar/greidsluaetlun',
  SocialInsurancePaymentsReasoning = '/framfaersla/almannatryggingar/forsendur-greidslna',
  SocialInsuranceIncomePlan = '/framfaersla/almannatryggingar/tekjuaaetlun',
  SocialInsuranceIncomePlanDetail = '/framfaersla/almannatryggingar/tekjuaaetlun/nuverandi',
  SocialInsurancePersonalTaxCredit = '/framfaersla/almannatryggingar/personuafslattur',
  SocialInsurancePaymentTypesOverview = '/framfaersla/almannatryggingar/greidslutegundir',
  SocialInsuranceStraetoConsent = '/framfaersla/almannatryggingar/straetoheimild',
}

/** @deprecated Use SocialInsuranceMaintenancePaths instead — these legacy paths are kept for redirects */
export enum SocialInsuranceMaintenanceLegacyPaths {
  SocialInsuranceMaintenancePaymentPlan = '/framfaersla/greidsluaetlun',
  SocialInsuranceMaintenancePaymentsReasoning = '/framfaersla/forsendur-greidslna',
  SocialInsuranceMaintenanceIncomePlan = '/framfaersla/tekjuaaetlun',
  SocialInsuranceMaintenanceIncomePlanDetail = '/framfaersla/tekjuaaetlun/nuverandi',
}

export enum UnemploymentBenefitsPaths {
  Root = '/framfaersla/atvinnuleysisbaetur',
  Status = '/framfaersla/atvinnuleysisbaetur/minstada',
  Income = '/framfaersla/atvinnuleysisbaetur/tekjur',
  MyData = '/framfaersla/atvinnuleysisbaetur/mingogn',
}
export enum ActivationAllowancePaths {
  Root = '/framfaersla/virknistyrkur',
  Status = '/framfaersla/virknistyrkur/minstada',
  MyData = '/framfaersla/virknistyrkur/mingogn',
}
