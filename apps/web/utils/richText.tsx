import { PropsWithChildren } from 'react'
import { IntlConfig, IntlProvider } from 'react-intl'

import {
  FaqList,
  type FaqListProps,
  Image,
  type ImageProps,
  renderConnectedComponent,
  richText,
  SectionWithImage,
  type SliceType,
  type TeamListProps,
} from '@island.is/island-ui/contentful'
import {
  defaultRenderComponentObject,
  defaultRenderMarkObject,
  defaultRenderNodeObject,
} from '@island.is/island-ui/contentful'
import { GridContainer } from '@island.is/island-ui/core'
import { Locale } from '@island.is/shared/types'
import {
  AccordionSlice,
  AircraftSearch,
  AlcoholLicencesList,
  BrokersList,
  Calculator,
  CatchQuotaCalculator,
  Chart,
  ChartNumberBox,
  ChartNumberBoxGroup,
  ChartsCard,
  ChartsCardsProps,
  DigitalIcelandMailingListThumbnailCard,
  DrivingInstructorList,
  EmailSignup,
  FeaturedArticlesSlice,
  Form,
  GenericListWrapper,
  IntroLinkImageSlice,
  KilometerFee,
  MasterList,
  MultipleStatistics,
  NewKilometerFee,
  OneColumnTextSlice,
  OverviewLinksSlice,
  ParentalLeaveCalculator,
  PlateAvailableSearch,
  PowerBiSlice,
  PublicShipSearch,
  PublicVehicleSearch,
  SectionWithVideo,
  SelectedShip,
  ShipSearch,
  ShipSearchBoxedInput,
  SidebarShipSearchInput,
  SliceDropdown,
  SpecificHousingBenefitSupportCalculator,
  StraddlingStockCalculator,
  TableSlice,
  TeamListSlice,
  TeamMemberSlice,
  TemporaryEventLicencesList,
  TwoColumnTextSlice,
  VerAnnouncementCalculator,
} from '@island.is/web/components'
import {
  AccordionSlice as AccordionSliceSchema,
  Calculator as CalculatorSchema,
  Chart as ChartSchema,
  ChartNumberBox as ChartNumberBoxSchema,
  ChartNumberBoxGroup as ChartNumberBoxGroupSchema,
  ConnectedComponent,
  EmailSignup as EmailSignupSchema,
  Embed as EmbedSchema,
  FeaturedArticles,
  FeaturedEvents as FeaturedEventsSchema,
  FeaturedGenericListItems,
  FeaturedSupportQnAs as FeaturedSupportQNAsSchema,
  Form as FormSchema,
  GenericList as GenericListSchema,
  GetTeamMembersInputOrderBy,
  GrantCardsList as GrantCardsListSchema,
  IntroLinkImage,
  LastCallsForGrants as LastCallsForGrantsSchema,
  MultipleStatistics as MultipleStatisticsSchema,
  OneColumnText,
  OrganizationParentSubpageList,
  OverviewLinks as OverviewLinksSliceSchema,
  PowerBiSlice as PowerBiSliceSchema,
  SectionWithImage as SectionWithImageSchema,
  SectionWithVideo as SectionWithVideoSchema,
  Slice,
  SliceDropdown as SliceDropdownSchema,
  TableSlice as TableSliceSchema,
  TeamList,
  TeamMember,
  TwoColumnText,
} from '@island.is/web/graphql/schema'
import { useI18n } from '@island.is/web/i18n'

