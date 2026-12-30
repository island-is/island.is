import { FormSystemField } from '@island.is/api/schema'
import { FormStepper, m, SectionTypes } from '@island.is/form-system/ui'
import {
  AlertMessage,
  Box,
  Button,
  GridColumn,
  GridContainer,
  GridRow,
  Header,
  Hidden,
  Icon,
  ModalBase,
  RadioButton,
  Stack,
  Text,
} from '@island.is/island-ui/core'
import { useQuery } from '@apollo/client/react'
import { LocaleContext, MessagesDict, useLocale } from '@island.is/localization'
import { sharedMessages } from '@island.is/shared/translations'
import { Locale } from '@island.is/shared/types'
import gql from 'graphql-tag'
import { IntlProvider } from 'react-intl'
import {
  Dispatch,
  SetStateAction,
  useContext,
  useEffect,
  useReducer,
  useState,
} from 'react'
import { ControlContext } from '../../../../context/ControlContext'
import { FormProvider, useForm } from 'react-hook-form'
import { NavbarSelectStatus } from '../../../../lib/utils/interfaces'
import {
  applicantTypeGroups,
  getEnabledApplicantLoginOptions,
} from '../../../../lib/utils/applicantTypeGroups'
import { Preview } from '../Preview/Preview'
import { MultiSet } from './components/MultiSet'
import { PreviewCompleted } from './components/PreviewCompleted'
import { PreviewViewport } from './components/PreviewViewport'
import { PreviewPremises, PreviewSummary } from './components/PreviewSections'
import {
  createPreviewState,
  getPreviewSections,
  getPreviewSteps,
  getRestrictedPreviewStart,
  PREVIEW_APPLICANT_SCREEN_ID,
  updatePreviewFields,
  updateRestrictedPreview,
} from './previewState'
import * as styles from './PreviewStepOrGroup.css'

interface Props {
  setOpenPreview: Dispatch<SetStateAction<boolean>>
  enforceRestrictions?: boolean
}

const focusPreviewHeading = (element: HTMLDivElement | null) => {
  element?.focus({ preventScroll: true })
}

const GET_PREVIEW_TRANSLATIONS = gql`
  query GetTranslations($input: GetTranslationsInput!) {
    getTranslations(input: $input)
  }
`

const numberFormatLocaleData = {
  is: () => import('@formatjs/intl-numberformat/locale-data/is'),
  en: () => import('@formatjs/intl-numberformat/locale-data/en'),
}

export const PreviewStepOrGroup = (props: Props) => {
  const portalLocale = useContext(LocaleContext)
  const [lang, setLang] = useState<Locale>('is')
  const { data, loading } = useQuery<{ getTranslations: MessagesDict }>(
    GET_PREVIEW_TRANSLATIONS,
    {
      variables: {
        input: { namespaces: portalLocale.loadedNamespaces, lang },
      },
      skip: portalLocale.loadedNamespaces.length === 0,
    },
  )
  const messages =
    data?.getTranslations ??
    (lang === portalLocale.lang ? portalLocale.messages : {})

  const changeLanguage = async (locale: Locale) => {
    try {
      if (Intl.NumberFormat.supportedLocalesOf(locale).length === 0) {
        await numberFormatLocaleData[locale]()
      }
      setLang(locale)
    } catch (error) {
      console.error(
        `Could not load preview number formats for ${locale}`,
        error,
      )
    }
  }

  return (
    <LocaleContext.Provider
      value={{
        ...portalLocale,
        lang,
        messages,
        loadingMessages: loading,
        changeLanguage,
      }}
    >
      <IntlProvider locale={lang} defaultLocale="is" messages={messages}>
        <PreviewStepOrGroupContent {...props} />
      </IntlProvider>
    </LocaleContext.Provider>
  )
}

