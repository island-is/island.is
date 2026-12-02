import {
  DragHandle,
  EntryCard,
  type EntryCardProps,
} from '@contentful/f36-components'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

type SortableEntryCardProps = EntryCardProps & {
  id: string
  isDragDisabled?: boolean
}

export const SortableEntryCard = ({
  isDragDisabled,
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
        withDragHandle={!isDragDisabled}
        dragHandleRender={() => (
          <DragHandle {...listeners} label="Drag handle" />
        )}
      />
    </div>
  )
}