import AdministrationOfOccupationalSafetyAndHealthCourses from '../components/connected/AdministrationOfOccupationalSafetyAndHealthCourses/AdministrationOfOccupationalSafetyAndHealthCourses'
import { BenefitsOfDigitalProcessesCalculator } from '../components/connected/BenefitsOfDigitalProcessesCalculator/BenefitsOfDigitalProcessesCalculator'
import { ComplaintsCommitteeRulings } from '../components/connected/ComplaintsCommitteeRulings'
import { CustomsCalculator } from '../components/connected/CustomsCalculator'
import {
  CustomsGeneralAdvisories,
  CustomsGeneralAssessmentLocations,
  CustomsGeneralCharges,
  CustomsGeneralClearanceTypes,
  CustomsGeneralCosts,
  CustomsGeneralCountryCurrencies,
  CustomsGeneralCustomsProcedures,
  CustomsGeneralDeliveryTerms,
  CustomsGeneralErrors,
  CustomsGeneralExchangeRates,
  CustomsGeneralExemptions,
  CustomsGeneralMarketAreas,
  CustomsGeneralOrigins,
  CustomsGeneralPackaging,
  CustomsGeneralPermits,
  CustomsGeneralProhibitions,
  CustomsGeneralQuantityUnits,
  CustomsGeneralSelectionKeys,
  CustomsGeneralStorageLocations,
  CustomsGeneralSupplementaryDocuments,
  CustomsGeneralTariffs,
  CustomsGeneralTransactionTypes,
  CustomsGeneralTransportModes,
} from '../components/connected/CustomsGeneral'
import { DigitalIcelandStatistics } from '../components/connected/DigitalIcelandStatistics/DigitalIcelandStatistics'
import { ECOICalculator } from '../components/connected/ECOICalculator/Calculator'
import { EnhancedAssetList } from '../components/connected/EnhancedAssetList'
import { GrindavikResidentialPropertyPurchaseCalculator } from '../components/connected/GrindavikResidentialPropertyPurchaseCalculator'
import HousingBenefitCalculator from '../components/connected/HousingBenefitCalculator/HousingBenefitCalculator/HousingBenefitCalculator'
import { DirectGrants } from '../components/connected/landspitali/Grants/Grants'
import { MemorialCard } from '../components/connected/landspitali/MemorialCards/MemorialCards'
import { LandspitaliMenu } from '../components/connected/LandspitaliMenu'
import { LandsretturCourtOfAppealAppeals } from '../components/connected/LandsretturCourtOfAppealAppeals'
import { LatestVerdicts } from '../components/connected/LatestVerdicts'
import LyfjastofnunAccordion from '../components/connected/lyfjastofnun/LyfjastofnunAccordion'
import TaxiDriversWithOperatingLicenceList from '../components/connected/samgongustofa/TaxiDriversWithOperatingLicenceList/TaxiDriversWithOperatingLicenceList'
import TaxiDriversWithWorkPermitList from '../components/connected/samgongustofa/TaxiDriversWithWorkPermitList/TaxiDriversWithWorkPermitList'
import TaxiStationList from '../components/connected/samgongustofa/TaxiStationList/TaxiStationList'
import { BurningPermitList } from '../components/connected/syslumenn/CardLists/BurningPermitList/BurningPermitList'
import { ReligiousOrganizationList } from '../components/connected/syslumenn/CardLists/ReligiousOrganizationList/ReligiousOrganizationList'
import SyslumennDrivingInstructorList from '../components/connected/syslumenn/DrivingInstructorList/DrivingInstructorList'
import JourneymanList from '../components/connected/syslumenn/TableLists/JourneymanList/JourneymanList'
import ProfessionRights from '../components/connected/syslumenn/TableLists/ProfessionRights/ProfessionRights'
import { OrganizationSearch } from '../components/connected/OrganizationSearch/OrganizationSearch'
import { UmsCostOfLivingCalculator } from '../components/connected/UmbodsmadurSkuldara'
import { WHODASCalculator } from '../components/connected/WHODAS/Calculator'
import FeaturedEvents from '../components/FeaturedEvents/FeaturedEvents'
import FeaturedSupportQNAs from '../components/FeaturedSupportQNAs/FeaturedSupportQNAs'
import {
  GrantCardsList,
  LastCallsForGrantsList,
} from '../components/GrantCardsList'
import { EmbedSlice } from '../components/Organization/Slice/EmbedSlice/EmbedSlice'
import { FeaturedGenericListItemsSlice } from '../components/Organization/Slice/FeaturedGenericListItemsSlice/FeaturedGenericListItemsSlice'
import { OrganizationParentSubpageListSlice } from '../components/Organization/Slice/OrganizationParentSubpageListSlice/OrganizationParentSubpageListSlice'

