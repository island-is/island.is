import type { ReactNode } from 'react'
import { DragHandle, Stack, Text } from '@contentful/f36-components'
import {
  type Announcements,
  closestCenter,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
  useDroppable,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import * as styles from './CalculatorEditor.css'

export const sectionDragData = { type: 'section' }

const isSection = (data: { current?: Record<string, unknown> } | undefined) =>
  data?.current?.type === 'section'

/* Sections only collide with sections, fields only with fields. */
export const sectionAwareCollision: CollisionDetection = (args) =>
  closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      (container) => isSection(container.data) === isSection(args.active.data),
    ),
  })

export const sectionAwareKeyboardCoordinates: KeyboardCoordinateGetter = (
  event,
  args,
) => {
  const containers = args.context.droppableContainers
  const sameKind = (c: { data: { current?: Record<string, unknown> } }) =>
    isSection(c.data) === isSection(args.context.active?.data)
  const filtered = new Proxy(containers, {
    get: (target, prop) => {
      if (prop === 'getEnabled')
        return () => target.getEnabled().filter(sameKind)
      const value = Reflect.get(target, prop, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
  return sortableKeyboardCoordinates(event, {
    ...args,
    context: { ...args.context, droppableContainers: filtered },
  })
}

const nameOf = (
  entry?: { data: { current?: Record<string, unknown> } } | null,
) => String(entry?.data.current?.label ?? 'item')

export const calculatorAnnouncements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${nameOf(active)}.`,
  onDragOver: ({ active, over }) =>
    over
      ? `${nameOf(active)} is over ${nameOf(over)}.`
      : `${nameOf(active)} is no longer over a drop position.`,
  onDragEnd: ({ active, over }) =>
    over
      ? `${nameOf(active)} was dropped at ${nameOf(over)}.`
      : `${nameOf(active)} was dropped.`,
  onDragCancel: ({ active }) => `Moving ${nameOf(active)} was cancelled.`,
}

/* Uses Forma 36's accessible drag handle. */
export const SortableRow = ({
  id,
  label,
  isDisabled,
  data,
  children,
}: {
  id: string
  label: string
  isDisabled?: boolean
  data?: Record<string, unknown>
  children: ReactNode
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled: isDisabled, data })

  return (
    <Stack
      ref={setNodeRef}
      flexDirection="row"
      alignItems="flex-start"
      spacing="spacingXs"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
    >
      {!isDisabled && (
        <DragHandle
          as="button"
          label={label}
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
        />
      )}
      <div className={styles.sortableContent}>{children}</div>
    </Stack>
  )
}

/* Keeps empty sections droppable. */
export const EmptyDropZone = ({ id, label }: { id: string; label: string }) => {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { label: 'empty section' },
  })

  return (
    <div
      ref={setNodeRef}
      className={`${styles.emptyDropZone[isOver ? 'active' : 'idle']} ${
        styles.emptyDropZoneContent
      }`}
    >
      <Text fontColor="gray500" fontSize="fontSizeS">
        {label}
      </Text>
    </div>
  )
}
