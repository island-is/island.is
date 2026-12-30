import { TranslatedMessages } from './index'

export const en: TranslatedMessages = {
  // General buttons
  'button.change': 'Change',
  'button.open': 'Open',
  'button.moreInfoHere': 'More info here',
  'button.seeMore': 'See more',

  // login
  'login.languageButtonText': 'Íslenska',
  'login.outdatedBrowserTitle': 'Outdated browser',
  'login.outdatedBrowserMessage':
    'You have an unsupported browser version, please update it through the Play Store.',
  'login.outdatedBrowserUpdateButton': 'Update',
  'login.outdatedBrowserCancelButton': 'Cancel',
  'login.expiredTitle': 'Session expired',
  'login.expiredMessage': 'Please log in again.',
  'login.back': 'Back',
  'login.welcome.title': 'All public services in one place',
  'login.welcome.loginButton': 'Log in',
  'login.welcome.terms': 'Terms',
  'login.welcome.help': 'Help',
  'login.identifier.title': 'Log in',
  'login.identifier.subtitle': 'Choose how you want to log in.',
  'login.identifier.method.sim': 'Electronic ID',
  'login.identifier.method.app': 'Auðkenni app',
  'login.identifier.phoneLabel': 'Phone number',
  'login.identifier.nationalIdLabel': 'National ID number',
  'login.identifier.submit': 'Authenticate',
  'login.smsCode.title': 'Two-factor authentication',
  'login.smsCode.subtitle':
    "As you're logging in on a new device, we've sent a code to {phoneNumber}.",
  'login.smsCode.label': 'Security code',
  'login.smsCode.submit': 'Confirm',
  'login.smsCode.next': 'After this you continue to log in with electronic ID.',
  'login.error.newLoginRestricted':
    "You've restricted logins from unknown devices. Log in to My pages on a known device to turn this off.",
  'login.error.wrongSmsCode': 'Wrong code. {attemptsLeft} attempts left.',
  'login.error.wrongSmsCodeLastAttempt': 'Wrong code. One attempt left.',
  'login.error.smsCodeAttemptsUsed':
    "Couldn't confirm the code. Please start again.",
  'login.error.declined': 'User not found.',
  'login.error.expired': 'The request timed out. Try again.',
  'login.error.deviceCheckUnavailable':
    "Couldn't log you in right now. Try again in a few minutes.",
  'login.error.unsupportedDeviceTitle': "Couldn't log you in on this device",
  'login.error.unsupportedDevice':
    "This device may not meet the app's requirements. Update the app and the operating system, then try again.",
  'login.error.failed': "Couldn't log you in. Try again.",

  // app lock
  'applock.openWithBiometrics': 'Open with {biometricType}',
  'applock.useElectronicId': 'Use electronic ID',
  'applock.openWithElectronicId': 'Open with electronic ID',
  'applock.biometricsFailedTitle': 'Authentication failed',
  'applock.biometricsFailedMessage': 'Try again or use electronic ID.',
  'applock.biometricsLockedOutTitle': '{biometricType} is turned off',
  'applock.biometricsLockedOutMessage':
    'Too many failed attempts. Open the app with electronic ID.',
  'applock.offlineMessage':
    'You can open the app with {biometricType} and see information saved on the phone.',
  'applock.electronicIdFailedTitle': "Couldn't open the app",
  'biometrics.enableFailedTitle': "Couldn't turn on {biometricType}",
  'electronicId.error.tryAgain': 'Try again.',
  'electronicId.error.tooManyRequests':
    'Too many electronic ID requests for now. Try again in a few minutes.',
  'applock.logout': 'Log out',
  'biometrics.close': 'Close',
  'biometrics.turnedOffTitle': '{biometricType} is turned off for Ísland.is',
  'biometrics.turnedOffMessage':
    'Turn on {biometricType} for Ísland.is in your device settings.',
  'biometrics.notNow': 'Not now',
  'biometrics.notEnrolledTitle': 'No biometrics set up',
  'biometrics.notEnrolledTitle.android': 'No fingerprint set up',
  'biometrics.notEnrolledMessage.ios':
    "Set up {biometricType} in your phone's settings to open the app with it.",
  'biometrics.openSettings': 'Open settings',

  // log in again after the update
  'relogin.title': 'Enhanced security',
  'relogin.body':
    'A PIN can no longer be used to log in to <b>the Ísland.is app.</b>',
  'relogin.description':
    'Log in with electronic ID. After that you can use Face ID or fingerprint.',
  'relogin.loginButton': 'Log in with electronic ID',

  // waiting for approval with electronic ID
  'electronicId.title': 'Confirm the authentication',
  'electronicId.subtitle.login': 'Request sent to your phone',
  'electronicId.subtitle.unlock': 'The Ísland.is app',
  'electronicId.subtitle.enableBiometrics':
    'Turn on {biometricType} in the Ísland.is app',
  'electronicId.codeLabel': 'Security code',
  'electronicId.instructions':
    'Confirm if the same number appears on your phone. The security code is not your electronic ID PIN.',
  'electronicId.instructions.app':
    'Confirm if the same number appears in the Auðkenni app. The security code is not your electronic ID PIN.',
  'electronicId.useAuthenticatorApp': 'Confirm with the Auðkenni app',
  'electronicId.cancel': 'Cancel',
  'electronicId.retry': 'Try again',
  'electronicId.back': 'Back',

  // an action that needs a fresh electronic ID first (step-up)
  'stepUp.deniedTitle': 'Authentication cancelled',
  'stepUp.denied': 'The authentication was cancelled and nothing was done.',
  'stepUp.expiredTitle': 'Time ran out',
  'stepUp.expired':
    'The authentication was not confirmed in time and nothing was done.',
  'stepUp.refusedTitle': 'Authentication failed',
  'stepUp.refused':
    'The authentication could not be confirmed and nothing was done. You can try again.',
  'stepUp.failedTitle': 'Something went wrong',
  'stepUp.failed':
    'The authentication succeeded but the action could not be completed. You can try again.',
  'stepUp.unavailable':
    'Confirming with electronic ID is not available right now. Nothing was done.',

  // onboarding
  'onboarding.notifications.title': 'Allow notifications',
  'onboarding.notifications.body':
    'Get notifications about new documents or other important things.',
  'onboarding.notifications.allowNotificationsButtonText':
    'Allow notifications',
  'onboarding.notifications.decideLaterButtonText': 'Skip for now',
  'onboarding.appLock.title':
    'Screen lock ensures that no one can open the app except you.',
  'onboarding.biometrics.title': 'Allow biometrics',
  'onboarding.biometrics.bodyWithoutPin':
    'Open the app with {biometricType}. If you skip this, you will need electronic ID every time.',
  'onboarding.biometrics.strongNotEnrolled':
    'Only fingerprint or secure face unlock can be used to open the app. Set one up in your device settings.',
  'onboarding.biometrics.notEnrolled':
    "Your device supports {biometricType} but you haven't enrolled into it yet.",
  'onboarding.biometrics.noAuthenticationTypes':
    'Your device does not support biometrics',
  'onboarding.biometrics.useBiometricsButtonText': 'Use {biometricType}',
  'onboarding.biometrics.skipButtonText': 'Skip for now',
  'onboarding.biometrics.turnedOffTitle':
    'Allow {biometricType} for the Ísland.is app',
  'onboarding.biometrics.turnedOffBody':
    '{biometricType} is turned off for Ísland.is in your device settings. Without {biometricType} you open the app with electronic ID every time.',
  'onboarding.biometrics.openSettingsButton': 'Open device settings',
  'onboarding.biometrics.type.faceId': 'Face ID',
  'onboarding.biometrics.type.biometrics': 'biometrics',
  'onboarding.biometrics.type.fingerprint': 'fingerprint',
  'onboarding.biometrics.type.iris': 'iris scanner',
  'biometrics.enrollmentChanged.title': 'Biometrics turned off',
  'biometrics.enrollmentChanged.message':
    'The biometrics registered on this device have changed. Unlock the app with electronic ID and turn biometrics back on in settings.',
  'biometrics.unavailable.message':
    'The app can no longer be opened with biometrics. Open it with electronic ID and turn biometrics back on in settings.',
  'onboarding.privacy.title': 'Privacy',
  'onboarding.privacy.body':
    "You can read Digital Iceland's policy on the handling of personal data on Ísland.is",
  'onboarding.privacy.linkText': 'Privacy policy of Ísland.is',
  'onboarding.privacy.continueButtonText': 'Continue',

  // personal info screen
  'personalInfo.screenTitle': 'Personal info',

  // user
  'user.screenTitle': 'User',
  'user.tabs.preferences': 'Settings',
  'user.tabs.personalInfo': 'Personal info',

  // setting screen
  'setting.screenTitle': 'Settings',

  // user: settings
  'settings.infoBoxText': 'Configure your app preferences',
  'settings.accessibilityLayout.groupTitle': 'Layout and accessibility',
  'settings.accessibilityLayout.language': 'Language',
  'settings.accessibilityLayout.sytemDarkMode': 'Use system appearance',
  'settings.accessibilityLayout.darkMode': 'Dark mode',
  'settings.usersettings.groupTitle': 'My settings',
  'settings.usersettings.telephone': 'Telephone',
  'settings.usersettings.email': 'Email',
  'settings.usersettings.bankinfo': 'Bank info',
  'settings.communication.groupTitle': 'Notifications and communication',
  'settings.communication.channelLinkLabel': 'Communication channels',
  'settings.communication.channelLinkDescription':
    'Choose how you want to receive notifications from institutions',
  'settings.communication.categoriesLinkLabel': 'Institutions',
  'settings.communication.categoriesLinkDescription':
    'Choose which institution or category you want to receive notifications from',
  'settings.communication.newNotificationsErrorTitle': 'Error',
  'settings.communication.newNotificationsErrorDescription':
    'Failed to update settings',
  'settings.communication.notificationsNotEnabledTitle':
    'Notifications are not enabled on this device',
  'settings.communication.notificationsNotEnabledDescription':
    'You need to allow notifications on this device to receive them from Island.is.',
  'settings.communication.notificationsNotEnabledLinkText':
    'Allow notifications',
  'settings.communication.notificationsBlockedTitle':
    'Notifications are turned off on this device',
  'settings.communication.notificationsBlockedDescription':
    "Island.is can't send you notifications until you allow them in your device settings.",
  'settings.communication.notificationsBlockedLinkText': 'Open device settings',
  'settings.communication.notificationsBlockedAlertTitle':
    'Allow notifications on this device?',
  'settings.communication.notificationsBlockedAlertDescription':
    "Notifications from Island.is are turned off in your device settings. You'll need to turn them on there.",
  'settings.communication.notificationsBlockedAlertCancelButton': 'Not now',
  'settings.communication.notificationsBlockedAlertOpenSettingsButton':
    'Open settings',
  // Notification channels screen (opened from settings)
  'notificationsChannels.title': 'Communication channels',
  'notificationsChannels.description':
    'Choose how you want to receive notifications from institutions.',
  'notificationsChannels.emailLabel': 'Notifications in email',
  'notificationsChannels.emailDescription':
    'Government agencies can send you notifications in email.',
  'notificationsChannels.inAppLabel': 'Notifications in the Island.is app',
  'notificationsChannels.inAppDescription':
    'Government agencies can send you notifications in the Island.is app.',
  'notificationsChannels.smsLabel': 'Notifications by SMS',
  'notificationsChannels.smsDescription':
    'You can receive certain notifications from government agencies by text message.',

  // Notification categories screen (opened from settings)
  'notificationsCategories.title': 'Institutions',
  'notificationsCategories.description':
    'Choose which institution or category you want to receive notifications from.',
  'notificationsCategories.disclaimer':
    'Only institutions and categories you have already received messages from are shown here.',
  'notificationsCategories.actionableOnlyTitle':
    'Actionable notifications only',
  'notificationsCategories.actionableOnlyDescription':
    'Only notifications that require action from you, so you do not miss important items even if you do not want all notifications.',
  'notificationsCategories.senderBlocked': 'Institution declined',
  'notificationsCategories.blockedCountOne': '{count} category declined',
  'notificationsCategories.blockedCountOther': '{count} categories declined',
  'notificationsCategories.emptyTitle': 'No categories',
  'notificationsCategories.emptyDescription':
    'You have not received any notifications with categories yet, so this list stays empty until you do.',
  'notificationsCategories.unavailableTitle': 'Not available',
  'notificationsCategories.unavailableDescription':
    'This setting is not available at the moment.',
  'notificationsCategories.searchPlaceholder':
    'Search institutions or categories',
  'notificationsCategories.noResultsTitle': 'No results',
  'notificationsCategories.noResultsDescription':
    'No institution or category matches your search.',
  'notificationsCategories.actionableOnlyActiveTitle':
    'Categories do not apply',
  'notificationsCategories.actionableOnlyActiveDescription':
    'When only actionable notifications are on, categories do not apply. Turn this off to choose categories.',

  'settings.security.privacyTitle': 'Privacy Policy',
  'settings.security.privacySubTitle': 'Digital Iceland',
  'settings.security.groupTitle': 'Security and privacy',
  'settings.security.enableBiometricsLabel': 'Turn on {biometricType}',
  'settings.security.enableBiometricsDescription':
    'Otherwise you open the app with electronic ID',
  'settings.security.createPasskeyLabel': 'Create a passkey',
  'settings.security.createPasskeyDescription':
    'To automatically sign in to Island.is through the app in this device',
  'settings.security.removePasskeyLabel': 'Delete passkey',
  'settings.security.removePasskeyDescription':
    'By deleting your passkey you skip signing in automatically to Island.is with the app',
  'settings.security.removePasskeyPromptTitle':
    'Do you want to delete the passkey?',
  'settings.security.removePasskeyPromptDescription':
    'By deleting your passkey you can not sign in automatically to Island.is with the app',
  'settings.security.removePasskeyButton': 'Delete',
  'settings.security.removePasskeyCancelButton': 'Cancel',
  'settings.about.groupTitle': 'About',
  'settings.about.versionLabel': 'Version',
  'settings.about.logoutLabel': 'Logout',
  'settings.about.logoutDescription': 'You will have to login again',
  'settings.about.codePushLabel': 'Updates',
  'settings.about.codePushLoading': 'Loading...',
  'settings.about.codePushUpToDate': 'The app is up to date',
  'settings.about.codePushUpToDateTitle': 'Up to date',
  'settings.about.codePushUpdateCancelledTitle': 'Update cancelled',
  'settings.about.codePushUpdateCancelledDescription':
    'The update was cancelled',
  'settings.about.codePushUpdateInstalledTitle': 'Update installed',
  'settings.about.codePushUpdateInstalledDescription':
    'The app has been updated',
  'settings.about.codePushUpdateErrorTitle': 'Unknown error',
  'settings.about.codePushUpdateErrorDescription': 'An unknown error occurred',

  // user: personal info
  'user.natreg.infoBox': 'Your registration at Registers Iceland',
  'user.natreg.description':
    'Below is data about you retrieved from Registers Iceland',
  'user.natreg.displayName': 'Full name',
  'user.natreg.nationalId': 'Social ID',
  'user.natreg.birthPlace': 'Birthplace',
  'user.natreg.legalResidence': 'Legal domicile',
  'user.natreg.gender': 'Gender',
  'user.natreg.genderValue': `{
    gender,
    select,
    FEMALE {Female}
    MALE {Male}
    TRANSGENDER {Transgender}
    MALE_MINOR {Boy}
    FEMALE_MINOR {Girl}
    TRANSGENDER_MINOR {Transgender}
    other {Unknown}
  }`,
  'user.natreg.maritalStatus': 'Marital status',
  'user.natreg.maritalStatusValue': `{
    maritalStatus,
    select,
    MARRIED {Married}
    UNMARRIED {Unmarried}
    WIDOWED {Widowed}
    SEPARATED {Separated}
    DIVORCED {Divorced}
    MARRIED_LIVING_SEPARATELY {Married, living separately}
    MARRIED_TO_FOREIGN_LAW_PERSON {Icelandic citizen married to a foreign citizen that does not fulfil registration requirements}
    FOREIGN_RESIDENCE_MARRIED_TO_UNREGISTERED_PERSON {Icelandic citizen with legal residence in foreign country; married to a non-registered foreign citizen}
    ICELANDIC_RESIDENCE_MARRIED_TO_UNREGISTERED_PERSON {Icelandic citizen with legal residence in Iceland; relations with a foreigner not on record}
    other {Unknown}
  }`,
  'user.natreg.citizenship': 'Citizenship',
  'user.natreg.religion': 'Religion',
  'user.natreg.settingsButton': 'Go to settings',

  // Home
  'home.screenTitle': 'Overview',
  'home.applicationsStatus': 'Applications',
  'home.allApplications': 'Digital applications',
  'home.welcomeText': 'Hi',
  'home.goodDay': 'Good day,',
  'home.vehicleModule.summary':
    'Enter mileage of electric and plug-in hybrid vehicles',
  'home.vehicleModule.button': 'My vehicles',
  'button.seeAll': 'See all',

  // home options
  'homeOptions.screenTitle': 'Home screen',
  'homeOptions.heading.title': 'Configure home screen',
  'homeOptions.heading.subtitle':
    'Here you can configure what is displayed on the home screen.',
  'homeOptions.notifications': 'Latest notifications',
  'homeOptions.inbox': 'Latest in inbox',
  'homeOptions.licenses': 'Licenses',
  'homeOptions.applications': 'Applications',
  'homeOptions.vehicles': 'Vehicles',
  'homeOptions.airDiscount': 'Air discount scheme',
  'homeOptions.appointments': 'Doctor appointments',

  // inbox
  'inbox.screenTitle': 'Inbox',
  'inbox.bottomTabText': 'Inbox',
  'inbox.searchPlaceholder': 'Search...',
  'inbox.loadingText': 'Searching...',
  'inbox.resultText': 'results',
  'inbox.singleResultText': 'result',
  'inbox.noResultText': 'No results',
  'inbox.emptyListTitle': 'There are currently no documents',
  'inbox.emptyListDescription':
    'When you receive electronic documents from the government, they will appear here.',
  'inbox.markAllAsReadPromptTitle': 'Do you want to mark all as read?',
  'inbox.markAllAsReadPromptDescription': 'This action cannot be undone',
  'inbox.markAllAsReadPromptCancel': 'Cancel',
  'inbox.markAllAsReadPromptConfirm': 'Mark all as read',
  'inbox.cardNoInboxDocuments':
    'When you receive mail in your mailbox, it will appear here.',
  'inbox.urgent': 'Urgent',
  'inbox.openDocument': 'Open document',

  // inbox filters
  'inboxFilters.screenTitle': 'Filter documents',
  'inboxFilters.unreadOnly': 'Show unread only',
  'inboxFilters.starred': 'Starred',
  'inboxFilters.archived': 'Archived',
  'inbox.filterButtonTitle': 'Filter',
  'inbox.filterOpenedTagTitle': 'Unread',
  'inbox.filterArchivedTagTitle': 'Archived',
  'inbox.filterStarredTagTitle': 'Starred',
  'inbox.filterOrganizationTitle': 'Institution',
  'inbox.filterCategoryTitle': 'Category',
  'inbox.filterDatesTitle': 'Dates',
  'inbox.filterClearButton': 'Clear',
  'inbox.filterApplyButton': 'Apply filters',
  'inbox.filterDateFromLabel': 'Date from',
  'inbox.filterDateToLabel': 'Date to',
  'inbox.filterDatePlaceholder': 'Choose a date',
  'inbox.filterDateConfirm': 'Confirm',
  'inbox.filterDateCancel': 'Cancel',

  // inbox bulk select
  'inbox.bulkSelectButton': 'Select documents',
  'inbox.bulkSelectAllButton': 'Select all',
  'inbox.bulkDeselectAllButton': 'Deselect all',
  'inbox.bulkSelectCancelButton': 'Cancel',
  'inbox.bulkSelectActionStar': 'Star',
  'inbox.bulkSelectActionArchive': 'Archive',
  'inbox.bulkSelectActionRead': 'Mark as read',
  'inbox.bulkSelect.starSuccess': 'Selected documents starred',
  'inbox.bulkSelect.archiveSuccess': 'Selected documents archived',
  'inbox.bulkSelect.markAsReadSuccess': 'Selected documents marked as read',
  'inbox.bulkSelect.starError': 'Could not star documents',
  'inbox.bulkSelect.archiveError': 'Could not archive documents',
  'inbox.bulkSelect.markAsReadError': 'Could not mark documents as read',
  'inbox.bulkSelect.pleaseTryAgain': 'Please try again later',

  // document detail
  'documentDetail.screenTitle': 'Document',
  'documentDetail.loadingText': 'Loading document',
  'documentDetail.errorUnknown': 'Error occurred while loading document',
  'documentDetail.buttonReply': 'Reply',
  'documentDetail.buttonCommunications': 'Communications',
  'documentDetail.archiveSuccess': 'Document archived',
  'documentDetail.unarchiveSuccess': 'Document unarchived',
  'documentDetail.bookmarkSuccess': 'Document starred',
  'documentDetail.unbookmarkSuccess': 'Star removed',
  'documentDetail.archiveError': 'Could not archive document',
  'documentDetail.unarchiveError': 'Could not unarchive document',
  'documentDetail.bookmarkError': 'Could not star document',
  'documentDetail.unbookmarkError': 'Could not unstar document',
  'documentDetail.pleaseTryAgain': 'Please try again later',
  'documentDetail.downloadButton': 'Download',
  'documentDetail.archiveButton': 'Archive',
  'documentDetail.bookmarkButton': 'Star',
  'documentDetail.unarchiveButton': 'Unarchive',
  'documentDetail.unbookmarkButton': 'Remove star',

  // document reply
  'documentReply.to': 'To',
  'documentReply.from': 'From',
  'documentReply.message': 'Message',
  'documentReply.messagePlaceholder': 'Write message here',
  'documentReply.uploadAttachment': 'Upload document',
  'documentReply.sendMessage': 'Send message',
  'documentReply.sendMessageError': 'Could not send reply',
  'documentReply.pleaseTryAgain': 'Please try again later',

  // document communications
  'documentCommunications.caseNumber': 'Case number',
  'documentCommunications.copyCaseNumber': 'Copy case number',
  'documentCommunications.initialReply':
    'The message has been received and a case has been created. You can continue the conversation here or via your personal email {email}.',
  'documentCommunications.cannotReply':
    'This message cannot be replied to because the sender has blocked further replies in this conversation.',

  // register email
  'registerEmail.title': 'Please register your email',
  'registerEmail.description':
    'To reply to email, you need to register an email',
  'registerEmail.button': 'Register email',
  'registerEmail.cancel': 'Cancel',

  // wallet
  'wallet.screenTitle': 'Wallet',
  'wallet.bottomTabText': 'Wallet',
  'wallet.scanButton': 'Scan',
  'wallet.alertMessage':
    'To use certificates as valid credentials, you need to transfer them to Apple Wallet.',
  'wallet.emptyListTitle': 'There are currently no documents',
  'wallet.emptyListDescription':
    'When you get e.g. driving licenses, firearms licenses or fishing licenses from the government, they appear here.',
  'wallet.lastUpdated': 'Last updated: {date}',
  'wallet.update': 'Update',
  'wallet.yourLicenses': 'Your licenses',
  'wallet.childLicenses': 'Your children’s licenses',

  // wallet pass
  'walletPass.screenTitle': 'Pass',
  'walletPass.lastUpdate': 'Last updated',
  'walletPass.expirationDate': 'Expiration date',
  'walletPass.errorTitle': 'Error',
  'walletPass.errorNotPossibleToAddDriverLicense':
    'At the moment it is not possible to add driving licenses to the phone.',
  'walletPass.moreInfo': 'More information',
  'walletPass.alertClose': 'Cancel',
  'walletPass.errorCannotAddPasses':
    'You cannot add passes. Please make sure you have Smartwallet installed on your device.',
  'walletPass.errorAddingOrFetching': 'Failed to fetch or add pass.',
  'walletPass.errorNotPossibleOnThisDevice':
    'You cannot add passes on this device.',

  'walletPass.barcodeErrorNotConnected':
    'Not possible to scan barcode if the device is not connected to the internet.',
  'walletPass.barcodeErrorFailedToFetch': 'Unable to fetch barcode',
  'walletPass.barcodeErrorBadSession':
    'The barcode was recently retrieved on another device. Please try again later.',
  'walletPass.validLicense': 'Valid',
  'walletPass.expiredLicense': 'Expired',
  'walletPass.errorFetchingLicense': 'Could not update license',

  // license details
  'licenseDetail.pcard.alert.title': 'Remember the parking card!',
  'licenseDetail.pcard.alert.description':
    'This summary is not valid as a parking card.',
  'licenseDetail.driversLicense.alert.title': 'Are you traveling abroad?',
  'licenseDetail.driversLicense.alert.description':
    'Remember to bring the card since the digital driver license is not valid outside of Iceland.',
  'licenseDetail.ehic.alert.title': 'Remember the card!',
  'licenseDetail.ehic.alert.description':
    'This summary is not valid as a European Health Insurance card.',
  'licenseDetail.passport.alert.title':
    'This is for information only and is not valid for identification or travel',
  'licenseDetail.passport.alert.description':
    'Only the physical document is valid for identification and travel.',
  'licenseDetail.identityDocument.alert.title':
    'This is for information only and is not valid for identification purposes',
  'licenseDetail.identityDocument.alert.description':
    'Only the physical document is valid for identification.',
  'licenseDetail.identityTravelDocument.alert.title':
    'This is for information only and is not valid for identification or travel',
  'licenseDetail.identityTravelDocument.alert.description':
    'Only the physical document is valid for identification and travel.',
  'licenseDetail.warning.title': 'Expires within 6 months',
  'licenseDetail.passport.warning.description':
    'Note that your passport will expire within the next 6 months.',
  'licenseDetail.identityDocument.warning.description':
    'Note that your Id-card will expire within the next 6 months.',
  'licenseDetail.passport.noPassport': 'No valid passport',
  'licenseDetail.identityDocument.noIdentityDocument': 'No valid Id-cards',
  'licenseDetail.apply': 'Apply',
  'licenseDetail.passport.title': 'Passport',
  'licenseDetail.identityDocument.title': 'ID-card',

  // license scanner
  'licenseScanner.title': 'Scan barcode',
  'licenseScanner.helperMessage': 'Point device at barcode',
  'licenseScanner.awaitingPermission': 'Asking for camera permissions',
  'licenseScanner.noCameraAccess': 'Camera not available',
  'licenseScanner.errorUnknown': 'Unknown error',
  'licenseScanner.invalidBarcode': 'Invalid barcode',
  'licenseScanner.errorNetwork': 'Network error',
  'licenseScannerDetail.driverLicenseNumber': 'Driver license number',
  'licenseScannerResult.androidHelp':
    'Press button below the license to get updated barcode.',
  'licenseScannerResult.iosHelp':
    'Press three-dot button below the license. Next, refresh the screen by pulling down from the center to update the barcode.',

  // license scan detail
  'licenseScanDetail.errorCodeMessage': `{
    errorCode,
    select,
    1 {License OK}
    2 {License barcode expired, Try to refresh the barcode and scan again}
    3 {No license info found}
    4 {Request contains some field errors}
    other {Unknown error}
  }`,
  'licenseScanDetail.errorTryToRefresh':
    'Failed to validate driving license. Try to refresh the barcode and scan again.',
  'licenseScanDetail.barcodeExpired':
    'License barcode expired. Try to refresh the barcode and scan again.',

  // license scan results
  'licenseScannerResult.loading': 'Loading data',
  'licenseScannerResult.error': 'Error in scanning',
  'licenseScannerResult.valid': 'Is valid',
  'licenseScannerResult.driverLicenseTitle': 'Driver license (IS)',
  'licenseScannerResult.firarmsLicenseTitle': 'Firearms license (IS)',
  'licenseScannerResult.adrLicenseTitle': 'ADR licens (IS)',
  'licenseScannerResult.vvrLicenseTitle': 'Vinnuvélaskírteini (IS)',
  'licenseScannerResult.errorMessage': 'Error message',
  'licenseScannerResult.name': 'Name',
  'licenseScannerResult.nationalId': 'National ID',
  'licenseScannerResult.birthDate': 'Birthdate',
  'licenseScannerResult.driverLicenseNumber': 'Driver license number',

  // notifications
  'notifications.screenTitle': 'Notifications',
  'notifications.markAllAsRead': 'Mark all as read',
  'notifications.settings': 'My settings',
  'notifications.errorUnknown': 'Error occurred while loading notifications',
  'notifications.emptyListTitle': 'No notifications',
  'notifications.emptyListDescription':
    'When you receive notifications, they will appear here.',
  'notifications.priority.actionable': 'Action required',
  'notifications.priority.important': 'Important',
  'notifications.today': 'Today',
  'notifications.yesterday': 'Yesterday',

  // profile
  'profile.screenTitle': 'More',
  'profile.bottomTabText': 'More',
  'profile.seeInfo': 'See info',
  'profile.myData': 'My information',
  'profile.vehicles': 'Vehicles',
  'profile.assets': 'Assets',
  'profile.finance': 'Finance',
  'profile.airDiscount': 'Air discount',
  'profile.health': 'Health',
  'profile.moreInfo': 'More on my-pages',
  'profile.accessControl': 'Access control',
  'profile.supportPayments': 'Support payments',
  'profile.education': 'Education',
  'profile.lawAndOrder': 'Law and order',
  'profile.occupationalLicenses': 'Occupational licenses',

  // vehicles
  'vehicles.screenTitle': 'Vehicles',
  'vehicles.emptyListTitle': 'No vehicles found for the user',
  'vehicles.emptyListDescription':
    'Vehicles registered to you will appear here.',
  'vehicles.nextInspectionLabel': 'Next inspection {date}',
  'vehicles.mileageRequired': 'Kilometre fee',
  'vehicles.registerMileage': 'Register mileage',

  // vehicles detail
  'vehicleDetail.regno': 'Registration number',
  'vehicleDetail.permno': 'Permanent number',
  'vehicleDetail.firstReg': 'First registration',
  'vehicleDetail.nextInspectionDate': 'Next main inspection',
  'vehicleDetail.color': 'Color',
  'vehicleDetail.insured': 'Insured',
  'vehicleDetail.insuredValue': `{
    isInsured,
    select,
    true {Yes}
    false {No}
    other {Unknown}
  }`,
  'vehicleDetail.unpaidVehicleFee': 'Unpaid vehicle tax',
  'vehicleDetail.trailerWithBrakes':
    'Permissible maximum towable mass of trailer (braked)',
  'vehicleDetail.trailerWithoutBrakes':
    'Permissible maximum towable mass of trailer (unbraked)',
  'vehicleDetail.nedc': 'Exhaust emissions value (NEDC)',
  'vehicleDetail.vehicleWeight': 'Vehicle weight',
  'vehicleDetail.totalWeight': 'Maximum weight',
  'vehicleDetail.capacityWeight': 'Road train weight',
  'vehicleDetail.odometer': 'Odometer',
  'vehicleDetail.lastOdometer': 'Last mileage status',
  'vehicleDetail.moreInfo': 'More information',
  'vehicleDetail.viewMore': 'View',
  'vehicleDetail.noInfo': 'No information received',
  'vehicleDetail.moreOptions': 'More options',

  // vehicle mileage
  'vehicle.mileage.errorTitle': 'Error',
  'vehicle.mileage.errorMileageInputTooLow': 'Mileage input too low',
  'vehicle.mileage.errorMileageInputTooHigh': 'Mileage input too high',
  'vehicle.mileage.errorFailedToUpdate':
    'Update mileage seems to have failed. Please try again later.',
  'vehicle.mileage.successTitle': 'Mileage updated',
  'vehicle.mileage.successMessage': 'Mileage has been updated',
  'vehicle.mileage.promptEditTitle': 'Edit mileage',
  'vehicle.mileage.promptEditButton': 'Edit',
  'vehicle.mileage.promptCancelButton': 'Cancel',
  'vehicle.mileage.inputPlaceholder': 'Enter current mileage',
  'vehicle.mileage.inputLabel': 'Mileage',
  'vehicle.mileage.inputSubmitButton': 'Submit',
  'vehicle.mileage.registerIntervalCopy':
    'Mileage can only be recorded once every 30 days',
  'vehicle.mileage.youAreNotAllowedCopy':
    'Only the main owner or custodian of an credit institution owned vehicle can record the mileage status',
  'vehicle.mileage.moreInformationCopy': 'See more information at Ísland.is',
  'vehicle.mileage.historyTitle': 'Mileage history',
  'vehicle.mileage.editRecordButton': 'Edit mileage',

  // vehicle links
  'vehicle.links.ownerLookup': 'Vehicle registry lookup',
  'vehicle.links.vehicleHistory': 'Vehicle history',
  'vehicle.links.reportOwnerChange': 'Report ownership change',
  'vehicle.links.returnCertificate': 'Return certificate',
  'vehicle.links.nameConfidentiality':
    'Name confidentiality in vehicle registry',

  // vehicle dropdown links
  'vehicle.links.dropdown.orderNumberPlate': 'Order number plate',
  'vehicle.links.dropdown.orderRegistrationCertificate':
    'Order registration certificate',
  'vehicle.links.dropdown.changeCoOwner': 'Change co-owner',
  'vehicle.links.dropdown.changeOperator': 'Change operator',
  'vehicle.links.dropdown.vehicleHistoryReport': 'Vehicle history report',

  // assets overview
  'assetsOvervies.screenTitle': 'Assets',
  'assetsOverview.emptyListTitle': 'No assets found for the user',
  'assetsOverview.emptyListDescription':
    'Assets registered to you will appear here.',

  // assets links
  'assets.links.mortgageCertificate': 'Mortgage certificate',

  // assets details
  'assetsDetail.propertyNumber': 'Property number',
  'assetsDetail.displaySize': 'Size',
  'assetsDetail.activeAppraisal': 'Property appraisal {activeYear}',
  'assetsDetail.plannedAppraisal': 'Property appraisal {plannedYear}',
  'assetsDetail.explanation': 'Explanation',
  'assetsDetail.marking': 'Marking',
  'assetsDetail.municipality': 'Municipality',
  'assetsDetail.postNumber': 'Post number',
  'assetsDetail.buildYearDisplay': 'Build Year Display',

  // finance
  'finance.screenTitle': 'Finance',
  'finance.statusCard.status': 'Status',
  'finance.statusCard.paymentBase': 'Payment base',
  'finance.statusCard.deadline': 'Final due date',
  'finance.statusCard.amount': 'Amount',
  'finance.statusCard.total': 'Total',
  'finance.statusCard.organization': 'Contact information',
  'finance.statusCard.organizationWebsite': 'Website',
  'finance.statusCard.organizationEmail': 'Email',
  'finance.statusCard.organizationPhone': 'Phone',
  'finance.statusCard.schedulePaymentPlan': 'Make a payment schedule',
  'finance.heading.title': 'Financial standing with the government',
  'finance.heading.subtitle':
    'Here you can see an overview of your debt and/or credit balance with the government.',
  'finance.links.payments': 'Payments',
  'finance.links.loans': 'Loans',
  'finance.links.transactions': 'Transactions',
  'finance.links.status': 'Status',

  // finance detail
  'financeDetail.title': 'Detailed information',
  'financeDetail.paymentBase': 'Payment Base',
  'financeDetail.yearAndPeriod': `Year and period`,
  'financeDetail.dueDate': 'Due Date',
  'financeDetail.finalDueDate': 'Final due date',
  'financeDetail.principal': 'Principal',
  'financeDetail.interest': 'Interest',
  'financeDetail.costs': 'Costs',
  'financeDetail.payments': 'Payments',
  'financeDetail.status': 'Status',

  // family
  'family.screenTitle': 'Family',
  'family.emptyListTitle': 'Family information',
  'family.emptyListDescription':
    'Information about your family from the National Registry will appear here.',

  // family details
  'familyDetail.title': 'Info',
  'familyDetail.description': 'Here below are details about a family member',
  'familyDetail.natreg.displayName': 'Full name',
  'familyDetail.natreg.nationalId': 'Social ID',
  'familyDetail.natreg.familyRelation': 'Family Relation',
  'familyDetail.natreg.familyRelationValue': `{
    type,
    select,
    spouse {Spouse}
    child {Child}
    other {Óupplýst}
  }`,
  'familyDetail.natreg.citizenship': 'Citizenship',
  'familyDetail.natreg.birthPlace': 'Birthplace',
  'familyDetail.natreg.legalResidence': 'Legal domicile',
  'familyDetail.natreg.gender': 'Gender',

  // applications screen
  'applications.title': 'Applications',
  'applications.bottomTabText': 'Applications',
  'applications.emptyTitle': 'No applications',
  'applications.emptyDescription':
    'When you apply for services from the government, they will appear here.',
  'applications.incomplete': 'Unfinished applications',
  'applications.completed': 'Finished applications',
  'applications.inProgress': 'Applications in progress',

  // cards
  'applicationStatusCard.openButtonLabel': 'Open application',
  'applicationStatusCard.description': `{
    state,
    select,
    inprogress {The application is being processed}
    completed {Completed}
    rejected {Rejected}
    other {}
  }`,
  'applicationStatusCard.status': `{
    state,
    select,
    inprogress {In progress}
    completed {Completed}
    rejected {Rejected}
    draft {Application in progress}
    approved {Approved}
    notstarted {Not started}
    other {Unknown status}
  }`,
  'applicationStatusCard.draftProgress':
    'You have completed {draftFinishedSteps} of {draftTotalSteps} steps',

  // edit phone
  'edit.phone.screenTitle': 'Edit Phone',
  'edit.phone.description': 'Here you can change your phone number',
  'edit.phone.inputlabel': 'Phone number',
  'edit.phone.button': 'Save',
  'edit.phone.button.empty': 'Save empty',
  'edit.phone.error': 'Error',
  'edit.phone.errorMessage': 'Could not send verification code',

  // edit email
  'edit.email.screenTitle': 'Edit Email',
  'edit.email.description': 'Here you can change your email',
  'edit.email.inputlabel': 'Email',
  'edit.email.button': 'Save',
  'edit.email.button.empty': 'Save empty',
  'edit.email.error': 'Error',
  'edit.email.errorMessage': 'Could not send verification code',

  // edit bank info
  'edit.bankinfo.screenTitle': 'Edit Bank Info',
  'edit.bankinfo.description':
    'Here you can make changes to the bank account that you want the National Administration of Finance to use for reimbursement',
  'edit.bankinfo.inputlabel.bank': 'Bank',
  'edit.bankinfo.inputlabel.book': 'Hb.',
  'edit.bankinfo.inputlabel.number': 'Account number',
  'edit.bankinfo.button': 'Save',
  'edit.bankinfo.error': 'Error',
  'edit.bankinfo.errorMessage': 'Could not save bank info',

  // edit confirm
  'edit.confirm.screenTitle': 'Confirm edit',
  'edit.confirm.description': `Enter the security code that has been sent to {
    type,
    select,
    email {the email you have registered}
    phone {the phone number you have registered}
    other {to you}
  }.`,
  'edit.confirm.inputlabel': 'Security number',
  'edit.cancel.button': 'Cancel',
  'edit.confirm.button': 'Confirm',
  'edit.confirm.error': 'Error',
  'edit.confirm.errorMessage': 'Could not update information',

  // air discount
  'airDiscount.screenTitle': 'Air discount scheme',
  'airDiscount.headingTitle': 'Lower airfares with Air Discount Scheme',
  'airDiscount.headingSubtitle':
    'Each individual is entitled to lower fares on up to three round trips to and from Reykjavík per year (six flights). By using the Loftbrú discount you are acknowledging that you have read the Air Discount scheme terms and conditions.',
  'airDiscount.tosLinkText': 'Terms and conditions',
  'airDiscount.alertTitle': 'Attention',
  'airDiscount.alertDescription':
    'Code gets renewed after 1 usage\n(expires in 24 hours)',
  'airDiscount.myRights': 'My benefits',
  'airDiscount.remainingFares': 'Remaining fares {remaining} of {total}',
  'airDiscount.copyDiscountCode': 'Copy code',
  'airDiscount.bulletPointDiscount':
    'Each discount amounts to 40% of the airfare.',
  'airDiscount.bulletPointUsage':
    "Code enables a discount when booking on airline's booking engine.",
  'airDiscount.activeConnectionCodes': 'Active codes for connecting flights',
  'airDiscount.flight': 'Flight path: {flight}',
  'airDiscount.validTo': 'Valid to: {date} {time}',
  'airDiscount.airfaresUsage': 'Usage in the current season',
  'airDiscount.emptyListTitle': 'No benefits',
  'airDiscount.emptyListDescription':
    'Only inhabitants with a legal domicile in rural areas far away from the Capital area and on islands are eligible for a discount with Loftbru. (see map on loftbru.is)',
  'airDiscount.disabledTitle': 'Loftbru closed',
  'airDiscount.disabledDescription':
    'The Loftbrú Air discount codes are not valid at the moment.',

  // offline
  'offline.title': 'No internet connection',
  'offline.openAppMessage':
    'Connect your device to the internet to open the app.',
  'offline.loginMessage': 'Connect your device to the internet to log in.',
  'offline.message': 'Information has not been updated.',
  'offline.sessionTitle': 'Without a connection',
  'offline.reconnectedTitle': 'Connection is back',
  'offline.reconnectedMessage':
    'Confirm with {biometricType} to get the latest information.',
  'offline.update': 'Update information',
  'offline.connectMessage':
    'Connect your device to the internet and try again.',

  // problem
  'problem.error.tag': 'Error',
  'problem.error.title': 'Service is temporarily down',
  'problem.error.message': 'Please try again later',
  'problem.noData.title': 'No data',
  'problem.noData.message':
    'If you believe you have data that should appear here, please contact service provider.',
  'problem.offline.title': 'No internet connection',
  'problem.offline.message':
    'An error occurred while communicating with the service provider',
  'problem.thirdParty.title': 'Service unreachable',
  'problem.thirdParty.message':
    'An error occurred while communicating with the service provider',

  // passkeys
  'passkeys.headingTitle': 'Sign in with Island.is app',
  'passkeys.openUrlHeadingSubtitle':
    'You are opening Island.is in a browser. Do you want to create a passkey to sign in automatically with the app?',
  'passkeys.headingSubtitle':
    'Do you want to create a passkey to sign in automatically with the app?',
  'passkeys.settings':
    'In settings it is always possible to delete or add a passkey',
  'passkeys.furtherInformation': 'More about passkeys',
  'passkeys.createButton': 'Create a passkey',
  'passkeys.skipButton': 'Skip',
  'passkeys.errorRegistering': 'Error',
  'passkeys.errorRegisteringMessage': 'Could not create a passkey',

  // update app
  'updateApp.title': 'Update app',
  'updateApp.description':
    'You are about to use an old version of the Island.is app. Please update the app to be able to continue.',
  'updateApp.button': 'Update',
  'updateApp.buttonSkip': 'Skip',

  // health - intro
  'health.intro.title': 'Your health data is now in the app',
  'health.intro.body':
    'In Health you can see information about medicines, appointments, vaccinations and more. Please note that health data can contain sensitive personal information.',
  'health.intro.privacyLink': 'More about privacy',
  'health.intro.viewHealth': 'View health',
  'health.intro.close': 'Close',

  // health - overview
  'health.overview.screenTitle': 'Health',
  'health.overview.title': 'My health',
  'health.overview.description':
    'Here you can find your health data, health center and health insurance.',
  'health.overview.healthCenter': 'Health center',
  'health.overview.noHealthCenterRegistered': 'No health center registered',
  'health.overview.physician': 'Physician',
  'health.overview.noPhysicianRegistered': 'No doctor registered',
  'health.overview.statusOfRights': 'Status of rights',
  'health.overview.insuredFrom': 'Insured from',
  'health.overview.status': 'Status',
  'health.overview.notInsured': 'You do not have health insurance',
  'health.overview.coPayments': 'Co-payment',
  'health.overview.maxMonthlyPayment': 'Max monthly payment',
  'health.overview.paymentLimit': 'Payment Limit',
  'health.overview.paymentCredit': 'Credit',
  'health.overview.paymentDebt': 'Debt',
  'health.overview.therapy': 'Therapy',
  'health.overview.vaccinations': 'Vaccinations',
  'health.overview.appointments': 'Appointments',
  'health.overview.questionnaires': 'Questionnaires',
  'health.overview.aidsAndNutrition': 'Aids and nutrition',
  'health.overview.medicinePurchase': 'Medicine purchase',
  'health.overview.medicineDelegation': 'Prescription Commissions',
  'health.overview.period': 'Period',
  'health.overview.levelStatus': 'Medicine step',
  'health.overview.levelStatusValue': 'Level {level}, you pay {percentage}%',
  'health.overview.medicinePurchaseNoActivePeriodWarning':
    'A new payment period begins with the next medicine purchase',
  'health.overview.basicInformation': 'Basic information',
  'health.overview.bloodType': 'Blood group',
  'health.overview.bloodTypeDescription': 'Your blood group is {bloodType}',
  'health.overview.noBloodTypeRegistered': 'No blood type registered',
  'health.overview.dentist': 'Dentist',
  'health.overview.noDentistRegistered': 'No dentist registered',
  'health.overview.prescriptions': 'Prescriptions',
  'health.overview.medicine': 'Medicine',
  'health.overview.seeAllCategories': 'See all categories',
  'health.overview.lastUpdated': 'Basic information last updated: {date}',
  'health.overview.update': 'Update',

  // health: categories
  'health.categories.screenTitle': 'Health Categories',
  'health.categories.healthCategories': 'Health Categories',
  'health.categories.moreOnMyPages': 'More on my pages',
  'health.categories.referrals': 'Referrals',
  'health.categories.paymentsAndRights': 'Payments and rights',
  'health.categories.waitingLists': 'Waiting lists',
  'health.categories.treatment': 'Treatment',
  'health.categories.treatmentWithName': 'Treatment - {name}',

  // health - questionnaires
  'health.questionnaires.screenTitle': 'Questionnaires',
  'health.questionnaires.title': 'Questionnaires',
  'health.questionnaires.description':
    'Here you can view questionnaires that have been sent to you.',
  'health.questionnaires.status.answered': 'Answered',
  'health.questionnaires.status.unanswered': 'Unanswered',
  'health.questionnaires.status.notAnswered': 'Unanswered',
  'health.questionnaires.status.draft': 'Draft',
  'health.questionnaires.status.expired': 'Expired',
  'health.questionnaires.organization.lsh': 'Landspitali',
  'health.questionnaires.organization.el': 'Directorate of Health',
  'health.questionnaires.organization.unknown': 'Unknown',
  'health.questionnaires.action.answer': 'Answer questionnaire',
  'health.questionnaires.action.continue-draft': 'Continue',
  'health.questionnaires.action.view-answer': 'View answers',
  'health.questionnaires.action.answer-again': 'Answer again',
  'health.questionnaires.action.show-expired': 'Show expired',
  'health.questionnaires.action.hide-expired': 'Hide expired',
  'health.questionnaires.detail.status': 'Status',
  'health.questionnaires.detail.institution': 'Institution',
  'health.questionnaires.detail.sentBy': 'Sent by',
  'health.questionnaires.detail.sentDate': 'Sent date',
  'health.questionnaires.detail.expirationDate': 'Valid until',
  'health.questionnaires.detail.notFound': 'Questionnaire not found',

  // health - vaccinations
  'health.vaccinations.screenTitle': 'Vaccinations',
  'health.vaccinations.title': 'Vaccinations',
  'health.vaccinations.description':
    'Here you can see a list of vaccines you have received, vaccination status and other information.',
  'health.vaccinations.generalVaccinations': 'General vaccinations',
  'health.vaccinations.otherVaccinations': 'Other vaccinations',
  'health.vaccinations.number': 'No.',
  'health.vaccinations.date': 'Date',
  'health.vaccinations.age': 'Age',
  'health.vaccinations.vaccine': 'Vaccine',
  'health.vaccinations.noVaccinations': 'No vaccinations recorded',
  'health.vaccinations.noVaccinationsDescription':
    'If you believe you have data that should appear here, please contact service provider.',
  'health.vaccinations.directorateOfHealth': 'The directorate of Health',

  // health - appointments
  'health.appointments.screenTitle': 'Appointments',
  'health.appointments.title': 'Appointments',
  'health.appointments.description':
    'Here you can see your appointments in the healthcare system.',
  'health.appointments.practitioners': 'Appointment with: {practitioner}',
  'health.appointments.appointmentWith': 'Appointment with',
  'health.appointments.instructions': 'Instructions',
  'health.appointments.openMap': 'Open map',
  'health.appointments.locationInstructions': 'More about location',
  'health.appointments.seeMore': 'See more',
  'health.appointments.openingHours': 'Opening hours',
  'health.appointments.phoneNumber': 'Phone number',
  'health.appointments.organization': 'Organization',
  'health.appointments.videoCall': 'Video call',
  'health.appointments.videoCallInfoWithLink':
    'The video call button becomes active 5 minutes before the booked time.',
  'health.appointments.videoCallInfoWithLinkActive':
    'Tap the button to start the video call.',
  'health.appointments.videoCallInfoNoLink':
    'This appointment includes a video call. You will receive a link to the video call shortly before the booked time. If no link is found, please contact the relevant institution.',
  'health.appointments.startVideoCall': 'Start video call',
  'health.appointments.noAppointmentsTitle': 'No appointments',
  'health.appointments.noAppointmentsText':
    'You do not have any upcoming appointments.',
  'health.appointments.errorMessage':
    'Failed to fetch appointments. Please try again later.',
  'health.appointments.notFoundMessage':
    'Appointment not found. It may have been cancelled.',
  'health.appointments.minutesFormat': '{minutes} minutes',
  'health.appointments.moreInfo': 'More information',
  'health.appointments.preparation': 'Preparation',
  'health.appointments.locationDepartment': 'Department',
  'health.appointments.locationWing': 'Wing',
  'health.appointments.locationFloor': 'Floor',
  'health.appointments.locationRoom': 'Room',
  'health.appointments.assigneeTypeRole': 'Role',
  'health.appointments.assigneeTypeRoom': 'Room',
  'health.appointments.assigneeTypeEquipment': 'Equipment',
  'health.appointments.assigneeTypeService': 'Service',
  'health.appointments.assigneeTypeTeam': 'Team',
  'health.appointments.assigneeTypeOther': 'Other',
  'health.appointments.cancelAppointment': 'Cancel appointment',
  'health.appointments.cancelDeadline':
    'Can be cancelled online until {date} at {time}',
  'health.appointments.cancelNotPossible':
    'This appointment cannot be cancelled online. Call the service provider to cancel or reschedule.',
  'health.appointments.cancelPromptTitle':
    'Are you sure you want to cancel the appointment?',
  'health.appointments.cancelPromptMessage':
    'You are about to cancel an appointment you have booked.',
  'health.appointments.cancelPromptConfirm': 'Confirm',
  'health.appointments.cancelPromptCancel': 'Cancel',
  'health.appointments.cancelSuccessTitle':
    'The appointment has been cancelled',
  'health.appointments.cancelErrorTitle': 'Could not cancel the appointment',
  'health.appointments.cancelErrorMessage':
    'The action could not be completed, please try again.',
  'health.appointments.cancelContactProvider':
    'The appointment could not be cancelled, please call the service provider.',
  'health.appointments.cancelUnconfirmed':
    'The cancellation could not be confirmed, please try again.',

  // health - messages
  'health.messages.screenTitle': 'Health messages',
  'health.messages.errorMessage':
    'Failed to fetch messages. Please try again later.',
  'health.messages.notFoundMessage':
    'Message not found. It may have been removed.',
  'health.messages.noMessagesTitle': 'No messages',
  'health.messages.noMessagesText':
    'When you receive messages, they will appear here.',
  'health.messages.searchPlaceholder': 'Search',
  'health.messages.filter.screenTitle': 'Filter messages',
  'health.messages.replyButton': 'Reply to message',
  'health.messages.archiveSuccess': 'Message archived',
  'health.messages.unarchiveSuccess': 'Message removed from archive',
  'health.messages.archiveError': 'Could not archive the message',
  'health.messages.unarchiveError': 'Could not remove the message from archive',
  'health.messages.starSuccess': 'Message starred',
  'health.messages.unstarSuccess': 'Star removed',
  'health.messages.starError': 'Could not star the message',
  'health.messages.unstarError': 'Could not remove the star',
  'health.messages.videoCall': 'Video call',
  'health.messages.videoCallCanceled': 'Canceled',
  'health.messages.videoCallExpired': 'Expired',
  'health.messages.startVideoCall': 'Start video call',
  'health.messages.replyBlocked.default':
    "You can't reply to this conversation.",
  'health.messages.replyBlocked.repliesDisabled':
    "You can't reply to this conversation because the sender has closed further replies in it.",
  'health.messages.replyBlocked.outsideWindow':
    "You can't reply to messages outside opening hours.",
  'health.messages.replyBlocked.windowExpired':
    "You can't reply to this conversation because the reply window has passed.",
  'health.messages.replyBlocked.windowExpiredDay':
    "You can't reply to messages older than {days} day.",
  'health.messages.replyBlocked.windowExpiredDays':
    "You can't reply to messages older than {days} days.",
  'health.messages.replyBlocked.awaitingStaff':
    "You can't reply to this conversation until staff have responded to you.",
  'health.messages.replyBlocked.awaitingAcknowledgement':
    "You can't reply until your previous message has reached the recipient.",
  'health.messages.compose.introTitle': 'Contact us',
  'health.messages.compose.introBody1':
    'Here you can send a message. Messages are usually answered within three business days, during working hours.',
  'health.messages.compose.introBody2':
    'If your matter is urgent and needs an answer the same day, call <b>1700</b> or contact your treatment team.',
  'health.messages.compose.introBody3': 'In an emergency, call <b>112.</b>',
  'health.messages.compose.continue': 'Continue',
  'health.messages.compose.newTitle': 'New message',
  'health.messages.compose.selectRecipient': 'Select recipient',
  'health.messages.compose.selectService': 'Select service',
  'health.messages.compose.selectServicePlaceholder':
    'Select a service from the dropdown',
  'health.messages.compose.to': 'To: {name}',
  'health.messages.compose.subjectLabel': 'Subject',
  'health.messages.compose.subjectPlaceholder':
    'Enter the subject of the message',
  'health.messages.compose.messageLabel': 'Message',
  'health.messages.compose.messagePlaceholder': 'Write your message here',
  'health.messages.compose.termsAccept':
    'I agree that the message will be saved to my medical record and that the appropriate healthcare professional with access to it will answer the inquiry.',
  'health.messages.compose.closedTitle': 'Closed for new messages right now',
  'health.messages.compose.closedNowText':
    'New messages cannot be sent at the moment.',
  'health.messages.compose.closedNextOpensText':
    'Messages can next be sent {when, select, today {today} tomorrow {tomorrow} other {on {date}}}{hasTime, select, false {} other { from {time}}}.',
  'health.messages.compose.openingHoursTitle': 'Messaging hours:',
  'health.messages.compose.openingHoursWeekdays': 'Weekdays',
  'health.messages.compose.openingHoursWeekends': 'Weekends',
  'health.messages.compose.openingHoursHolidays': 'Public holidays',
  'health.messages.compose.openingHoursClosed': 'Closed',
  'health.messages.compose.openingHoursAllDay': 'All day',
  'health.messages.compose.notAllowedTitle': 'Cannot send messages',
  'health.messages.compose.notAllowedText':
    'This service provider does not offer messaging on Ísland.is.',
  'health.messages.compose.soleBlockedTitle':
    'Your health clinic is not open for messages',
  'health.messages.compose.soleBlockedText':
    '{name} does not offer a messaging service through Ísland.is',
  'health.messages.compose.closingSoonTitle': 'Note: messaging is closing soon',
  'health.messages.compose.closingSoonText':
    'Send your message before it closes at {closeTime}.',
  'health.messages.compose.send': 'Send message',
  'health.messages.compose.sendError':
    'Failed to send message. Please try again later.',
  'health.messages.compose.noRecipient': 'Cannot send messages',
  'health.messages.compose.noRecipientText':
    'None of the health clinics registered to you offer a messaging service through Ísland.is.',
  'health.messages.compose.certificateTitle':
    'Certificates cannot be requested in the app',
  'health.messages.compose.certificateText':
    'It is currently not possible to request certificates through the Ísland.is app. Please request certificates through Ísland.is My Pages.',
  'health.messages.compose.certificateLink': 'Request a certificate',
  'health.messages.compose.externalLink': 'Open web chat',
  'health.messages.certificatePayment.title': 'Certificate ready for payment',
  'health.messages.certificatePayment.text':
    'This certificate costs {amount} and is unpaid. Pay for it on Ísland.is My Pages.',
  'health.messages.certificatePayment.textNoAmount':
    'This certificate is unpaid. Pay for it on Ísland.is My Pages.',
  'health.messages.certificatePayment.link': 'Pay on My Pages',
  'health.messages.attachmentError':
    'Failed to download the document. Please try again later.',
  'health.messages.sentTitle': 'Message received',
  'health.messages.sentText':
    'We reply during office hours, usually within three working days. If your inquiry is urgent and needs an answer today, call 1700. In case of an emergency, call 112 immediately.',

  // health - organ donation
  'health.organDonation': 'Organ Donation',
  'health.organDonation.change': 'Change selection',
  'health.organDonation.isDonor': 'I am an organ donor',
  'health.organDonation.isDonorWithLimitations':
    'I allow organ donation, with restrictions.',
  'health.organDonation.isNotDonor': 'I forbid organ donation',
  'health.organDonation.isDonorDescription':
    'My organs can all be used for transplantation.',
  'health.organDonation.isNotDonorDescription':
    'No organs can be used for transplantation.',
  'health.organDonation.isDonorWithLimitationsDescription':
    'All organs can be used for transplantation except: {limitations}.',

  // health - medicine delegation
  'health.medicineDelegation.screenTitle': 'Prescription Commissions',
  'health.medicineDelegation.title': 'Prescription Commissions',
  'health.medicineDelegation.description':
    'Only you can collect your medicines at the pharmacy unless you grant someone a special authorization. Here you can register people who are allowed to collect medicines at the pharmacy on your behalf.',
  'health.medicineDelegation.readMore': 'Read about prescription commissions',
  'health.medicineDelegation.addButton': 'Add authorization',
  'health.medicineDelegation.emptyTitle': 'No authorizations',
  'health.medicineDelegation.emptyDescription':
    'There are no registered authorizations.',
  'health.medicineDelegation.listCaption':
    'Pick up medicine and view prescription.',
  'health.medicineDelegation.captionPickup':
    'Pick up medicine at the pharmacy.',
  'health.medicineDelegation.captionPickupAndLookup':
    'Pick up medicine at the pharmacy and view prescriptions.',
  'health.medicineDelegation.listValidTo': 'Valid until {date}',
  'health.medicineDelegation.listValidFrom': 'Valid from {date}',
  'health.medicineDelegation.showExpiredPermits': 'Show inactive',
  'health.medicineDelegation.hideExpiredPermits': 'Hide inactive',
  'health.medicineDelegation.noActiveTitle': 'No active authorizations',
  'health.medicineDelegation.noActiveDescription':
    'You have no active authorizations. You can tap "Show inactive" above to view inactive authorizations.',
  'health.medicineDelegation.labelInactive': 'Inactive',
  'health.medicineDelegation.detail.delete': 'Delete authorization',
  'health.medicineDelegation.detail.issuerLabel': 'Issuer',
  'health.medicineDelegation.detail.issuerValue': 'Icelandic Health Insurance',
  'health.medicineDelegation.detail.issuedDate': 'Issue date',
  'health.medicineDelegation.detail.status': 'Status',
  'health.medicineDelegation.detail.statusActive': 'Active',
  'health.medicineDelegation.detail.statusInactive': 'Inactive',
  'health.medicineDelegation.detail.statusAwaitingApproval':
    'Awaiting activation',
  'health.medicineDelegation.detail.validity': 'Validity period',
  'health.medicineDelegation.detail.validFor': 'Valid for',
  'health.medicineDelegation.detail.validForValue':
    'Pick up medicine and view prescription.',
  'health.medicineDelegation.detail.validForPickup':
    'Pick up medicine at the pharmacy.',
  'health.medicineDelegation.detail.validForPickupAndLookup':
    'Pick up medicine at the pharmacy and view prescriptions.',
  'health.medicineDelegation.detail.revoke': 'Revoke delegation',
  'health.medicineDelegation.detail.revokeError':
    'Failed to revoke prescription commission. Please try again later.',
  'health.medicineDelegation.detail.revokePromptTitle':
    'Do you want to revoke this authorization?',
  'health.medicineDelegation.detail.revokePromptCancel': 'Cancel',
  'health.medicineDelegation.detail.revokePromptConfirm': 'Revoke',
  'health.medicineDelegation.form.title': 'Add prescription commission',
  'health.medicineDelegation.form.subtitle':
    'Choose a person who may collect your medicine at the pharmacy.',
  'health.medicineDelegation.form.nationalIdLabel': 'National ID',
  'health.medicineDelegation.form.nameLabel': 'Name',
  'health.medicineDelegation.form.validityLabel':
    'How long should the authorization be valid?',
  'health.medicineDelegation.form.dateFromLabel': 'Date from',
  'health.medicineDelegation.form.dateToLabel': 'Date to',
  'health.medicineDelegation.form.dateFromPlaceholder': 'Choose a date from',
  'health.medicineDelegation.form.dateToPlaceholder': 'Choose a date to',
  'health.medicineDelegation.form.submit': 'Add authorization',
  'health.medicineDelegation.form.delegateMedicineDelegationError':
    'Failed to create prescription commission. Please try again later.',
  'health.medicineDelegation.form.nameNotFound':
    'Could not find a name for this national ID.',
  'health.medicineDelegation.form.nameError':
    'An error occurred while fetching the name.',
  'health.medicineDelegation.form.invalidNationalId': 'Invalid national ID.',
  'health.medicineDelegation.form.stepUpContext':
    'Prescription commission: {name}',
  'health.medicineDelegation.form.lookupLabel':
    'The above person may also look up my prescriptions at the pharmacy.',
  'health.medicineDelegation.form.xYears': '{years} years',
  'health.medicineDelegation.form.xMonths': '{months} months',

  // health - prescriptions & drug certificates
  'health.prescriptionsAndCertificates.screenTitle': 'Medicine',
  'health.prescriptionsAndCertificates.validTo': 'Valid to: {date}',
  'health.prescriptionsAndCertificates.expired': 'Expired',
  'health.prescriptionsAndCertificates.rejected': 'Rejected',
  'health.prescriptionsAndCertificates.inProcess': 'In process',
  'health.prescriptionsAndCertificates.valid': 'Valid',
  'health.prescriptionsAndCertificates.furtherInformation':
    'Further information',
  'health.prescriptionsAndCertificates.status': 'Status',
  'health.prescriptionsAndCertificates.description':
    'A doctor applies for a medication certificate for an individual, which is issued by the National Health Insurance upon fulfillment of certain conditions according to established guidelines.',

  'health.drugCertificates.title': 'Medication certificate',
  'health.drugCertificates.drugName': 'Drug name',
  'health.drugCertificates.atcCode': 'ATC code',
  'health.drugCertificates.ingredients': 'Ingredient',
  'health.drugCertificates.validFrom': 'Valid from',
  'health.drugCertificates.validUntil': 'Valid to',
  'health.drugCertificates.nameOfDoctor': 'Name of doctor',
  'health.drugCertificates.methylDoctors':
    'Extra doctors registered on license',

  'health.prescriptions.title': 'Prescriptions',
  'health.prescriptions.description':
    'Here you will find an overview of your prescriptions. You can apply for a prescription renewal when applicable. Please note that notifications for prescription renewals have changed. You can choose how you receive notifications under <link>Settings</link>.',
  'health.prescriptions.drug': 'Medication',
  'health.prescriptions.strength': 'Strength',
  'health.prescriptions.indication': 'Used for',
  'health.prescriptions.type': 'Type',
  'health.prescriptions.form': 'Form',
  'health.prescriptions.quantity': 'Prescribed amount',
  'health.prescriptions.dosageInstructions': 'Usage',
  'health.prescriptions.attachment': 'Attachment {arg}',
  'health.prescriptions.openAttachment': 'Open attachment {arg}',
  'health.prescriptions.attachmentError':
    'An error occurred while fetching the document',
  'health.prescriptions.renewal': 'Renewal',
  'health.prescriptions.renew': 'Renew',
  'health.prescriptions.renewalPossible': 'Can be renewed',
  'health.prescriptions.renewalValid': 'Valid prescription',
  'health.prescriptions.renewalNotAvailable': 'Renewal not available',
  'health.prescriptions.renewalStatusApproved': 'Renewal approved',
  'health.prescriptions.renewalStatusPending': 'Renewal in progress',
  'health.prescriptions.renewalStatusRejected': 'Renewal rejected',
  'health.prescriptions.renewalStatusDismissed': 'Renewal dismissed',
  'health.prescriptions.renewalStatusUnknown': 'Renewal status unknown',
  'health.prescriptions.renewalBlockedIsRegiment':
    'Medical treatment courses cannot be renewed here',
  'health.prescriptions.renewalBlockedNoMedCard': 'No drug card registered',
  'health.prescriptions.renewalBlockedNoHealthClinic':
    'No registered health clinic',
  'health.prescriptions.renewalBlockedNotFullyDispensed':
    'Renewal is not available because the previous prescription has not been fully dispensed',
  'health.prescriptions.renewalBlockedPendingRequest':
    'Renewal request pending',
  'health.prescriptions.renewalBlockedRejectedRequest':
    'Prescription renewal request denied',
  'health.prescriptions.renewalBlockedDismissedRequest':
    'Renewal request dismissed',
  'health.prescriptions.renewalBlockedAlreadyRequested':
    'Renewal request is already in process',
  'health.prescriptions.renewalBlockedMoreRecentExists':
    'Renewal is not available because a more recent active prescription was found',
  'health.prescriptions.renewalBlockedSpecialistOnly':
    'Renewal is not available because this is a specialist only prescription',
  'health.prescriptions.renewalBlockedNoRenewalTargets':
    'Renewal not available',
  'health.prescriptions.renewalBlockedInvalidRenewalTarget':
    'Renewal not available',
  'health.prescriptions.renewalBlockedRecipientExcludesAtc':
    'No institution allows renewal of this medicine',
  'health.prescriptions.renewalBlockedOther': 'Unknown reason',
  'health.prescriptions.renewalModal.title': 'Prescription renewal request',
  'health.prescriptions.renewalModal.description':
    'Prescription renewals will be processed as soon as possible. It is not guaranteed that they will be completed the same day. In case of an emergency, contact 112. You can choose how you receive notifications under <link>Settings</link>.',
  'health.prescriptions.renewalModal.selectRecipient': 'Send to',
  'health.prescriptions.renewalModal.medicineName': 'Medication name',
  'health.prescriptions.renewalModal.usedFor': 'Used for',
  'health.prescriptions.renewalModal.cancel': 'Cancel',
  'health.prescriptions.renewalModal.noTargets':
    'Could not find an institution to send the renewal request to. Please contact your health clinic.',
  'health.prescriptions.renewalModal.noHealthClinic':
    'Renewal is not available because no health clinic is registered',
  'health.prescriptions.renewalModal.recipientExcludesAtc':
    'No institution allows renewal of this medicine',
  'health.prescriptions.renewalModal.success':
    'The renewal request has been sent. Please contact your health clinic if further information is needed.',
  'health.prescriptions.renewalModal.error':
    'Could not send the renewal request. Please try again later.',
  'health.prescriptions.renewalModal.dismissedTitle': 'Attention',
  'health.prescriptions.issueDate': 'Issue date',
  'health.prescriptions.expiresAt': 'Expires at',
  'health.prescriptions.doctor': 'Doctors',
  'health.prescriptions.issueInformation': 'Issue information',
  'health.prescriptions.dispensations': 'Dispensation history',
  'health.prescriptions.dispensationNumber': 'Dispensation',
  'health.prescriptions.lastDispensationDate': 'Last dispensed: {date}',
  'health.prescriptions.dispensationCount': '{count} dispensations',
  'health.prescriptions.fetchMoreDispensations': 'See more',
  'health.prescriptions.completedDispensation': '{number}. dispensation',
  'health.prescriptions.dispensationDetail.title':
    'Information for {count}. dispensation',
  'health.prescriptions.history.table.date': 'Date',
  'health.prescriptions.history.table.dispensery': 'Dispensing point',
  'health.prescriptions.history.table.drug': 'Medicine',
  'health.prescriptions.history.table.quantity': 'Quantity',
  'health.prescriptions.history.table.moreInfo': 'More',
  'health.medicineHistory.title': 'Prescription history',
  'health.prescriptions.noDispensations': 'No dispensations recorded',
  'health.prescriptions.noDispensationsDescription':
    'If you believe you have data that should appear here, please contact service provider.',
}