interface TranslationNamespaceProviderProps {
  messages: IntlConfig['messages']
}

export const TranslationNamespaceProvider = ({
  messages,
  children,
}: PropsWithChildren<TranslationNamespaceProviderProps>) => {
  const { activeLocale } = useI18n()

  return (
    <IntlProvider locale={activeLocale} messages={messages}>
      {children}
    </IntlProvider>
  )
}

export const webRenderConnectedComponent = (
  slice: ConnectedComponent & { componentType?: string },
) => {
  let connectedComponent = null

  switch (slice.componentType) {
    case 'OrganizationSearch':
      connectedComponent = <OrganizationSearch slice={slice} />
      break
    case 'Fiskistofa/ShipSearch':
      connectedComponent = <ShipSearch />
      break
    case 'Fiskistofa/ShipSearchSidebarInput':
      connectedComponent = <SidebarShipSearchInput />
      break
    case 'Fiskistofa/StraddlingStockCalculator':
      connectedComponent = <StraddlingStockCalculator />
      break
    case 'Fiskistofa/CatchQuotaCalculator':
      connectedComponent = <CatchQuotaCalculator />
      break
    case 'Fiskistofa/SelectedShip':
      connectedComponent = <SelectedShip />
      break
    case 'Fiskistofa/ShipSearchBoxedInput':
      connectedComponent = <ShipSearchBoxedInput />
      break
    case 'Áfengisleyfi/AlcoholLicences':
      connectedComponent = <AlcoholLicencesList slice={slice} />
      break
    case 'Tækifærisleyfi/TemporaryEventLicences':
      connectedComponent = <TemporaryEventLicencesList slice={slice} />
      break
    case 'Verðbréfamiðlarar/Brokers':
      connectedComponent = <BrokersList slice={slice} />
      break
    case 'PublicVehicleSearch':
      connectedComponent = <PublicVehicleSearch />
      break
    case 'AircraftSearch':
      connectedComponent = <AircraftSearch slice={slice} />
      break
    case 'DrivingInstructorList':
      connectedComponent = <DrivingInstructorList slice={slice} />
      break
    case 'PlateAvailableSearch':
      connectedComponent = <PlateAvailableSearch />
      break
    case 'HousingBenefitCalculator':
      connectedComponent = <HousingBenefitCalculator slice={slice} />
      break
    case 'PublicShipSearch':
      connectedComponent = <PublicShipSearch />
      break
    case 'Meistaraleyfi/MasterLicences':
      connectedComponent = <MasterList slice={slice} />
      break
    case 'Vinnueftirlitid/Namskeid':
      connectedComponent = (
        <AdministrationOfOccupationalSafetyAndHealthCourses slice={slice} />
      )
      break
    case 'KilometerFee':
      connectedComponent = <KilometerFee slice={slice} />
      break
    case 'NewKilometerFee':
      connectedComponent = <NewKilometerFee slice={slice} />
      break
    case 'SpecificHousingBenefitSupportCalculator':
      connectedComponent = <SpecificHousingBenefitSupportCalculator />
      break
    case 'GrindavikResidentialPropertyPurchaseCalculator':
      connectedComponent = (
        <GrindavikResidentialPropertyPurchaseCalculator slice={slice} />
      )
      break
    case 'Sveinslisti/JourneymanList':
      connectedComponent = <JourneymanList slice={slice} />
      break
    case 'Samgongustofa/TaxiStationList':
      connectedComponent = <TaxiStationList slice={slice} />
      break
    case 'Samgongustofa/TaxiDriversWithWorkPermitList':
      connectedComponent = <TaxiDriversWithWorkPermitList slice={slice} />
      break
    case 'Samgongustofa/TaxiDriversWithOperatingLicenceList':
      connectedComponent = <TaxiDriversWithOperatingLicenceList slice={slice} />
      break
    case 'Starfsrettindi/ProfessionRights':
      connectedComponent = <ProfessionRights slice={slice} />
      break
    case 'Ums/CostOfLivingCalculator':
      connectedComponent = <UmsCostOfLivingCalculator />
      break
    case 'CustomsCalculator':
      connectedComponent = <CustomsCalculator slice={slice} />
      break
    case 'VMST/ParentalLeaveCalculator':
      connectedComponent = <ParentalLeaveCalculator slice={slice} />
      break
    case 'DigitalIceland/BenefitsOfDigitalProcesses':
      connectedComponent = (
        <BenefitsOfDigitalProcessesCalculator slice={slice} />
      )
      break
    case 'WHODAS/Calculator':
      connectedComponent = <WHODASCalculator slice={slice} />
      break
    case 'ECOI/Calculator':
      connectedComponent = <ECOICalculator slice={slice} />
      break
    case 'DigitalIcelandMailingListThumbnailCard':
      connectedComponent = (
        <GridContainer>
          <DigitalIcelandMailingListThumbnailCard slice={slice} />
        </GridContainer>
      )
      break
    case 'Brennuleyfi/BurningPermitList':
      connectedComponent = <BurningPermitList slice={slice} />
      break
    case 'DigitalIcelandStatistics':
      connectedComponent = <DigitalIcelandStatistics />
      break
    case 'Trufelog/Lifsskodunarfelog':
      connectedComponent = <ReligiousOrganizationList slice={slice} />
      break
    case 'Landspitali/MemorialCard':
      connectedComponent = <MemorialCard slice={slice} />
      break
    case 'Landspitali/DirectGrants':
      connectedComponent = <DirectGrants slice={slice} />
      break
    case 'Syslumenn/DrivingInstructorList':
      connectedComponent = <SyslumennDrivingInstructorList slice={slice} />
      break
    case 'LatestVerdicts':
      connectedComponent = <LatestVerdicts slice={slice} />
      break
    case 'Landsrettur/AfryjudMal':
      connectedComponent = <LandsretturCourtOfAppealAppeals slice={slice} />
      break
    case 'KVTH/Rulings':
      connectedComponent = <ComplaintsCommitteeRulings slice={slice} />
      break
    case 'EnhancedAssetList':
      connectedComponent = <EnhancedAssetList slice={slice} />
      break
    case 'VERAnnouncementCalculator':
      connectedComponent = <VerAnnouncementCalculator />
      break
    case 'Lyfjastofnun/LicensedOperations':
      connectedComponent = <LyfjastofnunAccordion slice={slice} />
      break
    case 'Landspitali/Menu':
      connectedComponent = <LandspitaliMenu slice={slice} />
      break
    case 'Tollur/Tollgengi': {
      connectedComponent = <CustomsGeneralExchangeRates />
      break
    }
    case 'Tollur/Abendi': {
      connectedComponent = <CustomsGeneralAdvisories />
      break
    }
    case 'Tollur/Bonn': {
      connectedComponent = <CustomsGeneralProhibitions />
      break
    }
    case 'Tollur/Gjold': {
      connectedComponent = <CustomsGeneralCharges />
      break
    }
    case 'Tollur/Leyfi': {
      connectedComponent = <CustomsGeneralPermits />
      break
    }
    case 'Tollur/Tollar': {
      connectedComponent = <CustomsGeneralTariffs />
      break
    }
    case 'Tollur/Undanthagur': {
      connectedComponent = <CustomsGeneralExemptions />
      break
    }
    case 'Tollur/Afhendingarskilmalar': {
      connectedComponent = <CustomsGeneralDeliveryTerms />
      break
    }
    case 'Tollur/Flutningsmati': {
      connectedComponent = <CustomsGeneralTransportModes />
      break
    }
    case 'Tollur/Geymslustadur': {
      connectedComponent = <CustomsGeneralStorageLocations />
      break
    }
    case 'Tollur/Kostnadur': {
      connectedComponent = <CustomsGeneralCosts />
      break
    }
    case 'Tollur/Magntala': {
      connectedComponent = <CustomsGeneralQuantityUnits />
      break
    }
    case 'Tollur/Markadssvaedi': {
      connectedComponent = <CustomsGeneralMarketAreas />
      break
    }
    case 'Tollur/TegundAfgreidslu': {
      connectedComponent = <CustomsGeneralClearanceTypes />
      break
    }
    case 'Tollur/TegundVidskipta': {
      connectedComponent = <CustomsGeneralTransactionTypes />
      break
    }
    case 'Tollur/LandMynt': {
      connectedComponent = <CustomsGeneralCountryCurrencies />
      break
    }
    case 'Tollur/Tollmedferd': {
      connectedComponent = <CustomsGeneralCustomsProcedures />
      break
    }
    case 'Tollur/Umbudir': {
      connectedComponent = <CustomsGeneralPackaging />
      break
    }
    case 'Tollur/Uppruni': {
      connectedComponent = <CustomsGeneralOrigins />
      break
    }
    case 'Tollur/Valykill': {
      connectedComponent = <CustomsGeneralSelectionKeys />
      break
    }
    case 'Tollur/Vidbotarskjol': {
      connectedComponent = <CustomsGeneralSupplementaryDocuments />
      break
    }
    case 'Tollur/Villur': {
      connectedComponent = <CustomsGeneralErrors />
      break
    }
    case 'Tollur/Akvordunarstadir': {
      connectedComponent = <CustomsGeneralAssessmentLocations />
      break
    }
    default:
      connectedComponent = renderConnectedComponent(slice)
  }

  return (
    <TranslationNamespaceProvider
      messages={slice.translationStrings ?? slice.json ?? {}}
    >
      {connectedComponent}
    </TranslationNamespaceProvider>
  )
}

