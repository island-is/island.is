import {
  DragHandle,
  EntryCard,
  type EntryCardProps,
} from '@contentful/f36-components'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

type SortableEntryCardProps = EntryCardProps & {
  id: string
  /** Keeps the card in place, e.g. while something else is being saved */
  isDragDisabled?: boolean
  /** Hide the drag handle, e.g. when the field can't be edited at all */
  hideDragHandle?: boolean
}

export const SortableEntryCard = ({
  isDragDisabled,
  hideDragHandle,
  ...props
}: SortableEntryCardProps) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: props.id, disabled: isDragDisabled })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div key={props.id} ref={setNodeRef} style={style} {...attributes}>
      <EntryCard
        {...props}
        withDragHandle={!hideDragHandle}
        dragHandleRender={() => (
          <DragHandle {...listeners} label="Drag handle" />
        )}
      />
    </div>
  )
}
