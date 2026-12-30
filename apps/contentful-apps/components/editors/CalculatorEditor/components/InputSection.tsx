import { DialogsAPI } from '@contentful/app-sdk'
import {
  Button,
  IconButton,
  Stack,
  Subheading,
} from '@contentful/f36-components'
import { DeleteIcon, PlusIcon } from '@contentful/f36-icons'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'

import type {
  CalculatorInputSection,
  CalculatorSectionToggle,
} from '@island.is/tax-calculators'

import type { InputFieldContract } from '../contract'
import type { CalculatorTokenOption } from '../tokens'
import type { InputSectionActions } from '../types'
import { ContentRow } from './ContentRow'
import { InputFieldRow } from './InputFieldRow'
import { LocalizedMarkdownFields } from './LocalizedMarkdownFields'
import { LocalizedTextFields } from './LocalizedTextFields'
import { SectionToggleControl } from './SectionToggleControl'
import { EmptyDropZone, SortableRow } from './SortableRow'
import * as styles from './CalculatorEditor.css'

interface Props {
  section: CalculatorInputSection
  position: number
  contract: InputFieldContract
  usedKeys: Set<string>
  isLoading: boolean
  isDisabled?: boolean
  rowIssues: Map<string, string[]>
  duplicateUids: Set<string>
  otherToggles: CalculatorSectionToggle[]
  dialogs: DialogsAPI
  tokenOptions: CalculatorTokenOption[] | undefined
  actions: InputSectionActions
}

export const InputSection = ({
  section,
  position,
  contract,
  usedKeys,
  isLoading,
  isDisabled,
  rowIssues,
  duplicateUids,
  otherToggles,
  dialogs,
  tokenOptions,
  actions,
}: Props) => (
  <Stack
    flexDirection="column"
    alignItems="stretch"
    spacing="spacingS"
    className={styles.section}
  >
    <Stack flexDirection="row" alignItems="center" spacing="spacingXs">
      <Subheading marginBottom="none" className={styles.grow}>
        Section {position}
      </Subheading>
      <IconButton
        aria-label="Remove section"
        icon={<DeleteIcon />}
        isDisabled={isDisabled}
        onClick={actions.remove}
      />
    </Stack>

    <LocalizedTextFields
      label="Section title"
      value={section.title}
      isDisabled={isDisabled}
      onChange={(next) => actions.update({ title: next })}
      clearWhenEmpty
    />
    <LocalizedMarkdownFields
      rowKey={`${section.key}-description`}
      label="Section description"
      value={section.description}
      isDisabled={isDisabled}
      dialogs={dialogs}
      onChange={(next) => actions.update({ description: next })}
    />

    <SectionToggleControl
      toggle={section.toggle}
      gate={section.gate}
      otherToggles={otherToggles}
      isDisabled={isDisabled}
      onEnable={actions.enableToggle}
      onDisable={actions.disableToggle}
      onSelectGate={actions.setGate}
      onLabelChange={actions.setToggleLabel}
      onToggleDisableOnly={actions.toggleGateDisableOnly}
    />

    <SortableContext
      items={section.fields.map((field) => field.uid)}
      strategy={verticalListSortingStrategy}
    >
      <Stack flexDirection="column" alignItems="stretch" spacing="spacingXs">
        {section.fields.map((field, fieldIndex) => (
          <SortableRow
            key={field.uid}
            id={field.uid}
            data={{ label: `Field ${fieldIndex + 1} in section ${position}` }}
            label={`Reorder field ${fieldIndex + 1} in section ${position}`}
            isDisabled={isDisabled}
          >
            {field.kind === 'content' ? (
              <ContentRow
                field={field}
                isDisabled={isDisabled}
                issues={rowIssues.get(field.uid)}
                dialogs={dialogs}
                tokenOptions={tokenOptions}
                onChange={(content) =>
                  actions.updateField(fieldIndex, { content })
                }
                onRemove={() => actions.removeField(fieldIndex)}
              />
            ) : (
              <InputFieldRow
                field={field}
                contract={contract}
                usedKeys={usedKeys}
                isLoading={isLoading}
                isDisabled={isDisabled}
                issues={rowIssues.get(field.uid)}
                isDuplicate={duplicateUids.has(field.uid)}
                onChange={(patch) => actions.updateField(fieldIndex, patch)}
                onRemove={() => actions.removeField(fieldIndex)}
              />
            )}
          </SortableRow>
        ))}
        {section.fields.length === 0 && (
          <EmptyDropZone
            id={`input-empty-${section.key}`}
            label="Drag a field here, or add one below"
          />
        )}
      </Stack>
    </SortableContext>

    <Stack flexDirection="row" spacing="spacingXs">
      <Button
        size="small"
        startIcon={<PlusIcon />}
        isDisabled={isDisabled}
        onClick={actions.addField}
      >
        Add field
      </Button>
      <Button
        size="small"
        startIcon={<PlusIcon />}
        isDisabled={isDisabled}
        onClick={actions.addContentField}
      >
        Add text
      </Button>
    </Stack>
  </Stack>
)