const PreviewStepOrGroupContent = ({
  setOpenPreview,
  enforceRestrictions = false,
}: Props) => {
  const { control, inSettings, setSelectStatus } = useContext(ControlContext)
  const { lang, formatMessage, changeLanguage } = useLocale()
  const { activeItem, form } = control
  const [mobileView, setMobileView] = useState(false)
  const methods = useForm({ shouldUnregister: enforceRestrictions })
  const [externalDataAgreement, setExternalDataAgreement] = useState(false)
  const [validationErrors, setValidationErrors] = useState<
    Record<string, boolean>
  >({})
  const loginOptions = getEnabledApplicantLoginOptions(form.fields).map(
    ({ id, label }) => ({
      id,
      types: applicantTypeGroups[id],
      label: m[label],
    }),
  )
  const [selectedLogin, setSelectedLogin] = useState(loginOptions[0]?.id)
  const selectedApplicantTypes = loginOptions.find(
    (option) => option.id === selectedLogin,
  )?.types
  const [previewData, previewDispatch] = useReducer(
    (
      state: ReturnType<typeof createPreviewState>,
      action: Parameters<typeof updatePreviewFields>[1] & {
        applicantTypes?: readonly string[]
      },
    ) =>
      enforceRestrictions
        ? updateRestrictedPreview(
            state,
            action,
            action.applicantTypes ?? selectedApplicantTypes,
          )
        : { ...state, fields: updatePreviewFields(state.fields, action) },
    form,
    (initialForm) =>
      enforceRestrictions
        ? updateRestrictedPreview(
            createPreviewState(initialForm),
            { type: 'INITIALIZE' },
            selectedApplicantTypes,
          )
        : createPreviewState(initialForm),
  )

  useEffect(() => {
    if (inSettings) return

    setSelectStatus(NavbarSelectStatus.ON_WITHOUT_SELECT)
    return () => setSelectStatus(NavbarSelectStatus.OFF)
  }, [inSettings, setSelectStatus])

  const summarySections = getPreviewSections(
    previewData,
    enforceRestrictions,
    selectedApplicantTypes,
  ).map((section) =>
    enforceRestrictions &&
    selectedApplicantTypes &&
    section.sectionType === SectionTypes.PARTIES
      ? {
          ...section,
          screens: section.screens?.filter(
            (screen) => (screen?.fields?.length ?? 0) > 0,
          ),
        }
      : section,
  )
  const sections = summarySections.map((section) =>
    enforceRestrictions &&
    loginOptions.length > 0 &&
    section.sectionType === SectionTypes.PARTIES
      ? {
          ...section,
          screens: [
            {
              id: PREVIEW_APPLICANT_SCREEN_ID,
              sectionId: section.id,
              name: section.name,
              fields: [],
            },
          ],
        }
      : section,
  )

  const previewSteps = getPreviewSteps(sections)
  const [stepId, setStepId] = useState(() => {
    const selectedScreenId =
      activeItem.type === 'Field'
        ? (activeItem.data as FormSystemField | undefined)?.screenId
        : activeItem.data?.id
    const selectedIndex = previewSteps.findIndex((step) =>
      activeItem.type === 'Section'
        ? step.section.id === activeItem.data?.id
        : step.screen?.id === selectedScreenId,
    )
    const index = enforceRestrictions
      ? getRestrictedPreviewStart(previewSteps)
      : Math.max(0, selectedIndex)
    const step = previewSteps[index]
    return step?.screen?.id ?? step?.section.id
  })
  const selectedIndex = previewSteps.findIndex(
    (step) => (step.screen?.id ?? step.section.id) === stepId,
  )
  const screenIndex =
    selectedIndex >= 0 ? selectedIndex : getRestrictedPreviewStart(previewSteps)
  const setScreenIndex = (index: number) => {
    const step = previewSteps[index]
    setStepId(step?.screen?.id ?? step?.section.id)
  }
  const currentStep = previewSteps[screenIndex]
  const currentScreen = currentStep?.screen
  const previewState = {
    currentScreen: { index: screenIndex, data: currentScreen },
  }
  const currentSection = currentStep?.section
  const sectionIndex = currentStep?.sectionIndex ?? 0
  const sectionType = currentSection?.sectionType
  const organizationName =
    form.organizationDisplayName?.[lang] ||
    (lang === 'en' ? form.organizationTitleEn : form.organizationTitle) ||
    ''

  return (
    <ModalBase
      baseId="formContentPreview"
      modalLabel={formatMessage(m.preview)}
      initialVisibility
      className={styles.previewModal}
      onVisibilityChange={setOpenPreview}
    >
      {({ closeModal }) => (
        <FormProvider {...methods}>
          <PreviewViewport
            mobile={mobileView}
            title={formatMessage(m.preview)}
            lang={lang}
          >
            <div
              ref={focusPreviewHeading}
              tabIndex={-1}
              className={styles.previewHeading}
            >
              <GridContainer>
                <Header
                  info={{
                    title: organizationName,
                    description: form.name?.[lang] ?? '',
                  }}
                  headerItems={
                    <Box
                      display="flex"
                      alignItems="center"
                      columnGap={[1, 1, 2]}
                    >
                      <Button
                        variant="utility"
                        onClick={() => setMobileView((previous) => !previous)}
                        aria-label={formatMessage(m.mobilePreview)}
                        aria-pressed={mobileView}
                      >
                        <Box
                          component="span"
                          display="flex"
                          alignItems="center"
                          columnGap={[0, 0, 1]}
                        >
                          <Hidden below="md" inline>
                            {formatMessage(m.mobilePreview)}
                          </Hidden>
                          <Icon icon="expand" size="small" />
                        </Box>
                      </Button>
                      <Button
                        variant="utility"
                        onClick={() =>
                          changeLanguage(lang === 'en' ? 'is' : 'en')
                        }
                        aria-label={formatMessage(
                          lang === 'en'
                            ? sharedMessages.switchToIcelandic
                            : sharedMessages.switchToEnglish,
                        )}
                        data-testid="preview-language-switcher-button"
                      >
                        {lang === 'en' ? 'IS' : 'EN'}
                      </Button>
                      <Button
                        variant="utility"
                        aria-label="Loka forskoðun"
                        onClick={closeModal}
                      >
                        <Box
                          component="span"
                          display="flex"
                          alignItems="center"
                          columnGap={[0, 0, 1]}
                        >
                          <Hidden below="md" inline>
                            Loka forskoðun
                          </Hidden>
                          <Icon icon="close" size="small" />
                        </Box>
                      </Button>
                    </Box>
                  }
                />
                <Box marginBottom={[3, 4]}>
                  <AlertMessage
                    type="warning"
                    title={formatMessage(m.previewApplicationBanner)}
                  />
                </Box>
              </GridContainer>
            </div>
            <Box className={styles.application}>
              <Box
                paddingTop={[0, 4]}
                paddingLeft={[0, 4]}
                paddingBottom={[0, 5]}
                width="full"
              >
                <GridContainer>
                  <GridRow>
                    <GridColumn
                      span={['12/12', '12/12', '9/12', '9/12']}
                      className={styles.shellContainer}
                    >
                      <Box
                        paddingTop={[3, 6, 10]}
                        height="full"
                        borderRadius="large"
                        background="white"
                      >
                        <Box
                          display="flex"
                          flexDirection="column"
                          justifyContent="spaceBetween"
                          height="full"
                        >
                          <GridColumn
                            span={['12/12', '12/12', '10/12', '7/9']}
                            offset={['0', '0', '1/12', '1/9']}
                          >
                            {sectionType !== SectionTypes.PREMISES &&
                              sectionType !== SectionTypes.PARTIES &&
                              sectionType !== SectionTypes.COMPLETED && (
                                <Text variant="h2" as="h2" marginBottom={1}>
                                  {currentScreen?.name?.[lang] ??
                                    currentSection?.name?.[lang]}
                                </Text>
                              )}
                            {sectionType === SectionTypes.PREMISES && (
                              <PreviewPremises
                                form={form}
                                externalDataAgreement={externalDataAgreement}
                                onExternalDataAgreementChange={
                                  setExternalDataAgreement
                                }
                              />
                            )}
                            {sectionType === SectionTypes.COMPLETED && (
                              <PreviewCompleted form={form} />
                            )}
                            {sectionType === SectionTypes.SUMMARY && (
                              <PreviewSummary
                                form={form}
                                externalDataAgreement={externalDataAgreement}
                                sections={summarySections}
                                dependencies={
                                  enforceRestrictions
                                    ? previewData.dependencies
                                    : undefined
                                }
                                hasValidationError={(field, valueIndex) =>
                                  validationErrors[
                                    `${field.id}.${valueIndex}`
                                  ] ?? false
                                }
                                onNavigate={(sectionId, screenId) => {
                                  const isApplicantSection =
                                    enforceRestrictions &&
                                    sections.some(
                                      (section) =>
                                        section.id === sectionId &&
                                        section.sectionType ===
                                          SectionTypes.PARTIES,
                                    )
                                  const index = previewSteps.findIndex((step) =>
                                    screenId && !isApplicantSection
                                      ? step.screen?.id === screenId
                                      : step.section.id === sectionId,
                                  )
                                  if (index >= 0) setScreenIndex(index)
                                }}
                              />
                            )}
                            {currentScreen?.id ===
                              PREVIEW_APPLICANT_SCREEN_ID && (
                              <Stack space={2}>
                                <Text variant="h2" as="h2">
                                  {currentSection?.name?.[lang] ??
                                    formatMessage(m.relevantParties)}
                                </Text>
                                {loginOptions.map((option) => (
                                  <RadioButton
                                    key={option.id}
                                    id={`preview-applicant-login-${option.id}`}
                                    name="previewApplicantLogin"
                                    value={option.id}
                                    label={formatMessage(option.label)}
                                    checked={selectedLogin === option.id}
                                    onChange={() => {
                                      setSelectedLogin(option.id)
                                      previewDispatch({
                                        type: 'INITIALIZE',
                                        applicantTypes: option.types,
                                      })
                                    }}
                                    large
                                    backgroundColor="blue"
                                  />
                                ))}
                              </Stack>
                            )}
                            {currentScreen &&
                              currentScreen.id !==
                                PREVIEW_APPLICANT_SCREEN_ID &&
                              sectionType !== SectionTypes.PREMISES &&
                              sectionType !== SectionTypes.SUMMARY &&
                              sectionType !== SectionTypes.COMPLETED &&
                              (currentScreen.isMulti &&
                              (currentScreen.multiMax ?? 1) > 1 ? (
                                <MultiSet
                                  key={currentScreen.id}
                                  screen={currentScreen}
                                  dependencies={
                                    enforceRestrictions
                                      ? previewData.dependencies
                                      : undefined
                                  }
                                  dispatch={previewDispatch}
                                  state={previewState}
                                />
                              ) : (
                                currentScreen.fields
                                  ?.filter(
                                    (field): field is FormSystemField =>
                                      !!field && !field.isHidden,
                                  )
                                  .map((field) => (
                                    <Preview
                                      key={field.id}
                                      data={field}
                                      dispatch={previewDispatch}
                                      state={previewState}
                                      screenOrSection
                                    />
                                  ))
                              ))}
                          </GridColumn>
                          <Box marginTop={7} className={styles.footer}>
                            <GridColumn
                              span={['12/12', '12/12', '10/12', '7/9']}
                              offset={['0', '0', '1/12', '1/9']}
                            >
                              <Box
                                display="flex"
                                flexDirection="rowReverse"
                                alignItems="center"
                                justifyContent="spaceBetween"
                                paddingTop={[1, 4]}
                              >
                                <Box
                                  display="inlineFlex"
                                  padding={2}
                                  paddingRight="none"
                                >
                                  {screenIndex < previewSteps.length - 1 ? (
                                    <Button
                                      icon="arrowForward"
                                      onClick={async () => {
                                        const visibleFields =
                                          currentScreen?.fields?.filter(
                                            (field): field is FormSystemField =>
                                              !!field && !field.isHidden,
                                          ) ?? []
                                        const fieldNames = visibleFields.map(
                                          (field) => field.id,
                                        )
                                        await methods.trigger(fieldNames)
                                        const errors: Record<string, boolean> =
                                          {}
                                        const repeatedValueCount = Math.max(
                                          1,
                                          ...visibleFields
                                            .filter(
                                              (field) =>
                                                field.isPartOfMultiset !==
                                                false,
                                            )
                                            .map(
                                              (field) =>
                                                field.values?.length ?? 0,
                                            ),
                                        )
                                        for (const field of visibleFields) {
                                          const valueCount =
                                            currentScreen?.isMulti &&
                                            field.isPartOfMultiset !== false
                                              ? repeatedValueCount
                                              : 1
                                          for (
                                            let valueIndex = 0;
                                            valueIndex < valueCount;
                                            valueIndex++
                                          ) {
                                            const name = `${field.id}.${valueIndex}`
                                            errors[name] =
                                              methods.getFieldState(
                                                name,
                                              ).invalid
                                          }
                                        }
                                        setValidationErrors((previous) => ({
                                          ...previous,
                                          ...errors,
                                        }))
                                        setScreenIndex(screenIndex + 1)
                                      }}
                                    >
                                      {formatMessage(m.continue)}
                                    </Button>
                                  ) : (
                                    <Button onClick={closeModal}>
                                      Loka forskoðun
                                    </Button>
                                  )}
                                </Box>
                                <Box
                                  display="inlineFlex"
                                  padding={2}
                                  paddingLeft="none"
                                >
                                  <Button
                                    variant="ghost"
                                    preTextIcon="arrowBack"
                                    disabled={screenIndex === 0}
                                    onClick={() =>
                                      setScreenIndex(screenIndex - 1)
                                    }
                                  >
                                    {formatMessage(m.back)}
                                  </Button>
                                </Box>
                              </Box>
                            </GridColumn>
                          </Box>
                        </Box>
                      </Box>
                    </GridColumn>
                    <GridColumn
                      span={['12/12', '12/12', '3/12', '3/12']}
                      className={styles.sidebarContainer}
                    >
                      <Box
                        display="flex"
                        flexDirection="column"
                        justifyContent="spaceBetween"
                        height="full"
                        paddingTop={[0, 0, 8]}
                        paddingLeft={[0, 0, 0, 4]}
                        className={styles.sidebarInner}
                      >
                        <FormStepper
                          sections={sections}
                          currentSection={{
                            data: currentSection,
                            index: sectionIndex,
                          }}
                          currentScreen={
                            currentScreen ? { data: currentScreen } : undefined
                          }
                          hasSummaryScreen={sections.some(
                            (section) =>
                              section.sectionType === SectionTypes.SUMMARY,
                          )}
                          hasPayment={false}
                          submitted={false}
                        />
                      </Box>
                    </GridColumn>
                  </GridRow>
                </GridContainer>
              </Box>
            </Box>
          </PreviewViewport>
        </FormProvider>
      )}
    </ModalBase>
  )
}