const defaultRenderComponent = {
  PowerBiSlice: (slice: PowerBiSliceSchema) => <PowerBiSlice slice={slice} />,
  AccordionSlice: (slice: AccordionSliceSchema) =>
    slice.accordionItems && <AccordionSlice slice={slice} />,
  ConnectedComponent: (slice: ConnectedComponent) =>
    webRenderConnectedComponent(slice),
  Calculator: (slice: CalculatorSchema) => <Calculator slice={slice} />,
  GraphCard: (chart: ChartsCardsProps['chart']) => <ChartsCard chart={chart} />,
  OneColumnText: (slice: OneColumnText) => <OneColumnTextSlice slice={slice} />,
  TwoColumnText: (slice: TwoColumnText) => <TwoColumnTextSlice slice={slice} />,
  EmailSignup: (slice: EmailSignupSchema) => <EmailSignup slice={slice} />,
  FaqList: (slice: FaqListProps, locale?: Locale) =>
    slice?.questions && <FaqList {...slice} locale={locale} />,
  FeaturedSupportQNAs: (slice: FeaturedSupportQNAsSchema) => (
    <FeaturedSupportQNAs slice={slice} />
  ),
  SliceDropdown: (slice: SliceDropdownSchema) => (
    <SliceDropdown
      slices={slice.slices}
      sliceExtraText={slice.dropdownLabel ?? ''}
      gridSpan="1/1"
      gridOffset="0"
      slicesAreFullWidth={true}
      dropdownMarginBottom={5}
      orderOptionsAlphabetically={slice.alphabeticallyOrdered}
    />
  ),
  SectionWithVideo: (slice: SectionWithVideoSchema) => (
    <SectionWithVideo slice={slice} />
  ),
  TableSlice: (slice: TableSliceSchema) => <TableSlice slice={slice} />,
  Embed: (slice: EmbedSchema) => <EmbedSlice slice={slice} />,
  OverviewLinks: (slice: OverviewLinksSliceSchema) => (
    <OverviewLinksSlice slice={slice} />
  ),
  Chart: (slice: ChartSchema) => <Chart slice={slice} />,
  ChartNumberBox: (
    slice: ChartNumberBoxSchema & { chartNumberBoxId: string },
  ) => <ChartNumberBox slice={slice} />,
  ChartNumberBoxGroup: (
    slice: Omit<ChartNumberBoxGroupSchema, 'components'> & {
      components: (ChartNumberBoxSchema & { chartNumberBoxId: string })[]
    },
  ) => <ChartNumberBoxGroup slice={slice} />,
  SectionWithImage: (slice: SectionWithImageSchema) => (
    <SectionWithImage
      title={slice.title}
      content={slice.content as SliceType[]}
      image={slice.image ?? undefined}
      contain={true}
    />
  ),
  MultipleStatistics: (slice: MultipleStatisticsSchema) => (
    <MultipleStatistics slice={slice} />
  ),
  FeaturedEvents: (slice: FeaturedEventsSchema) => (
    <FeaturedEvents slice={slice} />
  ),
  Form: (slice: FormSchema) => <Form form={slice} />,
  GenericList: (slice: GenericListSchema) => (
    <GenericListWrapper
      id={slice.id}
      searchInputPlaceholder={slice.searchInputPlaceholder}
      itemType={slice.itemType}
      filterTags={slice.filterTags}
      defaultOrder={slice.defaultOrder}
      showSearchInput={slice.showSearchInput ?? true}
      textSearchOrder={slice.textSearchOrder ?? 'Default'}
    />
  ),
  TeamList: (slice: TeamList) => (
    <TeamListSlice
      id={slice.id}
      teamMembers={slice.teamMembers as TeamListProps['teamMembers']}
      filterTags={slice.filterTags}
      variant={slice.variant as 'accordion' | 'card'}
      showSearchInput={slice.showSearchInput ?? true}
      orderBy={slice.teamMemberOrder ?? GetTeamMembersInputOrderBy.Name}
    />
  ),
  TeamMember: (
    slice: TeamMember & { teamMemberIntro?: TeamMember['intro'] },
  ) => (
    <TeamMemberSlice
      teamMember={
        {
          ...slice,
          intro: slice.teamMemberIntro,
        } as TeamListProps['teamMembers'][number]
      }
    />
  ),
  Image: (slice: ImageProps) => {
    const url = slice?.url ? slice.url : ''
    return <Image {...slice} url={url} />
  },
  GrantCardsList: (slice: GrantCardsListSchema) => (
    <GrantCardsList slice={slice} />
  ),
  LastCallsForGrants: (slice: LastCallsForGrantsSchema) => (
    <LastCallsForGrantsList slice={slice} />
  ),
  OrganizationParentSubpageList: (slice: OrganizationParentSubpageList) => (
    <OrganizationParentSubpageListSlice slice={slice} />
  ),
  IntroLinkImage: (slice: IntroLinkImage) => (
    <IntroLinkImageSlice slice={slice} />
  ),
  FeaturedGenericListItems: (slice: FeaturedGenericListItems) => (
    <FeaturedGenericListItemsSlice slice={slice} />
  ),
  FeaturedArticles: (slice: FeaturedArticles) => (
    <FeaturedArticlesSlice slice={slice} />
  ),
}

export const webRichText = (
  slices: Slice[] | SliceType[],
  options?: {
    renderComponent?: Record<string, unknown>
    renderMark?: Record<string, unknown>
    renderNode?: Record<string, unknown>
  },
  activeLocale?: Locale,
) => {
  return richText(
    (slices ?? []) as SliceType[],
    {
      renderComponent: {
        ...defaultRenderComponentObject,
        ...defaultRenderComponent,
        ...options?.renderComponent,
      },
      renderMark: {
        ...defaultRenderMarkObject,
        ...options?.renderMark,
      },
      renderNode: {
        ...defaultRenderNodeObject,
        ...options?.renderNode,
      },
    },
    activeLocale,
  )
}
