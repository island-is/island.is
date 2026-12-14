import { UniqueIdentifier } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import {
  FormSystemField,
  FormSystemScreen,
  FormSystemSection,
} from '@island.is/api/schema'
import { FieldTypesEnum, SectionTypes } from '@island.is/form-system/enums'
import { getEarlierScreens } from '@island.is/form-system/shared'
import { Box, Checkbox, Icon, Text } from '@island.is/island-ui/core'
import cn from 'classnames'
import { MouseEvent, useContext } from 'react'
import HtmlParser from 'react-html-parser'
import sanitizeHtml from 'sanitize-html'
import { ControlContext } from '../../context/ControlContext'
import { partiesStep } from '../../lib/utils/customSections'
import { ItemType, NavbarSelectStatus } from '../../lib/utils/interfaces'
import { NavButtons } from './components/NavButtons'
import * as styles from './NavComponent.css'

type Props = {
  type: ItemType
  data: FormSystemSection | FormSystemScreen | FormSystemField
  active: boolean
  index?: number
  selectable?: boolean
  pinned?: boolean
  stylePaymentFieldAsSection?: boolean
  focusComponent?(type: ItemType, id: UniqueIdentifier): void
}

export const NavComponent = ({
  type,
  data,
  active,
  index,
  selectable,
  pinned = false,
  stylePaymentFieldAsSection = false,
  focusComponent,
}: Props) => {
  const {
    control,
    selectStatus,
    controlDispatch,
    formUpdate,
    updateActiveItem,
    inListBuilder,
    openComponents,
    setOpenComponents,
    applicantDependencyParent,
    selectedApplicantDependencyParent,
  } = useContext(ControlContext)
  const { activeItem, activeListItem, form, isReadOnly } = control
  const applicantIndicatorParent =
    activeItem?.type === 'Section' && activeItem.data?.id === partiesStep.id
      ? selectedApplicantDependencyParent
      : undefined
  const activeGuid =
    applicantDependencyParent ??
    applicantIndicatorParent ??
    (selectStatus === NavbarSelectStatus.LIST_ITEM
      ? activeListItem?.id ?? ''
      : activeItem?.data?.id ?? '')
  const field = data as FormSystemField
  const name =
    type === 'Field' && !data.name?.is?.trim()
      ? HtmlParser(
          sanitizeHtml(field.informationText?.is ?? '', {
            allowedTags: [],
            allowedAttributes: {},
          }),
        ).join('')
      : data.name?.is ?? ''
  const selectingIsOff =
    !applicantDependencyParent && selectStatus === NavbarSelectStatus.OFF
  const selectingSumFields = selectStatus === NavbarSelectStatus.SUM_FIELDS
  const selectingRequestFields =
    selectStatus === NavbarSelectStatus.REQUEST_FIELDS
  const currentField = activeItem?.data as FormSystemField | undefined
  const currentScreen = activeItem?.data as FormSystemScreen | undefined
  const inputFieldIds =
    activeItem?.type === 'Field'
      ? currentField?.fieldSettings?.inputFieldIds ?? []
      : currentScreen?.inputFieldIds ?? []
  const isSelectedRequestField =
    type === 'Field' &&
    inputFieldIds.includes(data.id) &&
    (activeItem?.type === 'Field'
      ? currentField?.fieldSettings?.shouldPopulate
      : currentScreen?.shouldValidate) &&
    getEarlierScreens(
      activeItem?.type === 'Field'
        ? currentField?.screenId ?? ''
        : currentScreen?.id ?? '',
      form.screens?.filter(
        (screen): screen is FormSystemScreen => screen != null,
      ) ?? [],
      form.sections?.filter(
        (section): section is FormSystemSection => section != null,
      ) ?? [],
    ).some((screen) => screen.id === field.screenId)
  const fieldsToSum = currentField?.fieldSettings?.fieldsToSum ?? []
  const isSelectedSumField =
    activeItem?.type === 'Field' &&
    currentField?.fieldType === FieldTypesEnum.ISK_SUMBOX &&
    type === 'Field' &&
    field.fieldType === FieldTypesEnum.ISK_NUMBERBOX &&
    field.screenId === currentField.screenId &&
    fieldsToSum.includes(field.id)
  const isPaymentField =
    type === 'Field' &&
    (data as FormSystemField).fieldType === FieldTypesEnum.PAYMENT
  const isPaymentFieldWithSectionStyle =
    isPaymentField && stylePaymentFieldAsSection

  const isSectionOrScreen = type === 'Section' || type === 'Screen'
  const isPartiesSection =
    type === 'Section' &&
    (data as FormSystemSection).sectionType === SectionTypes.PARTIES

  const isSectionWithoutChevron =
    isPartiesSection ||
    (!selectingRequestFields &&
      type === 'Section' &&
      (data as FormSystemSection).sectionType === SectionTypes.PAYMENT)

  const hasChildren =
    type === 'Section'
      ? form.screens?.some((screen) => screen?.sectionId === data.id)
      : type === 'Screen'
      ? form.fields?.some((field) => field?.screenId === data.id)
      : false

  const canToggleOpenState =
    isSectionOrScreen && !isSectionWithoutChevron && hasChildren

  const componentIsOpen =
    type === 'Section'
      ? openComponents.sections.includes(data.id)
      : type === 'Screen'
      ? openComponents.screens.includes(data.id)
      : false

  const openComponent = () => {
    if (!canToggleOpenState || componentIsOpen) {
      return
    }

    if (type === 'Section') {
      setOpenComponents((prev) => ({
        ...prev,
        sections: [...prev.sections, data.id as string],
      }))
    }

    if (type === 'Screen') {
      setOpenComponents((prev) => ({
        ...prev,
        screens: [...prev.screens, data.id as string],
      }))
    }
  }

  const toggleComponentOpen = (event: MouseEvent<HTMLDivElement>) => {
    event.stopPropagation()

    if (!canToggleOpenState) {
      return
    }

    if (focusComponent) {
      focusComponent(type, data.id as UniqueIdentifier)
    }

    if (type === 'Section') {
      setOpenComponents((prev) => ({
        ...prev,
        sections: prev.sections.includes(data.id)
          ? prev.sections.filter((id) => id !== data.id)
          : [...prev.sections, data.id as string],
      }))
    }

    if (type === 'Screen') {
      setOpenComponents((prev) => ({
        ...prev,
        screens: prev.screens.includes(data.id)
          ? prev.screens.filter((id) => id !== data.id)
          : [...prev.screens, data.id as string],
      }))
    }
  }

  const handleComponentClick = () => {
    if (focusComponent) {
      focusComponent(type, data.id as UniqueIdentifier)
    }

    openComponent()
  }

  const connected = () => {
    const hasDependency = form.dependencies?.find((dep) => {
      return dep?.parentProp === activeGuid
    })
    if (hasDependency) {
      return hasDependency.childProps?.includes(data.id as string) ?? false
    }

    return false
  }

  const listIsConnected = () => {
    if (activeItem?.type === 'Field') {
      const currentItem = activeItem.data as FormSystemField
      if (
        currentItem.fieldType === FieldTypesEnum.DROPDOWN_LIST ||
        currentItem.fieldType === FieldTypesEnum.RADIO_BUTTONS ||
        (currentItem.fieldType === FieldTypesEnum.CHECKBOX &&
          currentItem.fieldSettings?.isCheckboxGroup)
      ) {
        const listItemIds =
          currentItem.list
            ?.map((item) => item?.id)
            .filter((id): id is string => Boolean(id)) ?? []
        const listItemDependencies = form.dependencies?.filter((dep) =>
          listItemIds.includes(dep?.parentProp as string),
        )
        if (listItemDependencies && listItemDependencies.length > 0) {
          return listItemDependencies.some((dep) =>
            dep?.childProps?.includes(data.id as string),
          )
        }
      }
    }
    return false
  }

  const showCheckbox = (): boolean =>
    !isPartiesSection &&
    !selectingRequestFields &&
    !selectingSumFields &&
    (connected() ||
      listIsConnected() ||
      isSelectedSumField ||
      !!isSelectedRequestField) &&
    !selectable &&
    !inListBuilder

  const renderChevron = () => {
    if (!canToggleOpenState) {
      return
    }

    return (
      <Box display="flex" alignItems="center" justifyContent="center">
        <Box className={cn(styles.chevronStyle)} onClick={toggleComponentOpen}>
          {componentIsOpen ? (
            <Icon icon="chevronDown" size="small" color="dark300" />
          ) : (
            <Icon icon="chevronForward" size="small" color="dark300" />
          )}
        </Box>
      </Box>
    )
  }

  const { setNodeRef, attributes, listeners, isDragging } = useSortable({
    id: data.id as UniqueIdentifier,
    data: {
      type: type,
      data,
    },
    disabled: isReadOnly || pinned,
  })

  const sortableRef = isReadOnly || pinned ? undefined : setNodeRef
  const sortableAttributes = isReadOnly || pinned ? undefined : attributes
  const sortableListeners = isReadOnly || pinned ? undefined : listeners

  if (isDragging) {
    return (
      <div
        ref={sortableRef}
        className={cn({
          [styles.navComponent.step]:
            (type === 'Section' || isPaymentFieldWithSectionStyle) &&
            focusComponent,
          [styles.navComponent.group]: type === 'Screen' && focusComponent,
          [styles.navComponent.input]:
            type === 'Field' &&
            !isPaymentFieldWithSectionStyle &&
            focusComponent,
          [styles.navComponent.stepSelect]:
            (type === 'Section' || isPaymentFieldWithSectionStyle) &&
            !focusComponent,
          [styles.navComponent.groupSelect]:
            type === 'Screen' && !focusComponent,
          [styles.navComponent.inputSelect]:
            type === 'Field' &&
            !isPaymentFieldWithSectionStyle &&
            !focusComponent,
        })}
      >
        <div
          className={cn({
            [styles.navBackgroundActive.step]:
              type === 'Section' || isPaymentFieldWithSectionStyle,
            [styles.navBackgroundActive.group]: type === 'Screen',
            [styles.navBackgroundActive.input]:
              type === 'Field' && !isPaymentFieldWithSectionStyle,
          })}
        ></div>
      </div>
    )
  }

  return (
    <Box
      className={cn({
        [styles.navComponent.step]:
          (type === 'Section' || isPaymentFieldWithSectionStyle) &&
          focusComponent,
        [styles.navComponent.group]: type === 'Screen' && focusComponent,
        [styles.navComponent.input]:
          type === 'Field' && !isPaymentFieldWithSectionStyle && focusComponent,
        [styles.navComponent.stepSelect]:
          (type === 'Section' || isPaymentFieldWithSectionStyle) &&
          !focusComponent,
        [styles.navComponent.groupSelect]: type === 'Screen' && !focusComponent,
        [styles.navComponent.inputSelect]:
          type === 'Field' &&
          !isPaymentFieldWithSectionStyle &&
          !focusComponent,
      })}
      onClick={handleComponentClick}
      role={pinned ? 'button' : undefined}
      tabIndex={pinned ? 0 : undefined}
      aria-current={pinned && active ? true : undefined}
      onKeyDown={
        pinned
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                handleComponentClick()
              }
            }
          : undefined
      }
      ref={sortableRef}
    >
      {active ? (
        <Box display="flex" flexDirection="row">
          <Box
            className={cn({
              [styles.navBackgroundActive.step]:
                type === 'Section' || isPaymentFieldWithSectionStyle,
              [styles.navBackgroundActive.group]: type === 'Screen',
              [styles.navBackgroundActive.input]:
                type === 'Field' && !isPaymentFieldWithSectionStyle,
            })}
            {...sortableListeners}
            {...sortableAttributes}
          >
            {index}
            {renderChevron()}
          </Box>
          <Box
            paddingLeft={1}
            overflow="hidden"
            display="flex"
            minWidth={0}
            alignItems="center"
            justifyContent="center"
            title={name}
          >
            <Text
              id={`formSystem.${type.toLowerCase()}.name`}
              variant="medium"
              truncate={true}
              fontWeight="semiBold"
            >
              {name}
            </Text>
          </Box>
          <Box
            style={{
              marginLeft: 'auto',
              verticalAlign: 'middle',
            }}
          >
            {!(
              type === 'Section' &&
              (data as FormSystemSection).sectionType !== SectionTypes.INPUT
            ) &&
              selectingIsOff && <NavButtons id={data.id} type={type} />}
          </Box>
        </Box>
      ) : (
        <Box
          style={{
            display: 'flex',
            flexDirection: 'row',
          }}
        >
          <Box
            id="1"
            className={cn({
              [styles.navBackgroundDefault.step]:
                type === 'Section' || isPaymentFieldWithSectionStyle,
              [styles.navBackgroundDefault.group]: type === 'Screen',
              [styles.navBackgroundDefault.input]:
                type === 'Field' && !isPaymentFieldWithSectionStyle,
            })}
          >
            {index}
            {renderChevron()}
          </Box>
          <Box
            data-testid="navcomponent-content"
            paddingLeft={1}
            display="flex"
            alignItems="center"
            flexGrow={1}
            minWidth={0}
            overflow="hidden"
            justifyContent="flexStart"
            title={name}
          >
            <Text
              id={`formSystem.${type.toLowerCase()}.name`}
              variant="medium"
              truncate={true}
            >
              {name}
            </Text>
          </Box>
          <Box
            style={{
              marginLeft: 'auto',
              verticalAlign: 'middle',
            }}
          >
            {!(
              type === 'Section' &&
              (data as FormSystemSection).sectionType !== SectionTypes.INPUT
            ) &&
              selectingIsOff && <NavButtons id={data.id} type={type} />}
          </Box>
          {selectable && !isPartiesSection && (
            <Box
              className={cn(styles.selectableComponent)}
              marginLeft="auto"
              onClick={(event) => event.stopPropagation()}
            >
              <Checkbox
                name={
                  selectingRequestFields
                    ? `inputFieldIds-${data.id}`
                    : selectingSumFields
                    ? `fieldsToSum-${data.id}`
                    : undefined
                }
                ariaLabel={
                  selectingRequestFields ||
                  selectingSumFields ||
                  applicantDependencyParent
                    ? name
                    : undefined
                }
                checked={
                  selectingRequestFields
                    ? inputFieldIds.includes(data.id)
                    : selectingSumFields
                    ? fieldsToSum.includes(data.id)
                    : connected()
                }
                disabled={isReadOnly}
                onChange={() => {
                  if (selectingRequestFields) {
                    const value = inputFieldIds.includes(data.id)
                      ? inputFieldIds.filter((id) => id !== data.id)
                      : [...inputFieldIds, data.id]
                    if (activeItem.type === 'Field') {
                      controlDispatch({
                        type: 'SET_ANY_FIELD_SETTING',
                        payload: {
                          property: 'inputFieldIds',
                          value,
                          update: updateActiveItem,
                        },
                      })
                    } else {
                      controlDispatch({
                        type: 'SET_SCREEN_INPUT_FIELD_IDS',
                        payload: { value },
                      })
                      updateActiveItem({
                        ...activeItem,
                        data: {
                          ...(activeItem.data as FormSystemScreen),
                          inputFieldIds: value,
                        },
                      })
                    }
                    return
                  }
                  if (selectingSumFields) {
                    controlDispatch({
                      type: 'SET_ANY_FIELD_SETTING',
                      payload: {
                        property: 'fieldsToSum',
                        value: fieldsToSum.includes(data.id)
                          ? fieldsToSum.filter((id) => id !== data.id)
                          : [...fieldsToSum, data.id],
                        update: updateActiveItem,
                      },
                    })
                    return
                  }
                  controlDispatch({
                    type: 'TOGGLE_DEPENDENCY',
                    payload: {
                      activeId: activeGuid,
                      itemId: data.id as string,
                      update: formUpdate,
                    },
                  })
                }}
              />
            </Box>
          )}
          {showCheckbox() && (
            <Box
              className={cn(styles.selectableComponent)}
              marginLeft="auto"
              onClick={(event) => event.stopPropagation()}
            >
              <Checkbox
                name={isSelectedSumField ? `fieldsToSum-${data.id}` : undefined}
                ariaLabel={
                  isSelectedRequestField ||
                  isSelectedSumField ||
                  applicantIndicatorParent
                    ? name
                    : undefined
                }
                checked={true}
                disabled={true}
              />
            </Box>
          )}
        </Box>
      )}
    </Box>
  )
}
