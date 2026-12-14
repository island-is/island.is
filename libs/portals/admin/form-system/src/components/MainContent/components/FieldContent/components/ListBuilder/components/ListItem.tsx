import { useMutation } from '@apollo/client'
import { useSortable } from '@dnd-kit/sortable'
import { FormSystemField, FormSystemListItem } from '@island.is/api/schema'
import { FieldTypesEnum } from '@island.is/form-system/enums'
import {
  DELETE_LIST_ITEM,
  UPDATE_LIST_ITEM,
} from '@island.is/form-system/graphql'
import { m } from '@island.is/form-system/ui'
import {
  Box,
  Checkbox,
  GridColumn as Column,
  Icon,
  Input,
  GridRow as Row,
  Text,
  toast,
  ToggleSwitchCheckbox,
} from '@island.is/island-ui/core'
import {
  Dispatch,
  SetStateAction,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useIntl } from 'react-intl'
import { ControlContext } from '../../../../../../../context/ControlContext'
import { NavbarSelectStatus } from '../../../../../../../lib/utils/interfaces'
import * as styles from './ListItem.css'

interface Props {
  listItem: FormSystemListItem
  connecting: boolean
  index: number
  setConnecting: Dispatch<SetStateAction<boolean[]>>
  toggleSelected: (id: string, checked: boolean) => void
}

