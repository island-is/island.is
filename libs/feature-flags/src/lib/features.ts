export enum Features {
  testing = 'do-not-remove-for-testing-only',
  // Integrate auth-api with user-profile-api.
  userProfileClaims = 'shouldAuthApiReturnUserProfileClaims',
  shouldAuthIdsApiUseNationalRegistryV3 = 'shouldAuthIdsApiUseNationalRegistryV3',

  // Application visibility flags
  exampleApplication = 'isExampleApplicationEnabled',
  accidentNotification = 'isAccidentNotificationEnabled',
  europeanHealthInsuranceCard = 'isEuropeanHealthInsuranceCardApplicationEnabled',
  passportApplication = 'isPassportApplicationEnabled',
  passportAnnulmentApplication = 'isPassportAnnulmentApplicationEnabled',
  drivingLicenseAdvanced = 'isDrivingLicenseAdvancedEnabled',
  financialStatementInao = 'financialStatementInao',
  consultationPortalApplication = 'isConsultationPortalEnabled',
  childrenResidenceChangeV2 = 'isChildrenResidenceChangeV2Enabled',
  complaintsToAlthingiOmbudsman = 'isComplaintToAlthingiOmbudsmanEnabled',
  homeSupport = 'isHomeSupportEnabled',
  machineLicenseCardReissue = 'isMachineLicenseCardReissueEnabled',
  officialJournalOfIceland = 'isOfficialJournalOfIcelandEnabled',
  officialJournalOfIcelandRegulations = 'isOjoiRegulationApplicationPathEnabled',
  legalGazette = 'isLegalGazetteEnabled',
  HealthInsuranceDeclaration = 'isHealthInsuranceDeclarationEnabled',
  newPrimarySchool = 'isNewPrimarySchoolEnabled',
  FinancialStatementCemetery = 'isFinancialStatementCemeteryEnabled',
  ParliamentaryElectionApplication = 'isParliamentaryElectionApplicationEnabled',
  municipalElectionApplication = 'isMunicipalElectionApplicationEnabled',
  FinancialStatementIndividualElectionEnabled = 'isFinancialStatementIndividualElectionEnabled',
  deathBenefits = 'isdeathbenefitsapplicationenabled',
  FinancialStatementPoliticalPartyEnabled = 'isFinancialStatementPoliticalPartyEnabled',
  rentalAgreement = 'isRentalAgreementEnabled',
  medicalAndRehabilitationPayments = 'isMedicalAndRehabilitationPaymentsEnabled',
  disabilityPension = 'isDisabilityPensionEnabled',
  disabilityPensionLightweightModeEnabled = 'isDisabilityPensionLightweightModeEnabled',
  pensionSupplementEnabled = 'isPensionSupplementEnabled',
  fireCompensationAppraisalEnabled = 'isFireCompensationAppraisalEnabled',
  TerminateRentalAgreementEnabled = 'isterminaterentalagreementsenabled',
  fundingGovernmentProjectsEnabled = 'isFundingGovernmentProjectsEnabled',
  estateReviewEnabled = 'isEstateReviewEnabled',
  inheritanceReportReviewEnabled = 'isInheritanceReportReviewEnabled',
  isConfirmJobSearchEnabled = 'isConfirmJobSearchEnabled',
  isNewDrivingLicenseEnabled = 'isNewDrivingLicenseEnabled',
  isDirectorateOfEqualityApplicationsEnabled = 'isDirectorateOfEqualityApplicationsEnabled',
  isFjarskiptastofaSelfAssessmentEnabled = 'isFjarskiptastofaSelfAssessmentEnabled',
  isConfirmJobOrIncomeEnabled = 'isConfirmJobOrIncomeEnabled',
  isSpeechTherapyWaitingListRegistrationEnabled = 'isSpeechTherapyWaitingListRegistrationEnabled',
  parentalLeaveV2 = 'isParentalLeaveV2Enabled',
  overnightStaysRegistration = 'isOvernightStaysRegistrationEnabled',
  machineLicenseRenewal = 'isMachineLicenseRenewalEnabled',

  // Application System Delegations active
  applicationSystemDelegations = 'applicationSystemDelegations',

  // Service portal modules
  servicePortalHealthPatientPermitsPageEnabled = 'isServicePortalHealthPatientPermitsPageEnabled',
  servicePortalConsentModule = 'isServicePortalConsentModuleEnabled',
  servicePortalSocialInsurancePageEnabled = 'isServicePortalSocialInsurancePageEnabled',
  servicePortalSocialInsuranceIncomePlanPageEnabled = 'isServicePortalSocialInsuranceIncomePlanPageEnabled',
  servicePortalSocialInsurancePaymentPlanInProgress = 'isServicePortalSocialInsurancePaymentPlanInProgress',
  servicePortalHealthReferralsPageEnabled = 'isServicePortalReferralsPageEnabled',
  servicePortalHealthWaitlistsPageEnabled = 'isServicePortalHealthWaitlistsPageEnabled',
  servicePortalHealthMedicineLandlaeknirPageEnabled = 'isServicePortalHealthMedicineLandlaeknirPageEnabled',
  servicePortalHealthMedicineDelegationPageEnabled = 'isServicePortalHealthMedicineDelegationPageEnabled',
  servicePortalHealthBloodPageEnabled = 'isServicePortalHealthBloodPageEnabled',
  servicePortalHealthMovementPrescriptionsPageEnabled = 'isServicePortalHealthMovementPrescriptionsPageEnabled',
  isServicePortalMyContractsPageEnabled = 'isServicePortalMyContractsPageEnabled',
  isServicePortalMyPagesTRBankInformationPageEnabled = 'isServicePortalMyPagesTRBankInformationPageEnabled',
  isServicePortalTRPaymentTypesOverviewPageEnabled = 'isServicePortalTRPaymentTypesOverviewPageEnabled',
  isServicePortalTRPersonalTaxCreditPageEnabled = 'isServicePortalTRPersonalTaxCreditPageEnabled',
  servicePortalDocumentsActionsEnabled = 'isServicePortalDocumentsActionsEnabled',
  isServicePortalDocumentsV3PageEnabled = 'isServicePortalDocumentsV3PageEnabled',
  isServicePortalEstatesEnabled = 'isServicePortalEstatesEnabled',
  isServicePortal2WayMailboxEnabled = 'isServicePortal2WayMailboxEnabled',
  servicePortalPoliceCasesPageEnabled = 'isServicePortalPoliceCasesPageEnabled',
  isServicePortalHealthQuestionnairesPageEnabled = 'isServicePortalHealthQuestionnairesPageEnabled',
  isServicePortalFarmersLandsPageEnabled = 'isServicePortalFarmersLandsPageEnabled',
  isServicePortalUnemploymentBenefitsPageEnabled = 'isServicePortalUnemploymentBenefitsPageEnabled',
  isServicePortalActivationAllowancePageEnabled = 'isServicePortalActivationAllowancePageEnabled',
  isServicePortalEqualityPageEnabled = 'isServicePortalEqualityPageEnabled',
  isServicePortalEqualityServiceProviderEnabled = 'isServicePortalEqualityServiceProviderEnabled',
  isServicePortalHealthOldPregnanciesPageEnabled = 'isServicePortalHealthOldPregnanciesPageEnabled',

  // Health Aid and Nutrition Renewal feature enabled
  servicePortalHealthAidAndNutritionRenewalEnabled = 'isServicePortalHealthAidAndNutritionRenewalEnabled',
  //Occupational License Health directorate fetch enabled
  occupationalLicensesHealthDirectorate = 'isHealthDirectorateOccupationalLicenseEnabled',
  healthPaymentOverview = 'isHealthPaymentsDocumentOverviewEnabled',
  isIDSAdminSsoSettingEnabled = 'isIDSAdminSsoSettingEnabled',
  isIDSAdminStepUpAuthEnabled = 'isIDSAdminStepUpAuthEnabled',
  isNewPermissionsOptionsEnabled = 'isNewPermissionsOptionsEnabled',
  showIdsAdminControls = 'showIdsAdminControls',
  showThirdPartyUrlOptions = 'showThirdPartyUrlOptions',
  isIdentityDocumentEnabled = 'isIdentityDocumentEnabled',
  isServicePortalHealthAppointmentsPageEnabled = 'isServicePortalHealthAppointmentsPageEnabled',
  isServicePortalHealthMessagesPageEnabled = 'isServicePortalHealthMessagesPageEnabled',
  isServicePortalHealthPaymentOverviewTotalPageEnabled = 'isServicePortalHealthPaymentOverviewTotalPageEnabled',
  isServicePortalHealthPregnancyPageEnabled = 'isServicePortalHealthPregnancyPageEnabled',
  isServicePortalHealthTreatmentsPageEnabled = 'isServicePortalHealthTreatmentsPageEnabled',
  //New License service fetch enabled
  licensesV2 = 'isLicensesV2Enabled',
  pkPassV2 = 'isPkPassV2Enabled',

  isServicePortalFinanceTransactionsV3Enabled = 'IsServicePortalFinanceTransactionsV3Enabled',

  //Is social administration payment plan 2025 enabled?
  isServicePortalPaymentPlan2025Enabled = 'isServicePortalPaymentPlan2025Enabled',

  //Is vehicle bulk mileage graph enabled?
  isServicePortalVehicleBulkMileageSubdataPageEnabled = 'isServicePortalVehicleBulkMileageSubdataPageEnabled',

  //Is vehicle mileage fee (kílómetragjald) tab enabled?
  isServicePortalVehicleMileageFeePageEnabled = 'isServicePortalVehicleMileageFeePageEnabled',

  //Enable sailors page
  isServicePortalSailorsPageEnabled = 'isServicePortalSailorsPageEnabled',

  //Possible universities
  isUniversityOfAkureyriEnabled = 'isUniversityOfAkureyriEnabled',
  isAgriculturalUniversityOfIcelandEnabled = 'isAgriculturalUniversityOfIcelandEnabled',
  isBifrostUniversityEnabled = 'isBifrostUniversityEnabled',
  isHolarUniversityEnabled = 'isHolarUniversityEnabled',
  isIcelandUniversityOfTheArtsEnabled = 'isIcelandUniversityOfTheArtsEnabled',

  //License service license scanner disabled
  isLicenseScannerDisabled = 'isLicenseScannerDisabled',

  //License service new drivers license client enabled
  licenseServiceDrivingLicenseClient = 'isLicenseServiceDrivingLicenceClientV2Enabled',
  licenseServiceDrivingLicencePhotoCheckDisabled = 'isLicenseServiceDrivingLicencePhotoCheckDisabled',

  //Enable intellectual properties fetch
  isIntellectualPropertyModuleEnabled = 'isIntellectualPropertyModuleEnabled',

  // When on, the fishing license lookups and application submission use the
  // v2 client (STAV-Protected/veidileyfi-v1) instead of the original one
  isFishingLicenseV2Enabled = 'isFishingLicenseV2Enabled',

  // When on, new general fishing license applications fetch their payment
  // catalog from, and are charged by, Stofnun atvinnuveganna instead of
  // Fiskistofa. Applications that already fetched a catalog keep their
  // organisation.
  isFishingLicenseStavOrganizationEnabled = 'isFishingLicenseStavOrganizationEnabled',

  // Application delegation flags
  isFishingLicenceCustomDelegationEnabled = 'isFishingLicenceCustomDelegationEnabled',

  //Application system
  applicationSystemHistory = 'applicationSystemHistory',
  isApplicationSystemTranslationsEnabled = 'isApplicationSystemTranslationsEnabled',
  isApplicationTranslationWorkspaceReadOnlyEnabled = 'isApplicationTranslationWorkspaceReadOnlyEnabled',

  // When on, events missing from the role's actions are only logged, not rejected
  applicationSystemDisableEventPermissionCheck = 'applicationSystemDisableEventPermissionCheck',

  // Search indexer
  shouldSearchIndexerResolveNestedEntries = 'shouldSearchIndexerResolveNestedEntries',

  // Userprofile Collection
  isIASSpaPagesEnabled = 'isiasspapagesenabled',
  notificationSettingsMetricsEnabled = 'notificationSettingsMetricsEnabled',

  // Disable new login restrictions
  disableNewDeviceLogins = 'disableNewDeviceLogins',

  // App logins on My Pages
  isMyPagesAppLoginsEnabled = 'isMyPagesAppLoginsEnabled',

  // Notifications
  isNotificationEmailWorkerEnabled = 'isnotificationemailworkerenabled',
  isServicePortalOnlyActionablePriorityNotificationsEnabled = 'isServicePortalOnlyActionablePriorityNotificationsEnabled',
  isServicePortalNotificationsV2PageEnabled = 'isServicePortalNotificationsV2PageEnabled',

  // New/updated delegation notification
  isDelegationNotificationEnabled = 'isDelegationNotificationEnabled',

  isDelegationConfirmationEnabled = 'isDelegationConfirmationEnabled',

  // Granting a pharmacy delegation needs an electronic ID step-up
  isHealthMedicineDelegationStepUpEnabled = 'isHealthMedicineDelegationStepUpEnabled',

  shouldSendEmailNotificationsToDelegations = 'shouldSendEmailNotificationsToDelegations',

  shouldSendEmailNotificationsToCompanyUserProfiles = 'shouldSendEmailNotificationsToCompanyUserProfiles',

  // Single sign on passkeys
  isPasskeyRegistrationEnabled = 'isPasskeyRegistrationEnabled',
  isPasskeyAuthEnabled = 'isPasskeyAuthEnabled',

  // Islandis Payment
  isIslandisPaymentEnabled = 'islandisPayment',
  useIslandisPaymentForApplicationSystem = 'useIslandisPaymentForApplicationSystem',
  isIslandisInvoicePaymentEnabled = 'isIslandisInvoicePaymentEnabled',
  isIslandisApplePayPaymentEnabled = 'isIslandisApplePayPaymentEnabled',
  isIslandisApplePayStrictSignatureVerificationEnabled = 'isIslandisApplePayStrictSignatureVerificationEnabled',
  isIslandisGooglePayPaymentEnabled = 'isIslandisGooglePayPaymentEnabled',
  isIslandisGooglePayPaymentAllowedForUser = 'isIslandisGooglePayPaymentAllowedForUser',
  isIslandisGooglePayDeviceTokensEnabled = 'isIslandisGooglePayDeviceTokensEnabled',
  isIslandisBankTransferPaymentEnabled = 'isIslandisBankTransferPaymentEnabled',
  isIslandisBankTransferPaymentAllowedForCompany = 'isIslandisBankTransferPaymentAllowedForCompany',
  isIslandisDebtPaymentEnabled = 'isIslandisDebtPaymentEnabled',

  isPayDebtsApplicationEnabled = 'isPayDebtsApplicationEnabled',

  // Should auth api use national registry v3 for checking deceased status
  isNationalRegistryV3DeceasedStatusEnabled = 'isNationalRegistryV3DeceasedStatusEnabled',

  // Should auth api use national registry v3 (Midlun) for incoming ward (legal guardian) delegations
  isDelegationIncomingWardV3Enabled = 'isDelegationIncomingWardV3Enabled',

  delegationTypesWithNotificationsEnabled = 'delegationTypesWithNotificationsEnabled',

  // Should user-notification worker check deceased status via national registry
  isUserNotificationDeceasedCheckEnabled = 'isUserNotificationDeceasedCheckEnabled',

  // Should user-notification worker check inactive company status via company registry
  isUserNotificationInactiveCompanyCheckEnabled = 'isUserNotificationInactiveCompanyCheckEnabled',

  // Allow fake data
  digitalTachographDriversCardAllowFakeData = 'digitalTachographDriversCardAllowFakeData',

  isPortalAirDiscountPageDisabled = 'isPortalAirDiscountPageDisabled',

  isMileCarEnabled = 'isMileCarEnabled',
  isHHCourseApplicationEnabled = 'isHHCourseApplicationEnabled',

  // Use new vacancy API client (Financial Management Authority/Elfur) instead of old X-Road client
  useNewVacancyApi = 'useNewVacancyApi',
  // Questionnaires
  questionnairesFromEL = 'isQuestionnairesHealthDirectorateClientEnabled',
  questionnairesFromLSH = 'isQuestionnairesLshClientEnabled',

  // Use new delegation system
  useNewDelegationSystem = 'useNewDelegationSystem',

  isDelegationRequestsEnabled = 'isDelegationRequestsEnabled',
  isDelegationRequestNotificationEnabled = 'isDelegationRequestNotificationEnabled',

  // Validate Personal representative delegations at syslumenn
  usePersonalRepresentativesFromSyslumenn = 'usePersonalRepresentativesFromSyslumenn',
  // SMS Notifications
  isSmsNotificationEnabled = 'isSmsNotificationEnabled',
  isSendSmsNotificationsEnabled = 'isSendSmsNotificationsEnabled',

  // Notifications settings
  isOnlyActionablePriorityNotificationsEnabled = 'isOnlyActionablePriorityNotificationsEnabled',
  // Should user-notification skip notifications in categories the user has blocked
  isNotificationBlockedCategoriesEnabled = 'isNotificationBlockedCategoriesEnabled',

  // Primary school (guardian-facing)
  isServicePortalPrimarySchoolPageEnabled = 'isServicePortalPrimarySchoolPageEnabled',
  // Primary school key information (lykilupplýsingar). Its own switch, so key
  // info can be held back while the rest of the primary-school page is live.
  isServicePortalPrimarySchoolKeyInfoEnabled = 'isServicePortalPrimarySchoolKeyInfoEnabled',
  // Education overview (Mín menntun) at /menntun/yfirlit
  isServicePortalEducationOverviewPageEnabled = 'isServicePortalEducationOverviewPageEnabled',
  // Primary school PDF viewer modal
  isServicePortalPrimarySchoolPdfViewerEnabled = 'isServicePortalPrimarySchoolPdfViewerEnabled',
  // Switches between current and new primary-school PDF implementations in download-service
  downloadServiceMmsPrimarySchoolImplementationTest = 'downloadServiceMmsPrimarySchoolImplementationTest',
  // New health overview page (incl. sidebar contact box)
  isNewHealthOverviewPageEnabled = 'isNewHealthOverviewPageEnabled',
  // University micro-credentials (örnám)
  servicePortalUniversityMicroCredentialsEnabled = 'isServicePortalUniversityMicroCredentialsPageEnabled',
  // Car recycling
  isNewCarRecyclingBackendEnabled = 'isNewCarRecyclingBackendEnabled',
  // Housing Benefits
  isHousingBenefitsEnabled = 'isHousingBenefitsApplicationEnabled',
  // Law and order: Court of Appeals appeal summons and verdict
  isLawAndOrderCourtOfAppealsEnabled = 'isLawAndOrderCourtOfAppealsEnabled',

  organizationFooterComesFromOrganizationPage = 'organizationFooterComesFromOrganizationPage',

  // Application scheduled notification flags
  transferOfVehicleOwnershipScheduledNotifications = 'isTransferOfVehicleOwnershipScheduledNotificationsEnabled',
  changeCoOwnerOfVehicleScheduledNotifications = 'isChangeCoOwnerOfVehicleScheduledNotificationsEnabled',
  changeOperatorOfVehicleScheduledNotifications = 'isChangeOperatorOfVehicleScheduledNotificationsEnabled',
  trainingLicenseOnWorkMachineScheduledNotifications = 'isTrainingLicenseOnWorkMachineScheduledNotificationsEnabled',
  transferOfMachineOwnershipScheduledNotifications = 'isTransferOfMachineOwnershipScheduledNotificationsEnabled',
  secondarySchoolScheduledNotifications = 'isSecondarySchoolScheduledNotificationsEnabled',
  passportScheduledNotifications = 'isPassportScheduledNotificationsEnabled',
  idCardScheduledNotifications = 'isIdCardScheduledNotificationsEnabled',

  financialAidVeitaEnabled = 'isFinancialAidVeitaEnabled',
}

export enum ServerSideFeature {
  testing = 'do-not-remove-for-testing-only',
  drivingLicense = 'driving-license-use-v1-endpoint-for-v2-comms',
}
