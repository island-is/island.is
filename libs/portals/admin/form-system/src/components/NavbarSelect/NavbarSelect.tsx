import {
  FormSystemField,
  FormSystemScreen,
  FormSystemSection,
  Maybe,
} from '@island.is/api/schema'
import { FieldTypesEnum, SectionTypes } from '@island.is/form-system/enums'
import { getEarlierScreens } from '@island.is/form-system/shared'
import { Box, Button } from '@island.is/island-ui/core'
import { useContext, useMemo } from 'react'
import { ControlContext } from '../../context/ControlContext'
import { partiesStep } from '../../lib/utils/customSections'
import { NavbarSelectStatus } from '../../lib/utils/interfaces'
import { NavComponent as SelectNavComponent } from '../NavComponent/NavComponent'

const filterSections = (
  sections: Maybe<Maybe<FormSystemSection>[]> | undefined,
  showParties: boolean,
): FormSystemSection[] => {
  if (!sections) return []

  return sections
    .filter(
      (section): section is FormSystemSection =>
        section !== null &&
        section !== undefined &&
        (section.sectionType === SectionTypes.INPUT ||
          (showParties && section.sectionType === SectionTypes.PARTIES)),
    )
    .sort((a, b) => {
      const ao = a.displayOrder ?? Number.MAX_SAFE_INTEGER
      const bo = b.displayOrder ?? Number.MAX_SAFE_INTEGER
      return ao - bo
    })
}