export const ListItem = ({
  listItem,
  connecting,
  index,
  setConnecting,
  toggleSelected,
}: Props) => {
  const {
    control,
    controlDispatch,
    setFocus,
    focus,
    setSelectStatus,
    formUpdate,
    getTranslation,
    queueItemSave,
  } = useContext(ControlContext)
  const { activeItem, isReadOnly } = control
  const currentItem = activeItem.data as FormSystemField
  const latestControl = useRef(control)
  latestControl.current = control
  const englishRevisions = useRef({ label: 0, tooltip: 0, subLabel: 0 })
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const isRadio = currentItem.fieldType === FieldTypesEnum.RADIO_BUTTONS
  const isCheckbox = currentItem.fieldType === FieldTypesEnum.CHECKBOX
  const isCheckboxGroup = currentItem.fieldSettings?.isCheckboxGroup === true

  const { setNodeRef, attributes, listeners, isDragging } = useSortable({
    id: listItem.id ?? '',
    data: { listItem },
  })

  const { formatMessage } = useIntl()
  const [deleteListItem] = useMutation(DELETE_LIST_ITEM)
  const [updateListItem] = useMutation(UPDATE_LIST_ITEM)
  const [pendingRequired, setPendingRequired] = useState<boolean>()

  const listItemUpdate = (
    updateListItemDto: Pick<
      FormSystemListItem,
      'label' | 'tooltip' | 'subLabel' | 'value' | 'isRequired'
    > = {
      label: listItem.label,
      tooltip: listItem.tooltip,
      subLabel: listItem.subLabel,
      value: listItem.value,
    },
  ) => {
    const save = async () => {
      try {
        await updateListItem({
          variables: {
            input: { id: listItem.id, updateListItemDto },
          },
        })
      } catch (e) {
        console.error('Error updating list item', e)
        toast.error(formatMessage(m.saveListItemError))
        return
      }
      if (updateListItemDto.isRequired != null) {
        controlDispatch({
          type: 'CHANGE_LIST_ITEM',
          payload: {
            property: 'isRequired',
            value: updateListItemDto.isRequired,
            id: listItem.id,
            fieldId: currentItem.id,
          },
        })
      }
    }
    return queueItemSave(listItem.id ?? '', save)
  }

  const currentItemDependency = control.form.dependencies?.find(
    (dep) => dep?.parentProp === listItem.id,
  )
  const hasConnections =
    currentItemDependency !== undefined &&
    currentItemDependency?.childProps &&
    currentItemDependency.childProps.length > 0

  const translateEnglish = async (
    property: 'label' | 'tooltip' | 'subLabel',
  ) => {
    const originalEnglish = listItem[property]?.en ?? ''
    const source = listItem[property]?.is
    if (isReadOnly || originalEnglish || !source) return

    const fieldId = currentItem.id
    const optionId = listItem.id
    const revision = englishRevisions.current[property]
    const translation = await getTranslation(source)
    const latest = latestControl.current
    const field = latest.form.fields?.find((field) => field?.id === fieldId)
    const option = field?.list?.find((option) => option?.id === optionId)
    if (
      !mounted.current ||
      latest.isReadOnly ||
      latest.activeItem.type !== 'Field' ||
      latest.activeItem.data?.id !== fieldId ||
      !option ||
      englishRevisions.current[property] !== revision ||
      (option[property]?.is ?? '') !== source ||
      (option[property]?.en ?? '') !== originalEnglish
    ) {
      return
    }
    controlDispatch({
      type: 'CHANGE_LIST_ITEM',
      payload: {
        property,
        lang: 'en',
        value: translation.translation,
        id: optionId ?? '',
        fieldId,
      },
    })
    await listItemUpdate({
      [property]: { ...option[property], en: translation.translation },
    })
  }

  if (isDragging) {
    return (
      <Box
        border="focus"
        borderWidth="large"
        borderRadius="standard"
        padding={2}
        marginTop={2}
        className={styles.draggingBox}
      ></Box>
    )
  }

  return (
    <Box
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ cursor: 'grab' }}
      border="standard"
      padding={2}
      marginTop={1}
      borderRadius="standard"
    >
      <Box
        display="flex"
        flexDirection="row"
        justifyContent="spaceBetween"
        marginTop={2}
      >
        <Box
          display="flex"
          flexDirection="row"
          alignItems="center"
          style={isCheckbox ? undefined : { width: '50%' }}
          justifyContent={isCheckbox ? 'flexStart' : 'spaceBetween'}
          columnGap={isCheckbox ? 4 : undefined}
        >
          <ToggleSwitchCheckbox
            label={formatMessage(m.connect)}
            checked={connecting}
            disabled={isReadOnly}
            onChange={(e) => {
              setSelectStatus(
                e
                  ? NavbarSelectStatus.LIST_ITEM
                  : NavbarSelectStatus.ON_WITHOUT_SELECT,
              )
              setConnecting((prev) =>
                prev.map((_, i) => (i === index ? e : false)),
              )
              controlDispatch({
                type: 'SET_ACTIVE_LIST_ITEM',
                payload: { listItem: e ? listItem : null },
              })
            }}
          />
          {isCheckbox ? (
            <Box marginBottom={2}>
              <Checkbox
                name={`list-item-${listItem.id}-required`}
                label={formatMessage(m.required)}
                checked={pendingRequired ?? listItem.isRequired ?? false}
                disabled={isReadOnly || pendingRequired !== undefined}
                onChange={async (event) => {
                  const isRequired = event.target.checked
                  setPendingRequired(isRequired)
                  try {
                    await listItemUpdate({ isRequired })
                  } finally {
                    if (mounted.current) setPendingRequired(undefined)
                  }
                }}
              />
            </Box>
          ) : (
            <ToggleSwitchCheckbox
              label={formatMessage(m.selected)}
              checked={listItem.isSelected ?? false}
              disabled={isReadOnly}
              onChange={(e) => {
                toggleSelected(listItem.id ?? '', e)
                controlDispatch({
                  type: 'SET_LIST_ITEM_SELECTED',
                  payload: {
                    id: listItem.id ?? '',
                  },
                })
              }}
            />
          )}
        </Box>
        <Box display="flex" flexDirection="row" alignItems="center">
          <Box marginRight={2}>
            {hasConnections && (
              <Text variant="eyebrow">{formatMessage(m.hasConnections)}</Text>
            )}
          </Box>
          <Box
            marginRight={2}
            style={{ cursor: 'pointer' }}
            onClick={() => {
              if (isReadOnly) return
              controlDispatch({
                type: 'REMOVE_LIST_ITEM',
                payload: {
                  id: listItem.id ?? '',
                },
              })
              if (isCheckboxGroup) {
                controlDispatch({
                  type: 'REMOVE_DEPENDENCIES',
                  payload: {
                    activeId: listItem.id ?? '',
                    update: formUpdate,
                  },
                })
                setConnecting((prev) => prev.filter((_, i) => i !== index))
                if (connecting) {
                  setSelectStatus(NavbarSelectStatus.ON_WITHOUT_SELECT)
                  controlDispatch({
                    type: 'SET_ACTIVE_LIST_ITEM',
                    payload: { listItem: null },
                  })
                }
              }
              deleteListItem({
                variables: {
                  input: {
                    id: listItem.id ?? '',
                  },
                },
              })
            }}
          >
            {!isReadOnly && <Icon icon="trash" color="blue400" />}
          </Box>
        </Box>
      </Box>
      <Row>
        <Column span="5/10">
          <Input
            id={`list-item-${currentItem.id}-${listItem.id ?? index}-label-is`}
            name="name"
            label={formatMessage(m.name)}
            backgroundColor="blue"
            size="sm"
            value={listItem?.label?.is ?? ''}
            readOnly={isReadOnly}
            onFocus={(e) => setFocus(e.target.value)}
            onBlur={(e) => e.target.value !== focus && listItemUpdate()}
            onChange={(e) =>
              controlDispatch({
                type: 'CHANGE_LIST_ITEM',
                payload: {
                  property: 'label',
                  lang: 'is',
                  value: e.target.value,
                  id: listItem.id ?? '',
                },
              })
            }
          />
        </Column>
        <Column span="5/10">
          <Input
            id={`list-item-${currentItem.id}-${listItem.id ?? index}-label-en`}
            name="nameEn"
            label={formatMessage(m.nameEnglish)}
            backgroundColor="blue"
            size="sm"
            value={listItem?.label?.en ?? ''}
            readOnly={isReadOnly}
            onFocus={async (e) => {
              setFocus(e.target.value)
              await translateEnglish('label')
            }}
            onBlur={(e) => e.target.value !== focus && listItemUpdate()}
            onChange={(e) => {
              englishRevisions.current.label += 1
              controlDispatch({
                type: 'CHANGE_LIST_ITEM',
                payload: {
                  property: 'label',
                  lang: 'en',
                  value: e.target.value,
                  id: listItem.id ?? '',
                },
              })
            }}
          />
        </Column>
      </Row>

      {(isRadio || isCheckboxGroup) &&
        (['tooltip', 'subLabel'] as const).map((property) => (
          <Row key={property} marginTop={2}>
            <Column span="5/10">
              <Input
                id={`list-item-${currentItem.id}-${
                  listItem.id ?? index
                }-${property}-is`}
                name={property}
                label={formatMessage(m[property])}
                backgroundColor="blue"
                size="sm"
                value={listItem[property]?.is ?? ''}
                readOnly={isReadOnly}
                onFocus={(e) => setFocus(e.target.value)}
                onBlur={(e) => e.target.value !== focus && listItemUpdate()}
                onChange={(e) =>
                  controlDispatch({
                    type: 'CHANGE_LIST_ITEM',
                    payload: {
                      property,
                      lang: 'is',
                      value: e.target.value,
                      id: listItem.id ?? '',
                    },
                  })
                }
              />
            </Column>
            <Column span="5/10">
              <Input
                id={`list-item-${currentItem.id}-${
                  listItem.id ?? index
                }-${property}-en`}
                name={`${property}En`}
                label={formatMessage(m[`${property}English`])}
                backgroundColor="blue"
                size="sm"
                value={listItem[property]?.en ?? ''}
                readOnly={isReadOnly}
                onFocus={async (e) => {
                  setFocus(e.target.value)
                  await translateEnglish(property)
                }}
                onBlur={(e) => e.target.value !== focus && listItemUpdate()}
                onChange={(e) => {
                  englishRevisions.current[property] += 1
                  controlDispatch({
                    type: 'CHANGE_LIST_ITEM',
                    payload: {
                      property,
                      lang: 'en',
                      value: e.target.value,
                      id: listItem.id ?? '',
                    },
                  })
                }}
              />
            </Column>
          </Row>
        ))}
      <Row marginTop={2}>
        <Column span="10/10">
          <Input
            id={`list-item-${currentItem.id}-${listItem.id ?? index}-value`}
            name="value"
            label="Valkvæmt gildi (value) fyrir bakendavinnslu"
            backgroundColor="blue"
            size="sm"
            value={listItem?.value ?? ''}
            readOnly={isReadOnly}
            onFocus={(e) => setFocus(e.target.value)}
            onBlur={(e) => e.target.value !== focus && listItemUpdate()}
            onChange={(e) =>
              controlDispatch({
                type: 'CHANGE_LIST_ITEM',
                payload: {
                  property: 'value',
                  value: e.target.value,
                  id: listItem.id ?? '',
                },
              })
            }
          />
        </Column>
      </Row>
    </Box>
  )
}