export const NavbarSelect = () => {
  const {
    control,
    selectStatus,
    openComponents,
    setOpenComponents,
    applicantDependencyParent,
  } = useContext(ControlContext)

  const { activeItem, form } = control
  const { sections, screens, fields } = form
  let selectable = !!applicantDependencyParent
  const selectingRequestFields =
    selectStatus === NavbarSelectStatus.REQUEST_FIELDS
  const selectingFieldsOnly =
    selectingRequestFields || selectStatus === NavbarSelectStatus.SUM_FIELDS
  const showPartiesSection =
    !applicantDependencyParent &&
    (selectingRequestFields || selectStatus === NavbarSelectStatus.NORMAL)

  const inputSections = useMemo(
    () => filterSections(sections, showPartiesSection),
    [sections, showPartiesSection],
  )

  const inputScreens = useMemo(
    () =>
      screens?.filter(
        (screen): screen is FormSystemScreen =>
          screen !== null &&
          screen !== undefined &&
          inputSections.some(
            (section) =>
              section.id === screen.sectionId &&
              section.sectionType !== SectionTypes.PARTIES,
          ),
      ) ?? [],
    [screens, inputSections],
  )

  const inputSectionIds = useMemo(
    () =>
      inputSections
        .filter((section) => section.sectionType !== SectionTypes.PARTIES)
        .map((section) => section.id)
        .filter((id): id is string => Boolean(id)),
    [inputSections],
  )

  const earlierScreenIds = useMemo(
    () =>
      new Set(
        getEarlierScreens(
          activeItem.type === 'Screen'
            ? activeItem.data?.id ?? ''
            : (activeItem.data as FormSystemField)?.screenId ?? '',
          screens?.filter(
            (screen): screen is FormSystemScreen => screen != null,
          ) ?? [],
          sections?.filter(
            (section): section is FormSystemSection => section != null,
          ) ?? [],
        ).map((screen) => screen.id),
      ),
    [activeItem, screens, sections],
  )

  const inputScreenIds = useMemo(
    () =>
      inputScreens
        .map((screen) => screen.id)
        .filter((id): id is string => Boolean(id)),
    [inputScreens],
  )

  const allNavbarItemsOpen =
    inputSectionIds.length > 0 &&
    inputSectionIds.every((id) => openComponents.sections.includes(id)) &&
    inputScreenIds.every((id) => openComponents.screens.includes(id))

  const toggleAllNavbarItems = () => {
    setOpenComponents(
      allNavbarItemsOpen
        ? {
            sections: [],
            screens: [],
          }
        : {
            sections: inputSectionIds,
            screens: inputScreenIds,
          },
    )
  }

  const paymentFields = fields
    ?.filter(
      (field): field is FormSystemField =>
        !!field && field.fieldType === FieldTypesEnum.PAYMENT,
    )
    .sort((a, b) => {
      const ao = a.displayOrder ?? Number.MAX_SAFE_INTEGER
      const bo = b.displayOrder ?? Number.MAX_SAFE_INTEGER
      return ao - bo
    })

  const renderFieldsForScreen = (screen: Maybe<FormSystemScreen>) => {
    return fields
      ?.filter((field) => field?.screenId === screen?.id)
      .map((field) => {
        if (
          activeItem?.data?.id === field?.id &&
          selectStatus !== NavbarSelectStatus.ON_WITHOUT_SELECT
        ) {
          selectable = true
        }

        return (
          <SelectNavComponent
            key={field?.id}
            type="Field"
            data={field as FormSystemField}
            active={activeItem?.data?.id === field?.id}
            selectable={
              selectingRequestFields
                ? !!field && earlierScreenIds.has(field.screenId)
                : selectStatus === NavbarSelectStatus.SUM_FIELDS
                ? field?.fieldType === FieldTypesEnum.ISK_NUMBERBOX &&
                  field?.screenId ===
                    (activeItem.data as FormSystemField)?.screenId
                : selectable
            }
            stylePaymentFieldAsSection={
              field?.fieldType === FieldTypesEnum.PAYMENT
            }
          />
        )
      })
  }

  const renderScreensForSection = (section: FormSystemSection) => {
    if (section.sectionType === SectionTypes.PARTIES) return null
    if (!selectingRequestFields) {
      if (section.sectionType === SectionTypes.PAYMENT) return null
    }

    return screens
      ?.filter((screen) => screen?.sectionId === section.id)
      .map((screen) => (
        <Box key={screen?.id}>
          <SelectNavComponent
            type="Screen"
            data={screen as FormSystemScreen}
            active={activeItem?.data?.id === screen?.id}
            selectable={!selectingFieldsOnly && selectable}
          />
          {openComponents.screens.includes(screen?.id as string) &&
            renderFieldsForScreen(screen)}
        </Box>
      ))
  }

  const renderPaymentFields = () => {
    return paymentFields?.map((field) => {
      if (
        activeItem?.data?.id === field.id &&
        selectStatus !== NavbarSelectStatus.ON_WITHOUT_SELECT
      ) {
        selectable = true
      }

      return (
        <SelectNavComponent
          key={field.id}
          type="Field"
          data={field}
          active={activeItem?.data?.id === field.id}
          selectable={!selectingFieldsOnly && selectable}
          stylePaymentFieldAsSection
        />
      )
    })
  }

  return (
    <>
      <Box display="flex" justifyContent="flexEnd" paddingBottom={2}>
        <Button
          variant="text"
          size="small"
          onClick={toggleAllNavbarItems}
          disabled={inputSectionIds.length === 0}
        >
          {allNavbarItemsOpen ? 'Loka öllu' : 'Opna allt'}
        </Button>
      </Box>

      <Box style={{ flex: 1, overflowY: 'auto', paddingBottom: '1rem' }}>
        {applicantDependencyParent && (
          <SelectNavComponent
            type="Section"
            data={partiesStep}
            index={1}
            active
          />
        )}
        {inputSections.map((section, index) => (
          <Box key={section.id}>
            <SelectNavComponent
              type="Section"
              data={section}
              index={applicantDependencyParent ? index + 2 : undefined}
              active={activeItem?.data?.id === section.id}
              selectable={
                section.sectionType !== SectionTypes.PARTIES &&
                !selectingFieldsOnly &&
                selectable
              }
            />
            {openComponents.sections.includes(section.id) &&
              renderScreensForSection(section)}
          </Box>
        ))}
      </Box>

      {form.hasPayment && !selectingRequestFields ? (
        <Box>{renderPaymentFields()}</Box>
      ) : null}
    </>
  )
}
